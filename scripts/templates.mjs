// HTML for the index pages and the project pages. The look is a spellbook: leather
// ground, parchment leaves, square game icons with a gold rim, and tabs on the
// book's edge for the groups. All paths are relative, so the site works at any
// base URL and from a local server.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const MARKDOWN_CSS ='https://cdn.jsdelivr.net/npm/github-markdown-css@5/github-markdown-light.min.css';
// Under every page: whose the game is, and what a visit gives away.
const NOTICE = `
<p>Made by a player, not affiliated with or endorsed by Blizzard Entertainment. World of Warcraft and its names, logos and icons belong to Blizzard Entertainment, Inc.; other addons and their names to their makers. The addons come as they are, without warranty.</p>
<p>This site has no ads and does not track you. If you pick a look, or the table instead of the book, your browser remembers that for next time (in local storage, much like a cookie); it is not sent anywhere. GitHub hosts it, and fonts, styles and some pictures come from Google Fonts, jsDelivr, Shields.io and GitHub, which see your IP address as any site does.</p>`;

const FONTS = 'https://fonts.googleapis.com/css2?family=Marcellus+SC&family=Overpass:wght@400;700&family=PT+Sans:ital,wght@0,400;0,700;1,400&family=PT+Sans+Narrow:wght@400;700&display=swap';
const FALLBACK_ICON = 'icons/inv_misc_questionmark.jpg';

export const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** A repo name that may wrap between its words on a narrow screen (Reagent|Recipe|Vendor). */
const wrapName = (name) => escapeHtml(name).replace(/([a-z])(?=[A-Z])|(_)/g, '$1$2<wbr>');

const built = new Date().toISOString().slice(0, 10);

// The stylesheet's link carries a hash of its content, so a browser fetches it again
// after every change instead of styling new markup with a cached old copy.
const versioned = (file) => `assets/${file}?v=${createHash('sha256').update(readFileSync(new URL(`../assets/${file}`, import.meta.url))).digest('hex').slice(0, 10)}`;

/** The looks of the site: its own, and the ones of assets/skins.css. */
const SKINS = { '': 'Parchment', elvui: 'ElvUI', ellesmere: 'EllesmereUI' };

/** Clients in the order the site lists them (as build.mjs orders them). */
const CLIENT_LIST = ['Forever', 'Classic Era', 'TBC', 'Wrath', 'Cata', 'Mists', 'Retail'];

/** Relative URL of a section's index page, seen from `base` (the path back to the site root). */
const sectionUrl = (base, section) => `${base}${section.path ? `${section.path}/` : ''}`;

// Video.js, for a page with a film. All its files have to be of one version.
const PLAYER = 'https://cdn.jsdelivr.net/npm/@videojs/cdn@10.10.0';
const FILM_FONTS = 'https://fonts.googleapis.com/css2?family=Bangers&family=Black+Ops+One&family=Cinzel+Decorative:wght@700&family=Fredoka&family=MedievalSharp&family=New+Rocker&family=Orbitron&family=Russo+One&family=VT323&display=swap';

/** A film to play on the page, in the skin assets/films.css has for its `name`. */
export const film = ({ name, src, poster, alt }) =>
  `<video-player class="film" data-film="${name}" poster="${poster}"><video-skin><video controls playsinline preload="none" poster="${poster}" src="${src}" aria-label="${alt}"></video></video-skin><button class="film-play" type="button" hidden>Play with sound</button></video-player>`;

// The browser's own controls go once the player has its own; without the script they stay. One film plays at a time.
const films = (html, base) => (html.includes('<video-player') ? `<link rel="stylesheet" href="${FILM_FONTS}">
<link rel="stylesheet" href="${PLAYER}/global.css">
<link rel="stylesheet" href="${base}${versioned('films.css')}">
<script type="module" src="${PLAYER}/video.js"></script>
<script type="module">
const films = [...document.querySelectorAll('.film video')];
customElements.whenDefined('video-skin').then(() => films.forEach((film) => film.removeAttribute('controls')));
films.forEach((film) => {
  const button = film.closest('.film').querySelector('.film-play');
  const name = () => { button.textContent = film.paused ? 'Play with sound' : film.muted ? 'Sound on' : 'Pause'; };
  button.hidden = false;
  button.addEventListener('click', () => {
    if (!film.paused && !film.muted) return film.pause();
    film.muted = false;
    film.volume ||= 1;
    film.play();
  });
  film.addEventListener('play', () => films.forEach((other) => other !== film && other.pause()));
  for (const event of ['play', 'pause', 'volumechange']) film.addEventListener(event, name);
});
</script>` : '');

/** `icon` is the favicon: the project's or page's own icon, the site's on an index page. */
function head({ title, description, base, icon, css = [], canonical }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
${canonical ? `<link rel="canonical" href="${escapeHtml(canonical)}">\n` : ''}<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="icon" href="${base}${icon ?? FALLBACK_ICON}">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
${css.map((href) => `<link rel="stylesheet" href="${href}">`).join('\n')}
<link rel="stylesheet" href="${base}${versioned('site.css')}">
<link rel="stylesheet" href="${base}${versioned('skins.css')}">
<script>document.documentElement.classList.add('js'); try { const skin = localStorage.getItem('skin'); if (skin) document.documentElement.dataset.skin = skin; } catch {}</script>
</head>`;
}

/** The books (Addons, ElvUI, Libraries) and the site's own pages in the top bar. */
function topBar(site, sections, current, base) {
  const link = (href, title, on) => `<a href="${href}"${on ? ' aria-current="page"' : ''}>${escapeHtml(title)}</a>`;
  const books = sections.map((s) => link(sectionUrl(base, s), s.title, s === current)).join('');
  const pages = (site.pages ?? []).map((p) => link(`${base}${p.path}/`, p.title, p.path === current?.path && !current.groups)).join('');
  return `<header class="topbar">
  <a class="brand" href="${base}">${escapeHtml(site.title)}</a>
  <nav class="books" aria-label="Books">${books}${pages ? `<span class="sep" aria-hidden="true"></span>${pages}` : ''}</nav>
  <label class="skin-choice" hidden>Look
    <select>${Object.entries(SKINS).map(([key, name]) => `<option value="${key}">${name}</option>`).join('')}</select>
  </label>
</header>
<div class="menu"><details><summary>Menu<span class="menu-now"></span></summary></details></div>
<script>
(() => {
  const choice = document.querySelector('.skin-choice'), select = choice.querySelector('select'), root = document.documentElement;
  choice.hidden = false;
  select.value = root.dataset.skin ?? '';
  select.addEventListener('change', () => {
    if (select.value) root.dataset.skin = select.value; else delete root.dataset.skin;
    try { localStorage.setItem('skin', select.value); } catch {}
  });
  // A link to another project of ours goes to its page here, and with Alt to GitHub.
  document.addEventListener('click', (e) => {
    const link = e.altKey && e.target.closest('a[data-github]');
    if (!link) return;
    e.preventDefault();
    location.href = link.dataset.github;
  });
})();
</script>`;
}

/**
 * Contents list beside a long text, from its h2 and h3 headings. Its first entry goes
 * back to the page head: "Introduction" where text comes before the first heading (a
 * README, a page of the site's own), "Top" where it does not (a changelog).
 */
function contents(headings, first = 'Introduction') {
  if (!headings.length) return '';
  return `<aside class="toc">
  <details open>
    <summary>Contents</summary>
    <ol>
${[{ level: 2, id: 'top', text: first }, ...headings].map((h) => `      <li class="l${h.level}"><a href="#${escapeHtml(h.id)}">${escapeHtml(h.text)}</a></li>`).join('\n')}
    </ol>
  </details>
</aside>`;
}

/**
 * The menu beside a page under docs/: the project's modules and pages, with the open one's
 * own headings below it. A page that is in neither list comes first.
 */
function docMenu(up, info, doc) {
  const own = [
    `      <li><a class="open" href="#top">${escapeHtml(doc.title)}${changeTag(doc)}</a></li>`,
    ...doc.headings.map((h) => `      <li class="l3"><a href="#${escapeHtml(h.id)}">${escapeHtml(h.text)}</a></li>`),
  ].join('\n');
  const listed = [info.modules, info.docs].some((docs) => docs?.includes(doc));
  const group = (label, docs) => docs?.length ? [
    `      <li class="group">${label}</li>`,
    ...docs.map((d) => d === doc ? own : `      <li><a href="${up}${encodeURI(d.url)}">${escapeHtml(d.title)}${changeTag(d)}</a></li>`),
  ].join('\n') : '';
  return `<aside class="toc" aria-label="Pages about ${escapeHtml(info.name)}" data-top="${escapeHtml(doc.title)}">
  <details open>
    <summary>Contents</summary>
    <ol>
${[listed ? '' : own, group('Modules', info.modules), group('Pages', info.docs)].filter(Boolean).join('\n')}
    </ol>
  </details>
</aside>`;
}

const dropFirstH1 = (html) => html.replace(/<div class="markdown-heading"[^>]*><h1[\s\S]*?<\/div>/, '');

/**
 * The page GitHub Pages shows for an address that is not there (404.html). An address that starts with a
 * project's former name, or its name in other letters (lightwork), goes on to that project's page; a page under docs/
 * that only the next version has, and next/ itself once it is released, go on to where the page is now.
 */
export function notFoundPage(site, names) {
  const base = '/';
  const now = Object.fromEntries([
    ...names.map((name) => [name.toLowerCase(), name]),
    ...Object.entries(site.renamed ?? {}).map(([old, name]) => [old.toLowerCase(), name]),
  ]);
  return `${head({ title: `Not found · ${site.title}`, description: 'This page is not here.', base, icon: site.iconPath })}
<body>
<script>
(() => {
  const now = ${JSON.stringify(now)};
  const [, name, ...rest] = location.pathname.split('/');
  const to = Object.hasOwn(now, name.toLowerCase()) && now[name.toLowerCase()];
  const go = (path) => location.replace(\`/\${[to, ...path].join('/')}\${location.search}\${location.hash}\`);
  if (!to) return;
  if (to !== name) return go(rest);
  const other = rest[0] === 'next' ? rest.slice(1) : rest[0] === 'docs' ? ['next', ...rest] : null;
  if (other) fetch(\`/\${[to, ...other].join('/')}\`, { method: 'HEAD' }).then((res) => res.ok && go(other));
})();
</script>
${topBar(site, site.sections, null, base)}
<div class="book">
  <article class="leaf page no-toc">
    <header class="entry-head" id="top">
      <span class="icon big"><img src="${base}${site.iconPath}" alt="" width="56" height="56"></span>
      <div>
        <h1>This page is not here</h1>
        <p class="desc">It may have moved, or never was. <a href="${base}">All addons and libraries</a></p>
      </div>
    </header>
  </article>
</div>
${SPY}
</body>
</html>
`;
}

/** A page of the site's own, such as how the addons are built. */
export function articlePage(site, page, html, headings) {
  const base = '../';
  const toc = contents(headings);
  return `${head({ title: `${page.title} · ${site.title}`, description: page.description, base, icon: page.icon, css: [MARKDOWN_CSS] })}
<body>
${topBar(site, site.sections, page, base)}
<div class="book">
  <article class="leaf page${toc ? '' : ' no-toc'}">
    <header class="entry-head" id="top">
      <span class="icon big"><img src="${base}${page.icon}" alt="" width="56" height="56"></span>
      <div>
        <h1>${escapeHtml(page.title)}</h1>
        <p class="desc">${escapeHtml(page.description)}</p>
      </div>
    </header>
    ${toc}
    <div class="readme">
<article class="markdown-body">
${dropFirstH1(html)}
</article>
    </div>
  </article>
</div>
<footer class="foot">Built ${built}.${NOTICE}</footer>
${SPY}
</body>
</html>
`;
}

/**
 * A project's icon and name carry the same view-transition-name on the index and on
 * its own page, so the browser moves them from the entry into the page head.
 */
const vt = (kind, info) => ` style="view-transition-name: ${kind}-${info.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}"`;

const icon = (base, info, size = '', shared = false) =>
  `<span class="icon${size}"${shared ? vt('icon', info) : ''}><img src="${base}${info.icon ?? FALLBACK_ICON}" alt="" width="56" height="56" loading="lazy"></span>`;

/** The clients as the logos of their games (assets/clients/<name>.webp), the name in the tooltip. */
const clients = (base, info) => info.clients.map((name) =>
  `<img class="client" src="${base}assets/clients/${name.toLowerCase().replace(' ', '-')}.webp" alt="${escapeHtml(name)}" title="${escapeHtml(name)}" height="24">`).join(' ');

/** Clients, release and date, the line under a name where the spellbook shows a spell's rank. */
function rank(base, info, withDate = false) {
  const version = !info.release ? (info.version.kind === 'next' ? 'next version' : 'not released yet') : withDate
    ? `<a href="${escapeHtml(info.releaseUrl)}">${escapeHtml(info.release)}</a>` : escapeHtml(info.release);
  const parts = [version, withDate && info.updated && escapeHtml(`updated ${info.updated}`)].filter(Boolean);
  return [clients(base, info), ...parts].filter(Boolean).join(' <span aria-hidden="true">/</span> ');
}

/**
 * Icons before a button's label: Octicons (16px grid, MIT) and the CurseForge mark from
 * Simple Icons (24px grid, CC0). Buttons without one stay text only.
 */
const octicon = (d, size = 16) => `<svg class="btn-icon" viewBox="0 0 ${size} ${size}" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
const BUTTON_ICONS = {
  CurseForge: octicon('M18.326 9.2145S23.2261 8.4418 24 6.1882h-7.5066V4.4H0l2.0318 2.3576V9.173s5.1267-.2665 7.1098 1.2372c2.7146 2.516-3.053 5.917-3.053 5.917L5.0995 19.6c1.5465-1.4726 4.494-3.3775 9.8983-3.2857-2.0565.65-4.1245 1.6651-5.7344 3.2857h10.9248l-1.0288-3.2726s-7.918-4.6688-.8336-7.1127z', 24),
  GitHub: octicon('M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z'),
  Download: octicon('M2.75 14A1.75 1.75 0 0 1 1 12.25v-2.5a.75.75 0 0 1 1.5 0v2.5c0 .138.112.25.25.25h10.5a.25.25 0 0 0 .25-.25v-2.5a.75.75 0 0 1 1.5 0v2.5A1.75 1.75 0 0 1 13.25 14ZM7.25 7.689V2a.75.75 0 0 1 1.5 0v5.689l1.97-1.969a.749.749 0 1 1 1.06 1.06l-3.25 3.25a.749.749 0 0 1-1.06 0L4.22 6.78a.749.749 0 1 1 1.06-1.06l1.97 1.969Z'),
  Changes: octicon('m.427 1.927 1.215 1.215a8.002 8.002 0 1 1-1.6 5.685.75.75 0 1 1 1.493-.154 6.5 6.5 0 1 0 1.18-4.458l1.358 1.358A.25.25 0 0 1 3.896 6H.25A.25.25 0 0 1 0 5.75V2.104a.25.25 0 0 1 .427-.177ZM7.75 4a.75.75 0 0 1 .75.75v2.992l2.028.812a.75.75 0 0 1-.557 1.392l-2.5-1A.751.751 0 0 1 7 8.25v-3.5A.75.75 0 0 1 7.75 4Z'),
  Issues: octicon('M8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0ZM1.5 8a6.5 6.5 0 1 0 13 0 6.5 6.5 0 0 0-13 0Z'),
};

const INTEGRATION_SITES = { ElvUI: 'https://tukui.org/elvui', EllesmereUI: 'https://ellesmereui.com/' };

/** ElvUI / EllesmereUI labels, each to its own website, leaving out the one the whole book is about. */
const tags = (info, section) =>
  info.integrations
    .filter((t) => t !== section.integration)
    .map((t) => `<a class="tag" href="${INTEGRATION_SITES[t]}" title="Works with ${escapeHtml(t)}: to its website">${escapeHtml(t)}</a>`)
    .join('');

/** Where an addon or library of the box leads: its page here, else its repo if known. */
const target = (base, item) => (item.page ? `${base}${encodeURI(item.page)}/` : item.url);

/** A label of the box with what belongs to it. */
const boxLine = (label, body) => `<div class="info-line"><span class="info-label">${label}</span> ${body}</div>`;

/** Pages to read, as a contents list. */
function docLine(label, docs) {
  if (!docs?.length) return '';
  const rows = docs.map((d) => `<li><a href="${encodeURI(d.url)}">${escapeHtml(d.title)}</a>${changeTag(d)}</li>`);
  return boxLine(label, `<ul class="info-pages">${rows.join('')}</ul>`);
}

/** Other addons, each on a plate, one of ours with its icon. */
function addonLine(base, label, items) {
  if (!items?.length) return '';
  const plates = items.map((a) => {
    const href = target(base, a);
    const body = `${a.icon ? `<img src="${base}${a.icon}" alt="" width="20" height="20" loading="lazy">` : ''}${escapeHtml(a.label)}`;
    return href ? `<a class="addon" href="${href}">${body}</a>` : `<span class="addon">${body}</span>`;
  });
  return boxLine(label, `<span class="info-addons">${plates.join(' ')}</span>`);
}

/** The embedded libraries, in one quiet sentence. */
function libraryLine(base, label, items) {
  if (!items?.length) return '';
  const names = items.map((l) => {
    const href = target(base, l);
    return href ? `<a href="${href}">${escapeHtml(l.label)}</a>` : escapeHtml(l.label);
  });
  return boxLine(label, `<span class="info-libs">${names.join(', ')}</span>`);
}

/** An entry's name is an h3 under a chapter title, or an h2 in a book without chapters. */
function entry(base, section, info, h = 'h3') {
  return `<article class="spell">
  ${icon(base, info, '', true)}
  <div>
    <${h}><a href="${base}${encodeURI(info.name)}/"><span class="name"${vt('name', info)}>${wrapName(info.name)}</span></a>${tags(info, section)}</${h}>
    <p>${escapeHtml(info.description)}</p>
    <p class="rank">${rank(base, info)}</p>
  </div>
</article>`;
}

/**
 * The same projects as a table, sortable by its column buttons. Every cell carries
 * its sort key in data-key, so sorting never parses the visible text.
 */
function ledger(base, section) {
  const items = section.groups.flatMap((g) => g.items);
  const withTags = items.some((info) => tags(info, section));
  const withCategory = items.some((info) => info.category);
  const header = (label, type) =>
    `<th scope="col" aria-sort="none"><button type="button" data-type="${type}">${label}</button></th>`;
  // Each row carries what the filters match on: free text, clients, category, works with.
  const rowData = (info) =>
    ` data-text="${escapeHtml(`${info.name} ${info.description} ${info.category ?? ''}`.toLowerCase())}"` +
    ` data-clients="${escapeHtml(info.clients.join('|'))}" data-category="${escapeHtml(info.category ?? '')}"` +
    ` data-with="${escapeHtml(info.integrations.join('|'))}"`;
  const choice = (name, label, values) => values.length < 2 ? '' : `<label>${label}
      <select data-filter="${name}"><option value="">All</option>${values.map((v) => `<option>${escapeHtml(v)}</option>`).join('')}</select>
    </label>`;
  const distinct = (pick) => [...new Set(items.flatMap(pick))];
  const clientList = distinct((i) => i.clients).sort((a, b) => CLIENT_LIST.indexOf(a) - CLIENT_LIST.indexOf(b));
  const filters = `<div class="ledger-filters" role="search">
    <label>Search
      <input type="search" data-filter="text" placeholder="Name or what it does" autocomplete="off">
    </label>
    ${choice('category', 'Category', distinct((i) => (i.category ? [i.category] : [])).sort())}
    ${choice('clients', 'Client', clientList)}
    ${withTags ? choice('with', 'UI', distinct((i) => i.integrations).sort()) : ''}
    <p class="ledger-count" aria-live="polite"></p>
  </div>`;
  const rows = items.map((info) => `<tr${rowData(info)}>
  <td data-key="${escapeHtml(info.name.toLowerCase())}"><a class="ledger-name" href="${base}${encodeURI(info.name)}/">${icon(base, info, ' small')}<span>${wrapName(info.name)}</span></a></td>
  ${withCategory ? `<td data-key="${escapeHtml(info.category ?? '~')}">${info.category ? escapeHtml(info.category) : '<span class="none">–</span>'}</td>` : ''}
  <td data-key="${info.clients.length}">${clients(base, info)}</td>
  ${withTags ? `<td data-key="${escapeHtml(info.integrations.join(' '))}">${tags(info, section) || '<span class="none">–</span>'}</td>` : ''}
  <td class="nowrap" data-key="${escapeHtml(info.release ?? '')}">${escapeHtml(info.release ?? 'not released yet')}</td>
  <td class="nowrap" data-key="${info.updated ?? ''}">${escapeHtml(info.updated ?? '')}</td>
</tr>`);
  return `${filters}
<div class="ledger-wrap">
<table class="ledger">
  <thead><tr>
    ${header('Name', 'text')}
    ${withCategory ? header('Category', 'text') : ''}
    ${header('Clients', 'number')}
    ${withTags ? header('UI', 'text') : ''}
    ${header('Version', 'text')}
    ${header('Updated', 'text')}
  </tr></thead>
  <tbody>
${rows.join('\n')}
  </tbody>
</table>
<p class="ledger-empty" hidden>Nothing matches these filters.</p>
</div>`;
}

export function indexPage(site, sections, section) {
  const base = section.path ? '../' : './';
  // A book of one chapter needs neither tabs nor a chapter title under its own.
  const solo = section.groups.filter((g) => g.items.length).length < 2;
  const tabs = solo ? '' : section.groups
    .filter((g) => g.items.length)
    .map((g) => `<a href="#${g.id}" title="${escapeHtml(g.title)}">${icon(base, g.items[0])}<span>${escapeHtml(g.title)}</span></a>`)
    .join('\n');
  const chapters = section.groups
    .filter((g) => g.items.length)
    .map((g) => `<section class="chapter" id="${g.id}"${solo ? '' : ` aria-labelledby="${g.id}-title"`}>
  ${solo ? '' : `<h2 id="${g.id}-title">${escapeHtml(g.title)}</h2>`}
  <div class="spells">
${g.items.map((info) => entry(base, section, info, solo ? 'h2' : 'h3')).join('\n')}
  </div>
</section>`)
    .join('\n');
  return `${head({ title: section.path ? `${section.title} · ${site.title}` : site.title, description: section.intro, base, icon: site.iconPath })}
<body>
${topBar(site, sections, section, base)}
<div class="book${solo ? ' solo' : ''}">
  <div class="leaf spread">
    <header class="leaf-head">
      <h1>${escapeHtml(section.title)}</h1>
      <p>${escapeHtml(section.path ? section.intro : site.intro)}</p>
      <div class="views" role="group" aria-label="View" hidden>
        <button type="button" data-view="book" aria-pressed="true">Spellbook</button>
        <button type="button" data-view="table" aria-pressed="false">Table</button>
      </div>
    </header>
    <div class="view-book">
${chapters}
    </div>
    <div class="view-table" hidden>
${ledger(base, section)}
    </div>
  </div>
  ${solo ? '' : `<nav class="tabs" aria-label="Chapters">
${tabs}
  </nav>`}
</div>
<footer class="foot">Built ${built} from the READMEs on <a href="https://github.com/${site.owner}">github.com/${escapeHtml(site.owner)}</a>.${NOTICE}</footer>
${SPY}
${VIEWS}
</body>
</html>
`;
}

/**
 * A project's CHANGELOG.md, one folder below its page. The icon and name carry the
 * project page's view-transition names, so they stay put when moving between the two.
 */
export function changesPage(site, section, info, changelog, headings) {
  const base = '../../';
  const next = info.versions.find((v) => v.kind === 'next');
  if (info.released) {
    headings = headings.map((h) => (h.text === 'Unreleased' ? { ...h, text: 'In the next version' } : h));
    changelog = changelog.replace(/(<h2[^>]*>)\[?Unreleased\]?(<\/h2>[\s\S]*?<\/div>)/, (m, open, close) =>
      `${open}In the next version${close}<p>Not released yet${next ? `; the <a href="../${next.dir}">pages of the next version</a> show it` : ''}.</p>`);
  }
  const toc = contents(headings, 'Top');
  return `${head({ title: `Changes · ${info.name} · ${site.title}`, description: `What changed in ${info.name}.`, base, icon: info.icon, css: [MARKDOWN_CSS] })}
<body>
${topBar(site, site.sections, section, base)}
<div class="book">
  <article class="leaf page${toc ? '' : ' no-toc'}">
    <header class="entry-head" id="top">
      ${icon(base, info, ' big', true)}
      <div>
        <h1><span class="name"${vt('name', info)}>${wrapName(info.name)}</span></h1>
        <p class="desc">What changed, newest first.</p>
        <nav class="buttons" aria-label="Links">
          <a class="btn" href="../">README</a>
          <a class="btn" href="${info.url}/blob/HEAD/CHANGELOG.md">${BUTTON_ICONS.GitHub}CHANGELOG.md</a>
        </nav>
      </div>
    </header>
    ${toc}
    <div class="readme">
${dropFirstH1(changelog)}
    </div>
  </article>
</div>
<footer class="foot">From the changelog of <a href="${info.url}">${escapeHtml(site.owner)}/${escapeHtml(info.name)}</a>, built ${built}.${NOTICE}</footer>
${SPY}
</body>
</html>
`;
}

/** Where the root of the site is, seen from the folder of a version: '../', or '../../' for one with a folder of its own. */
const baseOf = (info) => (info.version.dir ? '../../' : '../');

/** The address search engines should show for a page: that of the newest release, or its own when only this version has it. */
function canonical(site, info, file = null) {
  const normal = info.versions.find((v) => !v.dir);
  const dir = !file || normal.files.has(file) ? '' : info.version.dir;
  return `${site.url}/${info.name}/${dir}${file ? encodeURI(file.replace(/\.md$/i, '/')) : ''}`;
}

/** A page that is new, or differs, in the version that is not released yet. */
const changeTag = (doc) => (doc.change ? ` <span class="change ${doc.change}">${doc.change === 'new' ? 'New' : 'Changed'}</span>` : '');

/**
 * The versions a project has pages of, each a link to the same page there, and what to know about the one that is open.
 * `up` leads to the folder of this version, `file` is the page under docs/, null for the README.
 */
function versionBar(info, up, file = null, change = info.change) {
  const { versions, version } = info;
  const home = version.dir ? '../' : '';
  const newest = versions.find((v) => v.kind === 'newest');
  const to = (v) => `${up}${home}${v.dir}${file && v.files.has(file) ? encodeURI(file.replace(/\.md$/i, '/')) : ''}` || './';
  const label = (v) => `${escapeHtml(v.label)}${v.kind === 'newest' ? ' <small>newest</small>' : v.kind === 'beta' ? ' <small>beta</small>' : ''}`;
  const list = versions.length < 2 ? '' : `<nav class="versions" aria-label="Version">
      <span>Version</span>
      <ul>${versions.map((v) => `<li><a href="${to(v)}"${v === version ? ' aria-current="page"' : ''}>${label(v)}</a></li>`).join('')}</ul>
    </nav>`;
  const back = newest && `<a href="${to(newest)}">${escapeHtml(newest.label)}</a>`;
  const gone = info.gone?.length && !file ? ` Gone in it: ${info.gone.map((f) => `<a href="${up}${home}${encodeURI(f.replace(/\.md$/i, '/'))}">${escapeHtml(f)}</a>`).join(', ')}.` : '';
  const test = (text) => `<a href="${escapeHtml(info.test)}">${text}</a>`;
  const said = {
    next: () => `<strong>Not released yet.</strong> This is what the next version brings; what you can download now is ${back}${
      info.test ? `, or the ${test('test version')} (zip) with all of this in it, built by itself and maybe not tried in the game yet` : ''}. ${
      change === 'new' ? 'This page is new.' : change ? 'What changed is marked.' : 'Nothing changed on this page.'}${gone}${
      change === 'changed' ? '<label class="changes-switch"><input type="checkbox" role="switch" checked> Show changes</label>' : ''}`,
    unreleased: () => `<strong>Not released yet.</strong> ${
      info.test ? `There is only a ${test('test version')} (zip) to download, built by itself and maybe not tried in the game yet.` : 'There is no version to download so far.'} This page tells what is on GitHub now, and that can still change.`,
    older: () => `These pages are about an older version. The newest is ${back}.`,
    beta: () => `These pages are about an older beta. The newest version is ${back}.`,
  }[version.kind]?.();
  return list || said ? `<div class="version-bar">${list}${said ? `<p class="version-note">${said}</p>` : ''}</div>` : '';
}

/** A picture in two versions, one on top of the other with a slider between them; next to each other without the script. */
export const compared = (before, after) => `<span class="compare"><span class="compare-before"><img src="${before.src}" alt="Before: ${before.alt}"><small>Before</small></span><span class="compare-after"><img src="${after.src}" alt="${after.alt}"><small>Next version</small></span></span>`;

// The switch for the marks (kept in the browser), and the slider: only for two pictures of the same size, as others
// do not fit on each other.
const CHANGES = `<script>
(() => {
  const label = document.querySelector('.changes-switch'), box = label?.querySelector('input');
  const added = document.querySelectorAll('ins');
  const show = (on) => {
    document.documentElement.classList.toggle('no-changes', !on);
    // Without the marks a screen reader does not say "inserted" either.
    for (const ins of added) on ? ins.removeAttribute('role') : ins.setAttribute('role', 'none');
  };
  if (box) {
    // It stays in sight: above the contents, which scroll along, and on narrow screens in the bar with the menu.
    const narrow = matchMedia('(max-width: 60rem)');
    const place = () => (narrow.matches ? document.querySelector('.menu') : document.querySelector('.page > .toc'))?.prepend(label);
    place();
    narrow.addEventListener('change', place);
    try { box.checked = localStorage.getItem('changes') !== 'hide'; } catch {}
    show(box.checked);
    box.addEventListener('change', () => {
      show(box.checked);
      try { localStorage.setItem('changes', box.checked ? 'show' : 'hide'); } catch {}
    });
  }
  document.querySelectorAll('.compare').forEach(async (compare) => {
    const [before, after] = compare.querySelectorAll('img');
    try { await Promise.all([before.decode(), after.decode()]); } catch { return; }
    if (before.naturalWidth !== after.naturalWidth || before.naturalHeight !== after.naturalHeight) return;
    const range = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 100, value: 50 });
    range.setAttribute('aria-label', 'Slide between before and the next version');
    const slide = () => {
      compare.style.setProperty('--at', range.value + '%');
      range.setAttribute('aria-valuetext', range.value + '% before, ' + (100 - range.value) + '% next version');
    };
    range.addEventListener('input', slide);
    // A mouse needs no dragging: the line follows it. A finger drags, or taps, and the keyboard has the arrow keys.
    range.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const { left, width } = compare.getBoundingClientRect();
      range.value = Math.round((e.clientX - left) / width * 100);
      slide();
    });
    slide();
    compare.classList.add('slides');
    compare.append(range);
  });
})();
</script>`;
const changesScript = (info) => (info.version.kind === 'next' ? CHANGES : '');

/** Folded parts right after each other that share a name (so one is open at a time) become tabs (.choices). */
function tabbed(html) {
  const part = /<details name="([^"]+)"(?:(?!<\/details>)[\s\S])*<\/details>/.source;
  return html.replace(new RegExp(`${part}(?:\\s*<details name="\\1"(?:(?!</details>)[\\s\\S])*</details>)+`, 'g'), (tabs) =>
    `<div class="choices" style="--choices: ${tabs.split('<details ').length - 1}">${tabs}</div>`);
}

/** A markdown file under a project's docs/, with the project's other pages beside it. */
/**
 * The "Inspiration" note of a README or a page (a GitHub alert) moves into the head,
 * without GitHub's "Note" title.
 */
function takeInspiration(body) {
  for (const [all, text] of body.matchAll(/<div class="markdown-alert[^"]*"[^>]*>\s*<p class="markdown-alert-title"[^>]*>[\s\S]*?<\/p>([\s\S]*?)<\/div>/g)) {
    if (!text.includes('<strong>Inspiration:</strong>')) continue;
    const said = text.replace(/<strong>Inspiration:<\/strong>\s*/, '').trim();
    return { body: body.replace(all, ''), block: `<aside class="inspiration" aria-label="Inspiration"><h2>Inspiration</h2>${said}</aside>` };
  }
  return { body, block: '' };
}

export function docPage(site, section, info, doc) {
  const inspired = takeInspiration(doc.html);
  const up = '../'.repeat(doc.url.split('/').length - 1);
  const base = `${up}${baseOf(info)}`;
  return `${head({ title: `${doc.title} · ${info.name} · ${site.title}`, description: `${doc.title}, a page about ${info.name}.`, canonical: canonical(site, info, doc.file), base, icon: info.icon, css: [MARKDOWN_CSS] })}
<body>
${topBar(site, site.sections, section, base)}
<div class="book">
  <article class="leaf page">
    <header class="entry-head" id="top">
      ${icon(base, info, ' big', true)}
      <div>
        <h1><span class="name"${vt('name', info)}>${wrapName(info.name)}</span></h1>
        <p class="desc">${escapeHtml(doc.title)}</p>
        <nav class="buttons" aria-label="Links">
          <a class="btn" href="${up}">README</a>
          <a class="btn" href="${info.url}/blob/${encodeURI(info.ref)}/${encodeURI(doc.file)}">${BUTTON_ICONS.GitHub}${escapeHtml(doc.file)}</a>
        </nav>
      </div>
      ${inspired.block}
      ${versionBar(info, up, doc.file, doc.change)}
    </header>
    ${docMenu(up, info, doc)}
    <div class="readme">
${tabbed(inspired.body)}
    </div>
  </article>
</div>
<footer class="foot">From <a href="${info.url}">${escapeHtml(site.owner)}/${escapeHtml(info.name)}</a>, built ${built}.${NOTICE}</footer>
${SPY}
${LIGHTBOX}
${PICTURES}
${SOUNDS}
${changesScript(info)}
${films(doc.html, base)}
</body>
</html>
`;
}

export function repoPage(site, section, group, info, readme) {
  const base = baseOf(info);
  // The page header already carries the name; drop the README's own first h1.
  let body = dropFirstH1(readme);
  body = tabbed(body);
  // A README's opening paragraph of badges (CI, release, coverage, clients) moves into
  // the page head, so every project shows them in the same place.
  let badges = '';
  const first = /<p[^>]*>([\s\S]*?)<\/p>/.exec(body);
  if (first && /<img/.test(first[1]) && !first[1].replace(/<\/?a[^>]*>|<img[^>]*>|<br\s*\/?>|\s/g, '')) {
    badges = first[1].replace(/<br\s*\/?>/g, ' ');
    body = body.replace(first[0], '');
  }
  const inspired = takeInspiration(body);
  body = inspired.body;
  // The developer details (badges, dependencies, libraries) follow the README's intro
  // and its first picture, so that is what a visitor sees first. They go between two
  // top-level blocks of the README: after the first paragraph with an image if it
  // comes before the first h2, else just before that h2.
  const details = [
    badges || info.requires?.length || info.optional?.length || info.libraries.length ||
      info.modules.length || info.docs.length || info.recommended?.length || info.usedBy?.length
      ? `<section class="project-info" aria-label="Project details">
        ${badges ? `<p class="badges">${badges}</p>` : ''}
        ${docLine('Modules', info.modules)}
        ${docLine('Pages', info.docs)}
        ${addonLine(base, 'Goes well with', info.recommended)}
        ${addonLine(base, 'Requires', info.requires)}
        ${addonLine(base, 'Optional', info.optional)}
        ${libraryLine(base, 'Libraries', info.libraries)}
        ${addonLine(base, 'Used by', info.usedBy)}
      </section>` : '',
  ].join('\n');
  if (details.trim()) {
    const h2 = body.search(/<div class="markdown-heading"[^>]*><h2/);
    const picture = /<p[^>]*>(?:(?!<\/p>)[\s\S])*?<img[\s\S]*?<\/p>/.exec(body);
    const at = picture && (h2 < 0 || picture.index < h2) ? picture.index + picture[0].length : h2;
    const open = /<article class="markdown-body[^"]*"[^>]*>/.exec(body);
    if (at > (open ? open.index + open[0].length : 0) && open) {
      // Close the README's article around the details, so its link and paragraph styles stay out.
      body = `${body.slice(0, at)}\n</article>\n<div class="project-details">${details}</div>\n${open[0]}\n${body.slice(at)}`;
    } else {
      body = `<div class="project-details">${details}</div>\n${body}`;
    }
  }
  const toc = contents(info.headings);
  const sections = site.sections;
  return `${head({ title: `${info.name} · ${site.title}`, description: info.description, canonical: canonical(site, info), base, icon: info.icon, css: [MARKDOWN_CSS] })}
<body>
${topBar(site, sections, section, base)}
<div class="book">
  <article class="leaf page${toc ? '' : ' no-toc'}">
    <header class="entry-head" id="top">
      ${icon(base, info, ' big', true)}
      <div>
        <h1><span class="name"${vt('name', info)}>${wrapName(info.name)}</span>${tags(info, section)}</h1>
        <p class="desc">${escapeHtml(info.description)}</p>
        <p class="rank">${rank(base, info, true)}</p>
        <nav class="buttons" aria-label="Links">
          ${info.links.map((l) => `<a class="btn" href="${l.url}">${BUTTON_ICONS[l.label] ?? ''}${escapeHtml(l.label)}</a>`).join('\n          ')}
        </nav>
      </div>
      ${inspired.block}
      ${versionBar(info, '')}
    </header>
    ${toc}
    <div class="readme">
${body}
    </div>
  </article>
</div>
<footer class="foot">From the README of <a href="${info.url}">${escapeHtml(site.owner)}/${escapeHtml(info.name)}</a>, built ${built}.${NOTICE}</footer>
${SPY}
${LIGHTBOX}
${PICTURES}
${SOUNDS}
${changesScript(info)}
${films(body, base)}
</body>
</html>
`;
}

// The Spellbook / Table switch on an index page (remembered per browser) and the
// table's sorting. Without script the page stays a plain spellbook.
const VIEWS = `<script>
(() => {
  const views = document.querySelector('.views');
  const book = document.querySelector('.view-book');
  const table = document.querySelector('.view-table');
  const show = (view) => {
    book.hidden = view !== 'book';
    table.hidden = view !== 'table';
    document.querySelector('.book').dataset.view = view;
    views.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === view));
  };
  views.hidden = false;
  views.addEventListener('click', (e) => {
    const view = e.target.closest('button')?.dataset.view;
    if (!view) return;
    try { localStorage.setItem('view', view); } catch {}
    document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches
      ? document.startViewTransition(() => show(view)) : show(view);
  });
  let saved = 'book';
  try { saved = localStorage.getItem('view') || 'book'; } catch {}
  show(saved);

  const body = table.querySelector('tbody');
  table.querySelectorAll('th button').forEach((btn, col) => btn.addEventListener('click', () => {
    const th = btn.parentElement;
    const dir = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
    table.querySelectorAll('th').forEach((h) => h.setAttribute('aria-sort', 'none'));
    th.setAttribute('aria-sort', dir);
    const num = btn.dataset.type === 'number';
    const key = (tr) => tr.children[col].dataset.key;
    const rows = [...body.rows].sort((a, b) => {
      const d = num ? key(a) - key(b) : key(a).localeCompare(key(b), undefined, { numeric: true });
      return dir === 'ascending' ? d : -d;
    });
    body.append(...rows);
  }));

  // Filters: every word of the search must appear; a choice must be one of the row's values.
  const fields = [...table.querySelectorAll('[data-filter]')];
  const count = table.querySelector('.ledger-count');
  const empty = table.querySelector('.ledger-empty');
  const filter = () => {
    const words = fields[0].value.toLowerCase().split(/\\s+/).filter(Boolean);
    let shown = 0;
    for (const tr of body.rows) {
      const ok = words.every((w) => tr.dataset.text.includes(w)) &&
        fields.slice(1).every((f) => !f.value || tr.dataset[f.dataset.filter].split('|').includes(f.value));
      tr.hidden = !ok;
      shown += ok;
    }
    count.textContent = shown === body.rows.length ? '' : shown + ' of ' + body.rows.length;
    empty.hidden = shown > 0;
  };
  fields.forEach((f) => f.addEventListener('input', filter));
})();
</script>`;

// Lights the tab or contents entry of the part being read. On a narrow screen the
// contents are a closed sticky bar: it names that part, and closes again after a jump.
const SPY = `<script>
(() => {
  const narrow = matchMedia('(max-width: 60rem)');
  const details = document.querySelector('.menu details');
  const now = document.querySelector('.menu-now');
  const list = document.querySelector('.toc, .tabs');
  // On narrow screens the books, the look and the list of this page are in one menu on top;
  // on wide ones each is in its own place, which a comment keeps.
  const parts = ['.books', '.skin-choice', '.toc, .tabs'].map((q) => document.querySelector(q)).filter(Boolean)
    .map((part) => { const place = document.createComment(''); part.before(place); return { part, place }; });
  const arrange = () => {
    details.open = false;
    for (const { part, place } of parts) narrow.matches ? details.append(part) : place.after(part);
  };
  arrange();
  narrow.addEventListener('change', arrange);
  details.addEventListener('click', (e) => { if (e.target.closest('a')) details.open = false; });
  document.addEventListener('click', (e) => { if (!details.contains(e.target)) details.open = false; });
  details.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !details.open) return;
    details.open = false;
    details.querySelector('summary').focus();
  });
  const links = [...document.querySelectorAll('.tabs a, .toc a[href^="#"]')];
  const byId = new Map(links.map((a) => [decodeURIComponent(a.hash.slice(1)), a]));
  const targets = [...byId.keys()].map((id) => document.getElementById(id)).filter(Boolean);
  if (!targets.length) return;
  const light = (id) => {
    links.forEach((a) => a.toggleAttribute('aria-current', a === byId.get(id)));
    now.textContent = id === 'top' ? list.dataset.top ?? '' : byId.get(id)?.textContent ?? '';
  };
  const io = new IntersectionObserver((seen) => {
    const top = seen.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
    if (top) light(top.target.id);
    // On narrow screens what is under the bar does not count as read.
  }, { rootMargin: (narrow.matches ? '-72px' : '0px') + ' 0px -70% 0px' });
  targets.forEach((t) => io.observe(t));
  light(targets[0].id);
})();
</script>`;

// A README image opens larger in a dialog. GitHub wraps each one in a link to
// itself; a plain click opens the dialog, ctrl/middle click still opens the file.
// Esc, a click anywhere or the close button shut it.
const LIGHTBOX = `<dialog class="lightbox" aria-label="Image">
  <figure><figcaption></figcaption></figure>
  <button type="button" class="lightbox-close" aria-label="Close">Close</button>
</dialog>
<script>
(() => {
  const box = document.querySelector('.lightbox');
  const caption = box.querySelector('figcaption');
  const big = caption.before(document.createElement('img')) ?? caption.previousElementSibling;
  const zoomable = (img) => {
    const a = img.closest('a');
    return !a || [img.getAttribute('src'), img.previousElementSibling?.getAttribute('srcset')].includes(a.getAttribute('href'));
  };
  document.querySelectorAll('.readme img').forEach((img) => zoomable(img) && img.classList.add('zoomable'));
  document.querySelector('.readme')?.addEventListener('click', (e) => {
    const img = e.target.closest('img.zoomable');
    if (!img || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    big.src = img.currentSrc || img.src;
    big.alt = img.alt;
    caption.textContent = img.alt;
    box.showModal();
  });
  box.addEventListener('click', () => box.close());
  // A table that scrolls sideways can be reached with the keyboard, to scroll it with the arrow keys.
  const reach = () => document.querySelectorAll('.readme table').forEach((table) => {
    if (table.scrollWidth > table.clientWidth) table.tabIndex = 0; else table.removeAttribute('tabindex');
  });
  reach();
  addEventListener('resize', reach);
})();
</script>`;

// Lines of links to pictures right under a picture ("Look: Calm · Bands") become dropdowns, as in the game's own
// settings, that change that picture. Links that differ by what follows the # choose that, the others the file; of
// two such lines the parts are joined, as in #fadeIn-alive, and the first link is what shows at first. What is chosen under one picture is chosen under the others too, so it stays when another tab opens.
const PICTURES = `<script>
(() => {
  const ROW = 'p:has(> a.picture + a.picture)';
  const choices = [];
  // A picture that moves stands in a <picture>, with its still for who wants less motion.
  const moving = (img) => img.closest('picture')?.querySelector('source');
  const addressOf = (img) => new URL(moving(img)?.getAttribute('srcset') ?? img.src, location.href).href;
  const show = (img, url) => {
    const source = moving(img);
    if (source) source.srcset = url;
    img.src = source ? url.replace(/\\.svg(?=#|$)/, '.still.svg') : url;
  };
  document.querySelectorAll('.readme ' + ROW).forEach((row) => {
    if (row.previousElementSibling?.matches('.picture-choices, ' + ROW)) return;
    const img = row.previousElementSibling?.querySelector('img');
    if (!img) return;
    // A picture in both versions: a part is shown of both, another file only as it is in the next version.
    const both = img.closest('.compare');
    const shown = both?.querySelector('.compare-after img') ?? img;
    const around = img.closest('a');
    const controls = document.createElement('div');
    controls.className = 'picture-choices';
    row.before(controls);
    let file = addressOf(shown).split('#')[0];
    const parts = [];
    for (let line = row; line?.matches(ROW);) {
      const links = [...line.querySelectorAll('a.picture')];
      const isPart = links.every((a) => a.pathname === links[0].pathname);
      const name = line.firstChild.textContent.trim().replace(/:$/, '');
      const label = document.createElement('label'), select = document.createElement('select');
      select.append(...links.map((a) => new Option(a.textContent, isPart ? a.hash.slice(1) : a.href)));
      if (isPart) parts.push(select); else select.value = file;
      select.addEventListener('change', () => choices.forEach((choice) => {
        if (choice.name === name) choice.show(select.selectedOptions[0].text);
      }));
      choices.push({
        name,
        show(text) {
          const option = [...select.options].find((other) => other.text === text);
          if (!option) return;
          option.selected = true;
          if (!isPart) file = option.value;
          const part = parts.length ? '#' + parts.map((one) => one.value).join('-') : '';
          show(shown, file + part);
          if (both && isPart) show(img, addressOf(img).split('#')[0] + part);
          if (both && !isPart) both.classList.add('single');
          if (around) around.href = file + part;
        },
      });
      label.append(name, select);
      controls.append(label);
      const next = line.nextElementSibling;
      line.remove();
      line = next;
    }
  });
})();
</script>`;

// A link to a sound plays it on the page; a second click stops it. In a table row with a picture the link shows the
// sound's own wave, cut out of that picture, which lights up from left to right as it plays. A browser that cannot
// read the file keeps the plain key. Ctrl/middle click still opens the file.
const SOUNDS = `<script>
(() => {
  const links = document.querySelectorAll('a.sound');
  if (!links.length) return;
  const audio = new Audio();
  const waves = new Map();
  let playing;

  const paint = (a, done) => {
    const wave = waves.get(a);
    if (!wave) return;
    const { canvas, peaks, art } = wave, c = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height, step = w / peaks.length;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, w, h);
    peaks.forEach((peak, i) => {
      const tall = Math.max(h * .06, peak * h);
      c.globalAlpha = done === undefined ? .9 : i / peaks.length < done ? 1 : .35;
      c.fillRect(i * step, (h - tall) / 2, step * .72, tall);
    });
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-in';
    const tall = w * art.naturalHeight / art.naturalWidth;
    c.drawImage(art, 0, (h - tall) / 2, w, tall);
  };
  const follow = () => {
    if (!playing || audio.paused) return;
    paint(playing, audio.duration ? audio.currentTime / audio.duration : 0);
    requestAnimationFrame(follow);
  };
  const mark = (on) => {
    if (!playing) return;
    playing.setAttribute('aria-pressed', on);
    playing.closest('tr')?.classList.toggle('sounding', on);
    paint(playing, on ? 0 : undefined);
  };
  const draw = async (a) => {
    const row = a.closest('tr'), art = row?.querySelector('.compare-after img') ?? row?.querySelector('img');
    if (!art) return;
    try {
      const file = await (await fetch(a.href)).arrayBuffer();
      const sound = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(file);
      await art.decode();
      const count = 48, data = sound.getChannelData(0), size = Math.floor(data.length / count);
      const peaks = Array.from({ length: count }, (_, i) => {
        let sum = 0;
        for (let k = i * size; k < (i + 1) * size; k++) sum += data[k] * data[k];
        return Math.sqrt(sum / size);
      });
      const top = Math.max(...peaks);
      const canvas = document.createElement('canvas');
      canvas.width = 384; canvas.height = 88;
      a.classList.add('wave');
      a.append(canvas);
      waves.set(a, { canvas, peaks: peaks.map((p) => Math.sqrt(p / top)), art });
      paint(a);
    } catch {}
  };
  const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { seen.unobserve(e.target); draw(e.target); }
  }), { rootMargin: '300px' });

  // On a phone each row becomes a block, so a cell needs the name of its column.
  new Set([...links].map((a) => a.closest('table'))).forEach((table) => {
    const names = [...table?.querySelectorAll('th') ?? []].map((th) => th.textContent);
    table?.classList.add('sounds');
    table?.querySelectorAll('tbody tr').forEach((tr) => [...tr.cells].forEach((td, i) => { td.dataset.column = names[i]; }));
  });

  links.forEach((a) => {
    a.setAttribute('role', 'button');
    a.setAttribute('aria-pressed', false);
    a.setAttribute('aria-label', 'Play ' + (a.title || a.textContent));
    seen.observe(a);
    a.addEventListener('keydown', (e) => { if (e.key === ' ') { e.preventDefault(); a.click(); } });
    a.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      const again = playing === a && !audio.paused;
      audio.pause();
      mark(false);
      if (again) return;
      playing = a;
      audio.src = a.href;
      mark(true);
      audio.play().then(follow).catch(() => { if (playing === a && audio.error) { mark(false); location.href = a.href; } });
    });
  });
  audio.addEventListener('ended', () => mark(false));
})();
</script>`;
