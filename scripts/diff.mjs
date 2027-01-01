// What changed between two rendered pages: the new one with <ins> around what came and <del> around what went.
//
// It compares the HTML as a tree, so a mark never breaks a table or a list: whole blocks first, then the words of two
// blocks that are alike. A link, a piece of code or a picture counts as one word. A picture that changed gets both
// versions, for the slider of templates.mjs.

const VOID = new Set(['area', 'br', 'col', 'hr', 'img', 'input', 'source', 'wbr']);
const BLOCKS = new Set(['article', 'blockquote', 'dd', 'details', 'div', 'dl', 'dt', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'ol',
  'markdown-accessiblity-table', 'p', 'pre', 'section', 'summary', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'ul']);
const ALIKE = 0.35; // the share of words two blocks have in common to be the same one, changed
const SHORT = 2; // fewer words than this, left alone between two changes, go along with them

/** An element, or a word with the space after it (`tag` is null). */
const word = (text) => ({ tag: null, html: text, key: text.trim() });
const element = (tag, open, children, close) => {
  const html = open + children.map((c) => c.html).join('') + close;
  // A link that only goes somewhere else reads the same, so it is no change.
  const key = tag === 'a' && !html.includes('<img') ? `<a>${children.map((c) => c.html).join('')}` : html;
  return { tag, open, children, close, html, key: key.replace(/\s+/g, ' ').trim() };
};

/** The nodes of a piece of HTML as GitHub writes it: every element closed. */
export function parse(html) {
  const stack = [{ children: [] }];
  const top = () => stack[stack.length - 1];
  for (const [token, close, open] of html.matchAll(/<!--[\s\S]*?-->|<\/([\w-]+)\s*>|<([\w-]+)(?:"[^"]*"|'[^']*'|[^>"'])*>|[^<]+|</g)) {
    if (open) {
      const tag = open.toLowerCase();
      if (VOID.has(tag) || token.endsWith('/>')) top().children.push(element(tag, token, [], ''));
      else stack.push({ tag, open: token, children: [] });
    } else if (close) {
      if (top().tag !== close.toLowerCase()) throw new Error(`</${close}> closes <${top().tag ?? 'nothing'}>`);
      const done = stack.pop();
      top().children.push(element(done.tag, done.open, done.children, token));
    } else if (!token.startsWith('<!--')) {
      top().children.push(...(token.match(/\S+\s*|\s+/g) ?? []).map(word));
    }
  }
  if (stack.length > 1) throw new Error(`<${top().tag}> is not closed`);
  return stack[0].children;
}

const isBlock = (node) => BLOCKS.has(node.tag);
const isSpace = (node) => !node.tag && !node.key;

/** The picture of a node that is nothing else: an <img>, alone or in a link to itself. */
function pictureOf(node) {
  if (node.tag === 'img') return node;
  const inside = node.tag === 'a' ? node.children.filter((c) => !isSpace(c)) : [];
  return inside.length === 1 && inside[0].tag === 'img' ? inside[0] : null;
}
const attribute = (node, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(node.open)?.[1] ?? '';

/** Badges and the choices under a picture: lines that scripts and templates read, so they stay as they are. */
const isMachine = (node) => node.tag === 'p' && (/\sclass="picture"/.test(node.html) ||
  (/<img/.test(node.html) && /shields\.io|\/badge\.svg|\/badges?\//.test(node.html)));

/** What is gone has no ids, no name and no anchors: those are the new page's. */
const quiet = (html) => html.replace(/<a [^>]*class="anchor"[^>]*>[\s\S]*?<\/a>/g, '').replace(/(<[^>]*?)\s(?:id|name)="[^"]*"/g, '$1');

/** The link to itself GitHub puts after a heading. */
const isAnchor = (node) => node.tag === 'a' && /class="anchor"/.test(node.open);

/** A node that came or went, whole. `mark` is ins or del. */
function marked(node, mark) {
  if (isMachine(node) || isAnchor(node)) return mark === 'del' ? '' : node.html;
  return `${mark === 'del' ? quiet(node.open).replace(/>$/, ' data-gone>') : node.open}${run(node.children, mark)}${node.close}`;
}

function wrap(html, mark) {
  const [, before, inside, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(mark === 'del' ? quiet(html) : html);
  return inside ? `${before}<${mark}>${inside}</${mark}>${after}` : before;
}

/** Nodes that came or went, next to each other: one mark around the words, blocks each their own. */
function run(nodes, mark) {
  let html = '', words = '';
  const flush = () => { html += wrap(words, mark); words = ''; };
  for (const node of nodes) {
    if (isBlock(node) || isAnchor(node)) { flush(); html += marked(node, mark); } else words += node.html;
  }
  flush();
  return html;
}

/** The pairs [i, j] of what both lists have, in order: the longest common subsequence. */
function common(a, b) {
  let start = 0, endA = a.length, endB = b.length;
  while (start < endA && start < endB && a[start].key === b[start].key) start++;
  while (endA > start && endB > start && a[endA - 1].key === b[endB - 1].key) { endA--; endB--; }
  const n = endA - start, m = endB - start;
  const size = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      size[i][j] = a[start + i].key === b[start + j].key ? size[i + 1][j + 1] + 1 : Math.max(size[i + 1][j], size[i][j + 1]);
    }
  }
  const pairs = Array.from({ length: start }, (_, i) => [i, i]);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (a[start + i].key === b[start + j].key) pairs.push([start + i++, start + j++]);
    else if (size[i + 1][j] >= size[i][j + 1]) i++;
    else j++;
  }
  for (let i = endA, j = endB; i < a.length; i++, j++) pairs.push([i, j]);
  return pairs;
}

const textOf = (html) => html.replace(/<[^>]+>/g, ' ').match(/[^\s]+/g) ?? [];

/** How much two blocks are alike, 0 to 1: the words they share. */
function likeness(a, b) {
  const wordsA = textOf(a.html), wordsB = textOf(b.html);
  if (!wordsA.length && !wordsB.length) return 1;
  const count = new Map();
  for (const w of wordsA) count.set(w, (count.get(w) ?? 0) + 1);
  let shared = 0;
  for (const w of wordsB) if (count.get(w)) { shared++; count.set(w, count.get(w) - 1); }
  return (2 * shared) / (wordsA.length + wordsB.length);
}

/** What stands between two things both lists have. */
function gap(was, now, compare) {
  let html = '', from = 0, words = [];
  const flush = () => { html += run(words, 'ins'); words = []; };
  for (const node of now) {
    const picture = pictureOf(node);
    const at = was.findIndex((old, i) => i >= from && (picture
      ? pictureOf(old) && (attribute(pictureOf(old), 'alt') === attribute(picture, 'alt') || fileOf(pictureOf(old)) === fileOf(picture))
      : isBlock(node) && old.tag === node.tag && likeness(old, node) >= ALIKE));
    if (at < 0) { words.push(node); continue; }
    flush();
    html += run(was.slice(from, at), 'del');
    from = at + 1;
    const before = picture && pictureOf(was[at]);
    html += before ? (attribute(before, 'src') === attribute(picture, 'src') ? node.html : compare(before, picture)) : isMachine(node) ? node.html
      : `${node.open}${children(was[at].children, node.children, compare)}${node.close}`;
  }
  const gone = run(was.slice(from), 'del');
  // What went comes before what came in its place.
  html += gone;
  flush();
  return html;
}
const fileOf = (picture) => attribute(picture, 'src').split(/[#?]/)[0].split('/').pop();

const CELLS = new Set(['td', 'th']);

/** The cells of a row in both versions, each with the one that stood in its place. */
function cells(was, now, compare) {
  const old = was.filter((c) => CELLS.has(c.tag));
  let at = 0;
  return now.map((c) => {
    if (!CELLS.has(c.tag)) return c.html;
    return `${c.open}${children(old[at++].children, c.children, compare)}${c.close}`;
  }).join('');
}

function children(was, now, compare) {
  const count = now.filter((c) => CELLS.has(c.tag)).length;
  if (count && count === was.filter((c) => CELLS.has(c.tag)).length) return cells(was, now, compare);
  let pairs = common(was, now);
  // A word or so that stayed between two changes makes the line hard to read: it goes along.
  pairs = pairs.filter(([i, j], at) => {
    if (was[i].tag) return true;
    let first = at, last = at;
    const next = (x, step) => pairs[x + step] && pairs[x + step][0] === pairs[x][0] + step && pairs[x + step][1] === pairs[x][1] + step;
    while (next(first, -1)) first--;
    while (next(last, 1)) last++;
    const edge = pairs[first][0] === 0 || pairs[last][0] === was.length - 1 || pairs[first][1] === 0 || pairs[last][1] === now.length - 1;
    return edge || last - first + 1 >= SHORT;
  });
  let html = '', i = 0, j = 0;
  for (const [nextI, nextJ] of [...pairs, [was.length, now.length]]) {
    html += gap(was.slice(i, nextI), now.slice(j, nextJ), compare);
    if (nextJ < now.length) html += now[nextJ].html;
    i = nextI + 1;
    j = nextJ + 1;
  }
  return html;
}

/**
 * The new page with its changes marked; the same text when nothing did.
 * `compare(before, after)` gives the HTML for a picture that changed, from { src, alt } of both.
 */
export function diff(was, now, compare) {
  const about = (img) => ({ src: attribute(img, 'src'), alt: attribute(img, 'alt') });
  return children(parse(was), parse(now), (a, b) => compare(about(a), about(b)));
}
