// HTML for the index pages and the project pages. The look is a spellbook: leather
// ground, parchment leaves, square game icons with a gold rim, and tabs on the
// book's edge for the groups. All paths are relative, so the site works at any
// base URL and from a local server.

const MARKDOWN_CSS = 'https://cdn.jsdelivr.net/npm/github-markdown-css@5/github-markdown-light.min.css';
const FONTS = 'https://fonts.googleapis.com/css2?family=Marcellus+SC&display=swap';
const FALLBACK_ICON = 'icons/inv_misc_questionmark.jpg';

export const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** A repo name that may wrap between its words on a narrow screen (Reagent|Recipe|Vendor). */
const wrapName = (name) => escapeHtml(name).replace(/([a-z])(?=[A-Z])|(_)/g, '$1$2<wbr>');

const built = new Date().toISOString().slice(0, 10);

/** Relative URL of a section's index page, seen from `base` (the path back to the site root). */
const sectionUrl = (base, section) => `${base}${section.path ? `${section.path}/` : ''}`;

function head({ title, description, base, css = [] }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="icon" href="${base}${FALLBACK_ICON}">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
${css.map((href) => `<link rel="stylesheet" href="${href}">`).join('\n')}
<link rel="stylesheet" href="${base}assets/site.css">
</head>`;
}

/** The two books (Addons, Libraries) as switches in the top bar. */
function topBar(site, sections, current, base) {
  const books = sections
    .map((s) => `<a href="${sectionUrl(base, s)}"${s === current ? ' aria-current="page"' : ''}>${escapeHtml(s.title)}</a>`)
    .join('');
  return `<header class="topbar">
  <a class="brand" href="${base}">${escapeHtml(site.title)}</a>
  <nav class="books" aria-label="Books">${books}</nav>
</header>`;
}

const icon = (base, info, size = '') =>
  `<span class="icon${size}"><img src="${base}${info.icon ?? FALLBACK_ICON}" alt="" width="56" height="56" loading="lazy"></span>`;

/** Clients, release and date, the line under a name where the spellbook shows a spell's rank. */
function rank(info, withDate = false) {
  const parts = [info.clients.join(' · '), info.release, withDate && info.updated && `updated ${info.updated}`];
  return parts.filter(Boolean).map(escapeHtml).join(' <span aria-hidden="true">/</span> ');
}

/** ElvUI / EllesmereUI labels, leaving out the one the whole book is about. */
const tags = (info, section) =>
  info.integrations
    .filter((t) => t !== section.integration)
    .map((t) => `<span class="tag" title="Works with ${escapeHtml(t)}">${escapeHtml(t)}</span>`)
    .join('');

/** The embedded libraries, each a link: our own to its page here, others to their repo. */
function libraryLine(base, info) {
  if (!info.libraries.length) return '';
  const chips = info.libraries.map((l) => {
    const href = l.page ? `${base}${encodeURI(l.page)}/` : l.url;
    const cls = l.page ? 'lib own' : 'lib';
    return href ? `<a class="${cls}" href="${href}">${escapeHtml(l.label)}</a>` : `<span class="${cls}">${escapeHtml(l.label)}</span>`;
  });
  return `<p class="libs"><span class="libs-label">Libraries</span> ${chips.join(' ')}</p>`;
}

function entry(base, section, info) {
  return `<article class="spell">
  ${icon(base, info)}
  <div>
    <h3><a href="${base}${encodeURI(info.name)}/">${wrapName(info.name)}</a>${tags(info, section)}</h3>
    <p>${escapeHtml(info.description)}</p>
    ${info.clients.length || info.release ? `<p class="rank">${rank(info)}</p>` : ''}
  </div>
</article>`;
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
${g.items.map((info) => entry(base, section, info)).join('\n')}
  </div>
</section>`)
    .join('\n');
  return `${head({ title: section.path ? `${section.title} · ${site.title}` : site.title, description: section.intro, base })}
<body>
${topBar(site, sections, section, base)}
<div class="book${solo ? ' solo' : ''}">
  <div class="leaf spread">
    <header class="leaf-head">
      <h1>${escapeHtml(section.title)}</h1>
      <p>${escapeHtml(section.path ? section.intro : site.intro)}</p>
    </header>
${chapters}
  </div>
  ${solo ? '' : `<nav class="tabs" aria-label="Chapters">
${tabs}
  </nav>`}
</div>
<footer class="foot">Built ${built} from the READMEs on <a href="https://github.com/${site.owner}">github.com/${escapeHtml(site.owner)}</a>.</footer>
${SPY}
</body>
</html>
`;
}

export function repoPage(site, section, group, info, readme) {
  const base = '../';
  // The page header already carries the name; drop the README's own first h1.
  const body = readme.replace(/<div class="markdown-heading"[^>]*><h1[\s\S]*?<\/div>/, '');
  const toc = info.headings.length
    ? `<aside class="toc">
  <details open>
    <summary>Contents</summary>
    <ol>
${info.headings.map((h) => `      <li class="l${h.level}"><a href="#${escapeHtml(h.id)}">${escapeHtml(h.text)}</a></li>`).join('\n')}
    </ol>
  </details>
</aside>`
    : '';
  const sections = site.sections;
  return `${head({ title: `${info.name} · ${site.title}`, description: info.description, base, css: [MARKDOWN_CSS] })}
<body>
${topBar(site, sections, section, base)}
<div class="book">
  <article class="leaf page${toc ? '' : ' no-toc'}">
    <header class="entry-head">
      ${icon(base, info, ' big')}
      <div>
        <h1>${wrapName(info.name)}${tags(info, section)}</h1>
        <p class="desc">${escapeHtml(info.description)}</p>
        <p class="rank">${rank(info, true)}</p>
        ${libraryLine(base, info)}
        <nav class="buttons" aria-label="Links">
          ${info.links.map((l) => `<a class="btn" href="${l.url}">${escapeHtml(l.label)}</a>`).join('\n          ')}
        </nav>
      </div>
    </header>
    ${toc}
    <div class="readme">
${body}
    </div>
  </article>
</div>
<footer class="foot">From the README of <a href="${info.url}">${escapeHtml(site.owner)}/${escapeHtml(info.name)}</a>, built ${built}.</footer>
${SPY}
</body>
</html>
`;
}

// Lights the tab or contents entry of the part being read.
const SPY = `<script>
(() => {
  if (matchMedia('(max-width: 60rem)').matches) document.querySelector('.toc details')?.removeAttribute('open');
  const links = [...document.querySelectorAll('.tabs a, .toc a')];
  const byId = new Map(links.map((a) => [decodeURIComponent(a.hash.slice(1)), a]));
  const targets = [...byId.keys()].map((id) => document.getElementById(id)).filter(Boolean);
  if (!targets.length) return;
  const light = (id) => links.forEach((a) => a.toggleAttribute('aria-current', a === byId.get(id)));
  const io = new IntersectionObserver((seen) => {
    const top = seen.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
    if (top) light(top.target.id);
  }, { rootMargin: '0px 0px -70% 0px' });
  targets.forEach((t) => io.observe(t));
  light(targets[0].id);
})();
</script>`;
