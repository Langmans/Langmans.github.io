// A still of a moving picture, for who has asked for less motion.

import { parse } from './diff.mjs';

const MOVES = /<(?:animate|animateTransform)\b/;
const AT = 0.4; // how far into the longest loop a still preferably is: things are under way by then

const read = (node, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(node.open)?.[1];
const seconds = (time) => parseFloat(time) * (/ms$/.test(time) ? 0.001 : 1);

/** What an <animate> or <animateTransform> gives at a time. Between two values it goes straight, whatever its curve. */
function valueAt(node, time) {
  const values = (read(node, 'values') ?? `${read(node, 'from')};${read(node, 'to')}`).split(';').map((v) => v.trim());
  const count = values.length;
  const discrete = read(node, 'calcMode') === 'discrete';
  const times = read(node, 'keyTimes')?.split(';').map(Number) ?? values.map((_, i) => i / (discrete ? count : Math.max(1, count - 1)));
  const length = seconds(read(node, 'dur'));
  const now = (time % length) / length;
  const i = Math.max(0, times.findLastIndex((t) => t <= now));
  if (discrete || i === count - 1) return values[i];
  const part = (now - times[i]) / (times[i + 1] - times[i]);
  const next = values[i + 1].match(/-?[\d.]+(?:e-?\d+)?/g) ?? [];
  let k = 0;
  return values[i].replace(/-?[\d.]+(?:e-?\d+)?/g, (from) => String(+(Number(from) + (Number(next[k++]) - from) * part).toFixed(4)));
}

function freeze(node, time) {
  if (!node.tag) return node.html;
  let { open } = node;
  const rest = node.children.filter((child) => {
    if (child.tag !== 'animate' && child.tag !== 'animatetransform') return true;
    const name = read(child, 'attributeName');
    const value = child.tag === 'animate' ? valueAt(child, time) : `${read(child, 'type')}(${valueAt(child, time)})`;
    open = open.replace(new RegExp(`\\s${name}="[^"]*"`), '').replace(/>$/, ` ${name}="${value}">`);
    return false;
  });
  return `${open}${rest.map((child) => freeze(child, time)).join('')}${node.close}`;
}

const longestOf = (svg, times) => Math.max(...[...svg.matchAll(times)].map(([, time]) => seconds(time)));

/** The moment, AT or one of 37 in the longest loop (a number that does not fall in step with shorter loops in it), at which the most is to be seen; of equal ones the nearest to AT. */
function bestMoment(svg) {
  const longest = longestOf(svg, /<animate[^>]*\sdur="([^"]+)"/g);
  const shown = [...svg.matchAll(/<animate\s[^>]*attributeName="opacity"[^>]*>/g)].map(([open]) => ({ open }));
  const moments = [AT, ...Array.from({ length: 37 }, (_, i) => i / 37)].sort((a, b) => Math.abs(a - AT) - Math.abs(b - AT))
    .map((part) => ({ time: part * longest, seen: shown.reduce((sum, node) => sum + Number(valueAt(node, part * longest)), 0) }));
  return moments.reduce((best, moment) => (moment.seen > best.seen + 0.01 ? moment : best)).time;
}

/** The SVG with its CSS animations held still, as far along as they are at AT. */
function pause(svg) {
  const moment = +(longestOf(svg, /animation(?:-duration)?:[^;}"]*?(?<![\w.-])([\d.]+m?s)\b/g) * AT).toFixed(3);
  return svg
    .replace(/(animation-delay:\s*)([^;}"]+)/g, (all, name, delays) => name + delays.split(',').map((delay) => `calc(${delay.trim()} - ${moment}s)`).join(','))
    .replace(/([{;"\s])(animation:[^;}"]+)/g, `$1$2;animation-delay:-${moment}s`)
    .replace(/<\/svg>\s*$/, '<style>*{animation-play-state:paused!important}</style></svg>');
}

/** The SVG as it is at one moment; null when nothing in it moves. */
export function still(svg) {
  const held = svg.includes('@keyframes') ? pause(svg) : svg;
  if (!MOVES.test(svg)) return held === svg ? null : held;
  const time = bestMoment(svg);
  return parse(held).map((node) => freeze(node, time)).join('');
}

/** The chunks of a RIFF file from a place in it: [name, data]. */
function* chunks(bytes, from) {
  for (let at = from; at + 8 <= bytes.length;) {
    const size = bytes.readUInt32LE(at + 4);
    yield [bytes.toString('latin1', at, at + 4), bytes.subarray(at + 8, at + 8 + size)];
    at += 8 + size + (size % 2);
  }
}

function chunk(name, data) {
  const head = Buffer.alloc(8);
  head.write(name, 'latin1');
  head.writeUInt32LE(data.length, 4);
  return Buffer.concat([head, data, Buffer.alloc(data.length % 2)]);
}

/** The first picture of an animated WebP; null for one that stands still. https://developers.google.com/speed/webp/docs/riff_container */
export function stillWebp(bytes) {
  const first = [...chunks(bytes, 12)].find(([name]) => name === 'ANMF')?.[1];
  if (!first) return null;
  const parts = [...chunks(first, 16)].filter(([name]) => ['ALPH', 'VP8 ', 'VP8L'].includes(name));
  const alpha = parts.some(([name]) => name === 'ALPH');
  const size = Buffer.alloc(10);
  size[0] = 0x10; // it has transparency
  first.copy(size, 4, 6, 12); // width and height, as in the frame
  const body = Buffer.concat([Buffer.from('WEBP'), ...(alpha ? [chunk('VP8X', size)] : []), ...parts.map(([name, data]) => chunk(name, data))]);
  return chunk('RIFF', body);
}
