// Builds the site into _site/ from the READMEs of the repos listed in sites.json.
//
// Each README comes from the GitHub API already rendered to HTML, so it looks the
// way GitHub shows it. Images the README links relatively (media/x.svg) are
// copied next to the page, at the same relative path, so their src keeps working;
// other relative links (LICENSE, docs/usage.md) point back into the repo on GitHub.
//
// Run: GITHUB_TOKEN=... node scripts/build.mjs   (unauthenticated: 60 requests/hour, too few)

import { mkdir, readFile, rm, writeFile, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, '_site');
const site = JSON.parse(await readFile(path.join(root, 'sites.json'), 'utf8'));
const owner = site.owner;
const token = process.env.GITHUB_TOKEN;

/** GET from the GitHub API; null on 404, text for HTML, parsed JSON otherwise. */
async function api(endpoint, accept = 'application/vnd.github+json') {
  const res = await fetch(`https://api.github.com${endpoint}`, {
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
async function readTocs(name, branch) {
  const listing = (await api(`/repos/${owner}/${name}/contents/?ref=${branch}`)) ?? [];
  const fields = {};
  const clients = new Set();
  const required = new Set();
  const optional = new Set();
  for (const entry of listing.filter((e) => e.type === 'file' && e.name.endsWith('.toc'))) {
    const text = await (await fetch(entry.download_url)).text();
    for (const [, key, value] of text.matchAll(/^##\s*([\w-]+)\s*:\s*(.+?)\s*$/gm)) {
      // Dependency lists are comma separated; a folder name may hold spaces ("LFG - How It Should Be").
      const list = () => value.split(',').map((d) => d.trim()).filter(Boolean);
      if (key === 'Interface') value.split(/[,\s]+/).map(clientOf).forEach((c) => c && clients.add(c));
      else if (/^OptionalDeps$/i.test(key)) list().forEach((d) => optional.add(d));
      else if (/^(Dependencies|RequiredDeps|Dep\w*)$/i.test(key)) list().forEach((d) => required.add(d));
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
  // Each dependency is a chip; one of our own projects links to its page here.
  const chip = (dep) => ({ label: dep, page: own.has(dep) ? dep : undefined });
  return {
    clients: CLIENT_ORDER.filter((c) => clients.has(c)), icon, links, integrations, category,
    requires: [...required].map(chip),
    optional: [...optional].filter((d) => !required.has(d) && !hiddenOptional(d)).map(chip),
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

async function download(url, file) {
  const res = await fetch(url);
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
  const html = (await res.text()).replace(/<h([1-4])>(.*?)<\/h\1>/gs, (m, level, text) =>
    `<div class="markdown-heading"><h${level} class="heading-element">${text}</h${level}><a id="${slug(text)}" class="anchor" href="#${slug(text)}" aria-label="Permalink: ${slug(text)}"></a></div>`);
  const dir = path.join(out, page.path);
  await mkdir(dir, { recursive: true });
  const icon = await fetchIcon(page.icon ?? 'inv_misc_questionmark');
  await writeFile(path.join(dir, 'index.html'), templates.articlePage(site, { ...page, icon }, html, headingsOf(html)));
  console.log(`${page.path}: page`);
}

async function buildRepo(name, section, group) {
  const repo = await api(`/repos/${owner}/${name}`);
  if (!repo) {
    console.warn(`::warning::${owner}/${name} not found, left out`);
    return null;
  }
  const branch = repo.default_branch;
  const [readme, changelog, releases, toc, libraries] = await Promise.all([
    api(`/repos/${owner}/${name}/readme`, 'application/vnd.github.html+json'),
    api(`/repos/${owner}/${name}/contents/CHANGELOG.md`, 'application/vnd.github.html+json'),
    api(`/repos/${owner}/${name}/releases?per_page=1`),
    readTocs(name, branch),
    readLibraries(name, branch),
  ]);
  const dir = path.join(out, name);
  let html = readme ?? `<article class="markdown-body"><h1>${escapeHtml(name)}</h1><p>${escapeHtml(repo.description)}</p></article>`;

  // Relative images: copy into the page's folder so the src stays as it is.
  const assets = new Set();
  for (const [, src] of html.matchAll(/<img[^>]*\ssrc="([^"]+)"/g)) {
    const file = isRepoRelative(src) && repoPath(src);
    if (!file || assets.has(file)) continue;
    await download(`https://raw.githubusercontent.com/${owner}/${name}/${branch}/${encodeURI(file)}`, path.join(dir, file));
    assets.add(file);
  }
  html = html.replace(/(<img[^>]*\ssrc=")([^"]+)"/g, (m, pre, src) =>
    isRepoRelative(src) && assets.has(repoPath(src)) ? `${pre}${repoPath(src)}"` : m);

  // Other relative links go to the file on GitHub; ones to a copied image stay here.
  html = html.replace(/(<a[^>]*\shref=")([^"]+)"/g, (m, pre, href) => {
    if (!isRepoRelative(href)) return m;
    const file = repoPath(href);
    if (!file) return m;
    if (assets.has(file)) return `${pre}${file}"`;
    const hash = href.includes('#') ? href.slice(href.indexOf('#')) : '';
    return `${pre}https://github.com/${owner}/${name}/blob/${branch}/${encodeURI(file)}${hash}"`;
  });

  // GitHub prefixes heading and footnote ids with user-content- and fixes the
  // links up with its own script; drop the prefix so plain #anchors work.
  html = html.replace(/(id|href)="(#?)user-content-/g, '$1="$2');

  const headings = headingsOf(html);

  const info = {
    name,
    description: repo.description ?? '',
    url: repo.html_url,
    updated: repo.pushed_at?.slice(0, 10),
    release: releases?.[0]?.tag_name ?? null,
    clients: toc.clients,
    integrations: toc.integrations,
    category: toc.category,
    libraries,
    requires: toc.requires,
    optional: toc.optional,
    // sites.json `icons` gives a game icon to a repo whose toc names none, or one the
    // site cannot show (an addon's own .tga); a repo's own IconTexture is preferred.
    icon: await fetchIcon(toc.icon ?? site.icons?.[name] ?? 'inv_misc_questionmark'),
    links: [
      { label: 'GitHub', url: repo.html_url },
      ...(repo.has_issues ? [{ label: 'Issues', url: `${repo.html_url}/issues` }] : []),
      ...(changelog ? [{ label: 'Changes', url: 'changes/' }] : []),
      ...toc.links,
    ],
    headings,
  };
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'index.html'), templates.repoPage(site, section, group, info, html));
  // CHANGELOG.md gets a page of its own at <name>/changes/, its versions as the contents.
  if (changelog) {
    const changes = changelog.replace(/(id|href)="(#?)user-content-/g, '$1="$2');
    await mkdir(path.join(dir, 'changes'), { recursive: true });
    await writeFile(path.join(dir, 'changes', 'index.html'), templates.changesPage(site, section, info, changes, headingsOf(changes)));
  }
  console.log(`${name}: ${assets.size} image(s)${info.release ? `, ${info.release}` : ''}`);
  return info;
}

const templates = await import('./templates.mjs');

await rm(out, { recursive: true, force: true });
await mkdir(path.join(out, 'assets'), { recursive: true });
await copyFile(path.join(root, 'assets', 'site.css'), path.join(out, 'assets', 'site.css'));
await fetchIcon('inv_misc_questionmark'); // the icon of a project whose toc names none
site.iconPath = await fetchIcon(site.icon ?? 'inv_misc_questionmark'); // favicon of the index pages

// Each section of sites.json becomes its own index page (addons at /, libraries
// at /libraries/); its groups are the chapters on that page.
const sections = [];
for (const section of site.sections) {
  const groups = [];
  for (const group of section.groups) {
    const items = (await Promise.all(group.repos.map((name) => buildRepo(name, section, group)))).filter(Boolean);
    groups.push({ ...group, items });
  }
  sections.push({ ...section, groups });
}
for (const section of sections) {
  const dir = path.join(out, section.path);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'index.html'), templates.indexPage(site, sections, section));
}
for (const page of site.pages ?? []) await buildPage(page);
const count = sections.flatMap((s) => s.groups).reduce((n, g) => n + g.items.length, 0);
console.log(`Done: ${count} pages in ${path.relative(root, out)}/`);
