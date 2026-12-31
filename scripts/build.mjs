// Builds the site into _site/ from the READMEs of the repos listed in sites.json.
//
// Each README comes from the GitHub API already rendered to HTML, so it looks the
// way GitHub shows it. Images the README links relatively (media/x.svg) are
// copied next to the page, at the same relative path, so their src keeps working;
// links to a page under docs/ go to that page here, other relative links (LICENSE)
// point back into the repo on GitHub.
//
// Run: GITHUB_TOKEN=... node scripts/build.mjs   (unauthenticated: 60 requests/hour, too few)

import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newest } from './releases.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, '_site');
const site = JSON.parse(await readFile(path.join(root, 'sites.json'), 'utf8'));
const owner = site.owner;
const token = process.env.GITHUB_TOKEN;

/** GET from the GitHub API; null on 404, text for HTML, parsed JSON otherwise. */
async function api(endpoint, accept = 'application/vnd.github+json') {
  const res = await fetchAgain(`https://api.github.com${endpoint}`, {
    headers: {
      Accept: accept,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'addon-site-build',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${endpoint}: ${res.status} ${await res.text()}`);
  return accept.includes('html') ? res.text() : res.json();
}

const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Client of an `## Interface:` number (Forever's 16001 sits inside Classic Era's range). */
function clientOf(interfaceNumber) {
  const n = Number(interfaceNumber);
  if (n >= 100000) return 'Retail';
  if (n >= 16000 && n < 17000) return 'Forever';
  if (n >= 10000 && n < 20000) return 'Classic Era';
  return { 2: 'TBC', 3: 'Wrath', 4: 'Cata', 5: 'Mists' }[Math.floor(n / 10000)] ?? null;
}
const CLIENT_ORDER = ['Forever', 'Classic Era', 'TBC', 'Wrath', 'Cata', 'Mists', 'Retail'];

/** Repos with a page on this site. */
const own = new Set(site.sections.flatMap((s) => s.groups.flatMap((g) => g.repos)));

/**
 * Optional dependencies a player has no use for on a project page: test and debug
 * hooks, and libraries (they are listed from the .pkgmeta instead).
 */
const hiddenOptional = (dep) =>
  /^(_DebugLog|OAPDebug|WoWUnit|Ace3|LibStub)$/i.test(dep) || /^Lib/.test(dep) || /-\d+\.\d+$/.test(dep);

/**
 * What the repo's .toc files say: the clients it supports, its icon and the ids of
 * the sites it is published on. Every .toc in the repo root counts; the first
 * value of a field wins.
 */
const tocs = new Map();
function readTocs(name) {
  if (!tocs.has(name)) tocs.set(name, parseTocs(name));
  return tocs.get(name);
}

async function parseTocs(name) {
  const listing = (await api(`/repos/${owner}/${name}/contents/`)) ?? [];
  const fields = {};
  const clients = new Set();
  const required = new Set();
  const optional = new Set();
  const recommended = new Set();
  for (const entry of listing.filter((e) => e.type === 'file' && e.name.endsWith('.toc'))) {
    const text = await (await fetch(entry.download_url)).text();
    for (const [, key, value] of text.matchAll(/^##\s*([\w-]+)\s*:\s*(.+?)\s*$/gm)) {
      // Dependency lists are comma separated; a folder name may hold spaces ("LFG - How It Should Be").
      const list = () => value.split(',').map((d) => d.trim()).filter(Boolean);
      if (key === 'Interface') value.split(/[,\s]+/).map(clientOf).forEach((c) => c && clients.add(c));
      else if (/^OptionalDeps$/i.test(key)) list().forEach((d) => optional.add(d));
      else if (/^(Dependencies|RequiredDeps|Dep\w*)$/i.test(key)) list().forEach((d) => required.add(d));
      else if (/^X-Recommended-Addons$/i.test(key)) list().forEach((d) => recommended.add(d));
      else fields[key] ??= value;
    }
  }
  const deps = new Set([...required, ...optional].map((d) => d.toLowerCase()));
  // Works with ElvUI or EllesmereUI: either one is a dependency or optional dependency.
  const integrations = [];
  if (deps.has('elvui')) integrations.push('ElvUI');
  if ([...deps].some((d) => d.startsWith('ellesmereui'))) integrations.push('EllesmereUI');
  const icon = /^Interface[\\/]Icons[\\/]([\w-]+)$/i.exec(fields.IconTexture ?? '')?.[1]?.toLowerCase() ?? null;
  const links = [];
  if (fields['X-Curse-Project-ID']) links.push({ label: 'CurseForge', url: `https://www.curseforge.com/projects/${fields['X-Curse-Project-ID']}` });
  if (fields['X-Wago-ID']) links.push({ label: 'Wago', url: `https://addons.wago.io/addons/${fields['X-Wago-ID']}` });
  if (fields['X-WoWI-ID']) links.push({ label: 'WoWInterface', url: `https://www.wowinterface.com/downloads/info${fields['X-WoWI-ID']}` });
  // The game's AddOns list groups addons by `## Category`; colour codes (|cff......|r) dropped.
  // ElvUI and its plugins only give localised categories; the site shows the English one.
  const category = (fields.Category ?? fields['Category-enUS'])?.replace(/\|c[0-9a-f]{8}|\|r/gi, '').trim() || null;
  // One of our own projects links to its page here.
  const addon = (dep) => ({ label: dep, page: own.has(dep) ? dep : undefined });
  return {
    clients: CLIENT_ORDER.filter((c) => clients.has(c)), icon, links, integrations, category,
    requires: [...required].map(addon),
    optional: [...optional].filter((d) => !required.has(d) && !hiddenOptional(d)).map(addon),
    recommended: [...recommended].map(addon),
  };
}

/**
 * The libraries a repo embeds, from the `externals` of its .pkgmeta. Libraries that
 * come from one repo (Ace3's AceAddon, AceDB, ...) are shown once, under the repo's
 * name; one of our own libraries links to its page on this site.
 */
async function readLibraries(name, branch) {
  const res = await fetch(`https://raw.githubusercontent.com/${owner}/${name}/${branch}/.pkgmeta`);
  if (!res.ok) return [];
  const block = /^externals:\s*\n((?:[ \t]+.*\n?|\s*\n)*)/m.exec(await res.text())?.[1] ?? '';
  const libs = [];
  for (const [, key, inline, rest] of block.matchAll(/^ {2}([^\s#:][^:]*):[ \t]*(\S*)[ \t]*\n((?: {4}.*\n?)*)/gm)) {
    const url = inline || /^\s+url:\s*(\S+)/m.exec(rest)?.[1] || '';
    libs.push({ lib: key.split('/').pop(), url });
  }
  const byRepo = new Map();
  for (const { lib, url } of libs) {
    const key = url || lib;
    if (!byRepo.has(key)) byRepo.set(key, []);
    byRepo.get(key).push(lib);
  }
  return [...byRepo].map(([url, names]) => {
    const repoName = /github\.com\/[^/]+\/([^/.]+(?:\.\d+)?)/.exec(url)?.[1];
    const label = names.length > 1 && repoName ? repoName : names[0];
    if (own.has(names[0])) return { label, page: names[0] };
    // A library kept in CurseForge's svn links to its CurseForge page.
    const curse = /repos\.curseforge\.com\/wow\/([\w-]+)/.exec(url)?.[1];
    if (curse) return { label, url: `https://www.curseforge.com/wow/addons/${curse}` };
    return { label, url: url.startsWith('http') ? url.replace(/\.git$/, '') : null };
  });
}

/** Copies a game icon into _site/icons/ once; returns its site path or null. */
const icons = new Map();
function fetchIcon(icon) {
  if (!icon) return null;
  if (!icons.has(icon)) {
    icons.set(icon, (async () => {
      try {
        await download(`https://render.worldofwarcraft.com/us/icons/56/${icon}.jpg`, path.join(out, 'icons', `${icon}.jpg`));
        return `icons/${icon}.jpg`;
      } catch (err) {
        console.warn(`::warning::icon ${icon}: ${err.message}`);
        return null;
      }
    })());
  }
  return icons.get(icon);
}

/** A link into the repo rather than to a site, an anchor or a scheme. */
const isRepoRelative = (url) => !/^([a-z][a-z0-9+.-]*:|#|\/\/)/i.test(url);

/** Repo path of a relative link, or null when it climbs out of the repo. */
function repoPath(url) {
  const bare = url.replace(/&amp;/g, '&').split(/[?#]/)[0];
  const clean = path.posix.normalize(decodeURIComponent(bare).replace(/^\/+/, ''));
  return clean.startsWith('..') || clean === '.' ? null : clean;
}

/** A picture that links to a film: the film, and the picture. */
const FILM = /<a[^>]*\shref="([^"]+\.mp4)"[^>]*>\s*<img[^>]*\ssrc="([^"]+)"[^>]*>\s*<\/a>/g;

/** Where a markdown file under docs/ has its page, seen from the project's page: docs/01-layout/. */
const docUrl = (file) => `${file.replace(/\.md$/i, '')}/`;
const isDoc = (file) => /^docs\/.+\.md$/i.test(file);

/** Per repo with a page here, which of its files have one, and where, seen from the project's page. */
const pages = new Map();
function pagesOf(name) {
  if (!pages.has(name)) {
    pages.set(name, listFiles(name, 'HEAD').then((files) => new Map(files
      .filter((file) => file === 'README.md' || file === 'CHANGELOG.md' || isDoc(file))
      .map((file) => [file, isDoc(file) ? docUrl(file) : file === 'README.md' ? '' : 'changes/']))));
  }
  return pages.get(name);
}

/** A link to one of our repos on GitHub, or to a file in it: the repo, the file and the heading. */
const OUR_LINK = new RegExp(`(<a[^>]*\\s)href="(https://github\\.com/${owner}/([^/"#?]+)/?(?:blob/[^/"]+/([^"#?]+))?(#[^"]*)?)"`, 'gi');
const ownByName = new Map([...own].map((name) => [name.toLowerCase(), name]));

/**
 * Links to another project with a page on this site go to that page; Alt+click still goes to GitHub (the script in the top
 * bar). `base` leads to the root of the site, `name` is the project the text is of: links to its own repo stay.
 */
async function toOurPages(html, base, name) {
  const found = [...html.matchAll(OUR_LINK)].map(([, , , repo]) => ownByName.get(repo.toLowerCase())).filter((repo) => repo && repo !== name);
  const known = new Map(await Promise.all([...new Set(found)].map(async (repo) => [repo, await pagesOf(repo)])));
  return html.replace(OUR_LINK, (m, pre, url, repo, file = 'README.md', hash = '') => {
    const ours = ownByName.get(repo.toLowerCase());
    const page = known.get(ours)?.get(decodeURIComponent(file));
    if (page === undefined) return m;
    const heading = hash === '#readme' ? '' : hash;
    return `${pre}href="${base}${ours}/${page}${heading}" data-github="${url}" title="${ours} on this site. Alt+click: on GitHub"`;
  });
}

/**
 * Makes a rendered markdown file of a repo work on this site. `file` is its path in the
 * repo, `docs` the files under docs/ that have a page here. Images are copied next to the
 * project's page at their repo path; `copied` holds those that already were. So are sounds a
 * page links to (.ogg), and their links get the class the player listens to, and pictures it links
 * to by a word, whose links become a choice under the picture above them. A picture that links to a film (.mp4) in one of our
 * releases becomes that film, to play on the page.
 */
async function localize(html, { name, branch, file, docs, copied }) {
  // The page's way back to the project's page, and the folder relative links start from.
  const up = isDoc(file) ? '../'.repeat(docUrl(file).split('/').length - 1) : '';
  const folder = path.posix.dirname(file);
  const inRepo = (url) => repoPath(url.startsWith('/') ? url : `${folder}/${url}`);
  const files = [...html.matchAll(/<img[^>]*\ssrc="([^"]+)"|<a[^>]*\shref="([^"]+\.(?:ogg|svg|webp|png)(?:#[^"]*)?)"/g)];
  await Promise.all(files.map(async ([, image, linked]) => {
    const src = image ?? linked;
    const target = isRepoRelative(src) && inRepo(src);
    if (!target) return;
    if (!copied.has(target)) {
      copied.set(target, download(`https://raw.githubusercontent.com/${owner}/${name}/${branch}/${encodeURI(target)}`, path.join(out, name, target)));
    }
    await copied.get(target);
  }));
  html = html.replace(/(<img[^>]*\ssrc=")([^"]+)"/g, (m, pre, src) =>
    isRepoRelative(src) && copied.has(inRepo(src)) ? `${pre}${up}${inRepo(src)}"` : m);

  const films = [...html.matchAll(FILM)].filter(([, url]) => url.startsWith(`https://github.com/${owner}/`));
  await Promise.all(films.map(async ([link, url, image]) => {
    const target = `films/${path.posix.basename(url)}`;
    if (!copied.has(target)) copied.set(target, download(url, path.join(out, name, target)));
    await copied.get(target);
    const alt = /\salt="([^"]*)"/.exec(link)?.[1] ?? '';
    html = html.replace(link, templates.film({ name: path.posix.basename(url, '.mp4'), src: `${up}${target}`, poster: image, alt }));
  }));

  const blob = `https://github.com/${owner}/${name}/blob/${branch}/`;
  html = html.replace(/(<a[^>]*\shref=")([^"]+)"(?=([^>]*>\s*<img)?)/g, (m, pre, href, picture) => {
    const target = href.startsWith(blob) ? repoPath(href.slice(blob.length)) : isRepoRelative(href) ? inRepo(href) : null;
    if (!target) return m;
    const hash = href.includes('#') ? href.slice(href.indexOf('#')) : '';
    if (copied.has(target)) return `${pre}${up}${target}${hash}"${target.endsWith('.ogg') ? ' class="sound"' : picture ? '' : ' class="picture"'}`;
    if (docs.has(target)) return `${pre}${up}${docUrl(target)}${hash}"`;
    if (target === 'README.md' && up) return `${pre}${up}${hash}"`;
    return `${pre}${blob}${encodeURI(target)}${hash}"`;
  });

  // GitHub prefixes heading and footnote ids with user-content- and fixes the
  // links up with its own script; drop the prefix so plain #anchors work.
  return toOurPages(html.replace(/(id|href)="(#?)user-content-/g, '$1="$2'), `${up}../`, name);
}

/** The files of a repo, in the order of their names. */
async function listFiles(name, branch) {
  const tree = await api(`/repos/${owner}/${name}/git/trees/${branch}?recursive=1`);
  return (tree?.tree ?? []).filter((e) => e.type === 'blob').map((e) => e.path).sort();
}

/** The markdown files under a repo's docs/. */
const listDocs = async (name, branch) => (await listFiles(name, branch)).filter(isDoc);

/** Renders the files under docs/; each has its path, title (its own h1), HTML and headings. */
async function renderDocs(name, branch, files, copied) {
  const docs = new Set(files);
  return Promise.all(files.map(async (file) => {
    const raw = await api(`/repos/${owner}/${name}/contents/${encodeURI(file)}?ref=${branch}`, 'application/vnd.github.html+json');
    const html = await localize(raw, { name, branch, file, docs, copied });
    const title = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1].replace(/<[^>]+>/g, '').trim();
    return { file, url: docUrl(file), title: title || path.posix.basename(file, '.md'), html, headings: headingsOf(html) };
  }));
}

/**
 * A fetch that asks again when the server has a hiccup (5xx) or finds it too much at once (429), three times at most. It
 * waits as long as the server says, else longer each time, and not all of them equally long.
 */
async function fetchAgain(url, options) {
  for (let wait = 1000; ; wait *= 3) {
    const res = await fetch(url, options);
    if ((res.status < 500 && res.status !== 429) || wait > 9000) return res;
    const asked = Number(res.headers.get('retry-after')) * 1000 || 0;
    await new Promise((done) => setTimeout(done, Math.min(60000, Math.max(asked, wait)) + Math.random() * wait));
  }
}

/**
 * A project's icon: its own IconTexture, else what sites.json `icons` gives a repo whose toc names none the site can show.
 * That is a game icon, or a picture in the repo itself, such as painted/icon.png.
 */
async function projectIcon(name, branch, own) {
  const given = own ?? site.icons?.[name] ?? 'inv_misc_questionmark';
  if (!given.includes('/')) return fetchIcon(given);
  const file = `icons/${name}${path.posix.extname(given)}`;
  await download(`https://raw.githubusercontent.com/${owner}/${name}/${branch}/${encodeURI(given)}`, path.join(out, file));
  return file;
}

async function download(url, file) {
  const res = await fetchAgain(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
}

/** Table of contents: the h2 and h3 headings, with the ids GitHub gave them. */
const headingsOf = (html) =>
  [...html.matchAll(/<h([23])[^>]*>(.*?)<\/h\1><a id="([^"]+)"/gs)].map(([, level, text, id]) => ({
    level: Number(level),
    id,
    text: text.replace(/<[^>]+>/g, '').trim(),
  }));

/** A page of the site's own (sites.json `pages`): markdown in this repo, rendered by GitHub. */
async function buildPage(page) {
  const res = await fetch('https://api.github.com/markdown', {
    method: 'POST',
    headers: {
      Accept: 'text/html',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'addon-site-build',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ text: await readFile(path.join(root, page.source), 'utf8'), mode: 'markdown' }),
  });
  if (!res.ok) throw new Error(`markdown ${page.source}: ${res.status} ${await res.text()}`);
  // The markdown endpoint gives headings no ids; give them the shape a rendered README
  // has, so the contents list and the heading styles work the same.
  const slug = (text) => text.replace(/<[^>]+>/g, '').toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
  const text = await toOurPages(await res.text(), '../'.repeat(page.path.split('/').length));
  const html = text.replace(/<h([1-4])>(.*?)<\/h\1>/gs, (m, level, text) =>
    `<div class="markdown-heading"><h${level} class="heading-element">${text}</h${level}><a id="${slug(text)}" class="anchor" href="#${slug(text)}" aria-label="Permalink: ${slug(text)}"></a></div>`);
  const dir = path.join(out, page.path);
  await mkdir(dir, { recursive: true });
  const icon = await fetchIcon(page.icon ?? 'inv_misc_questionmark');
  await writeFile(path.join(dir, 'index.html'), templates.articlePage(site, { ...page, icon }, html, headingsOf(html)));
  console.log(`${page.path}: page`);
}

/** The addons of the box, one of ours with the icon its own toc names. */
const withIcons = (addons) =>
  Promise.all(addons.map(async (a) => (a.page ? { ...a, icon: await fetchIcon((await readTocs(a.page)).icon ?? site.icons?.[a.page]) } : a)));

async function buildRepo(name, section, group) {
  const repo = await api(`/repos/${owner}/${name}`);
  if (!repo) {
    console.warn(`::warning::${owner}/${name} not found, left out`);
    return null;
  }
  const branch = repo.default_branch;
  const [readme, changelog, releases, toc, libraries, docFiles] = await Promise.all([
    api(`/repos/${owner}/${name}/readme`, 'application/vnd.github.html+json'),
    api(`/repos/${owner}/${name}/contents/CHANGELOG.md`, 'application/vnd.github.html+json'),
    api(`/repos/${owner}/${name}/releases?per_page=10`),
    readTocs(name),
    readLibraries(name, branch),
    listDocs(name, branch),
  ]);
  const dir = path.join(out, name);
  const copied = new Map();
  const html = await localize(
    readme ?? `<article class="markdown-body"><h1>${escapeHtml(name)}</h1><p>${escapeHtml(repo.description)}</p></article>`,
    { name, branch, file: 'README.md', docs: new Set(docFiles), copied });
  const docs = await renderDocs(name, branch, docFiles, copied);

  const headings = headingsOf(html);
  const release = newest(releases);

  const info = {
    name,
    description: repo.description ?? '',
    url: repo.html_url,
    updated: repo.pushed_at?.slice(0, 10),
    release: release?.tag_name ?? null,
    releaseUrl: release?.html_url ?? null,
    clients: toc.clients,
    integrations: toc.integrations,
    category: toc.category,
    libraries,
    requires: await withIcons(toc.requires),
    optional: await withIcons(toc.optional),
    recommended: await withIcons(toc.recommended),
    // A page per module, and the rest of docs/. Deeper folders (a generated API) are
    // reached through the links in the pages themselves.
    modules: docs.filter((d) => /^docs\/modules\/[^/]+$/.test(d.file)),
    docs: docs.filter((d) => /^docs\/[^/]+$/.test(d.file)),
    icon: await projectIcon(name, branch, toc.icon),
    links: [
      // Who has no page on CurseForge has the files with its release.
      ...(release && !toc.links.some((l) => l.label === 'CurseForge') ? [{ label: 'Download', url: release.html_url }] : []),
      { label: 'GitHub', url: repo.html_url },
      ...(repo.has_issues ? [{ label: 'Issues', url: `${repo.html_url}/issues` }] : []),
      ...(changelog ? [{ label: 'Changes', url: 'changes/' }] : []),
      ...toc.links,
    ],
    headings,
  };
  await mkdir(dir, { recursive: true });
  // The project page itself is written once every repo is known: a library's page
  // lists who embeds it, and that comes from the other repos' .pkgmeta.
  pending.push(() => writeFile(path.join(dir, 'index.html'), templates.repoPage(site, section, group, info, html)));
  // CHANGELOG.md gets a page of its own at <name>/changes/, its versions as the contents.
  if (changelog) {
    const changes = await toOurPages(changelog.replace(/(id|href)="(#?)user-content-/g, '$1="$2'), '../../', name);
    await mkdir(path.join(dir, 'changes'), { recursive: true });
    await writeFile(path.join(dir, 'changes', 'index.html'), templates.changesPage(site, section, info, changes, headingsOf(changes)));
  }
  for (const doc of docs) {
    await mkdir(path.join(dir, doc.url), { recursive: true });
    await writeFile(path.join(dir, doc.url, 'index.html'), templates.docPage(site, section, info, doc));
  }
  console.log(`${name}: ${copied.size} image(s), ${docs.length} doc page(s)${info.release ? `, ${info.release}` : ''}`);
  return info;
}

const templates = await import('./templates.mjs');

await rm(out, { recursive: true, force: true });
await mkdir(path.join(out, 'assets'), { recursive: true });
await cp(path.join(root, 'assets'), path.join(out, 'assets'), { recursive: true });
await fetchIcon('inv_misc_questionmark'); // the icon of a project whose toc names none
site.iconPath = await fetchIcon(site.icon ?? 'inv_misc_questionmark'); // favicon of the index pages

// Each section of sites.json becomes its own index page (addons at /, libraries
// at /libraries/); its groups are the chapters on that page.
const sections = [];
const pending = [];
for (const section of site.sections) {
  const groups = [];
  for (const group of section.groups) {
    const items = (await Promise.all(group.repos.map((name) => buildRepo(name, section, group)))).filter(Boolean);
    groups.push({ ...group, items });
  }
  sections.push({ ...section, groups });
}
// "Used by": the libraries line of every project turned around. Libraries embed each
// other too, so a library can be among the users of another.
const infos = sections.flatMap((s) => s.groups.flatMap((g) => g.items));
for (const info of infos) {
  info.usedBy = infos
    .filter((other) => other.libraries.some((l) => l.page === info.name))
    .map((other) => ({ label: other.name, page: other.name, icon: other.icon }))
    .sort((a, b) => a.label.localeCompare(b.label));
}
await Promise.all(pending.map((write) => write()));
for (const section of sections) {
  const dir = path.join(out, section.path);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'index.html'), templates.indexPage(site, sections, section));
}
for (const page of site.pages ?? []) await buildPage(page);
await writeFile(path.join(out, '404.html'), templates.notFoundPage(site, infos.map((info) => info.name)));
// What this was built with, for the workflow to compare: scripts/releases.mjs.
const built = sections.flatMap((s) => s.groups.flatMap((g) => g.items.map((info) => [info.name, info.release])));
await writeFile(path.join(out, 'releases.json'), JSON.stringify(Object.fromEntries(built)));
const count = sections.flatMap((s) => s.groups).reduce((n, g) => n + g.items.length, 0);
console.log(`Done: ${count} pages in ${path.relative(root, out)}/`);
