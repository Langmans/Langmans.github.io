// Run: node --test scripts/diff.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diff, parse } from './diff.mjs';

const pair = (a, b) => `[${a.src} > ${b.src}]`;
const check = (name, was, now, expected) => test(name, () => assert.equal(diff(was, now, pair), expected));

check('nothing changed', '<p>One <b>two</b></p>\n<p>x</p>', '<p>One <b>two</b></p>\n<p>x</p>', '<p>One <b>two</b></p>\n<p>x</p>');
check('words in a paragraph', '<p>The seal you have on now.</p>', '<p>The seal you want on now.</p>',
  '<p>The seal you <del>have</del> <ins>want</ins> on now.</p>');
check('a link counts as one word', '<p>See <a href="a">the old page</a> for more of it.</p>', '<p>See <a href="b">the new page</a> for more of it.</p>',
  '<p>See <del><a href="a">the old page</a></del> <ins><a href="b">the new page</a></ins> for more of it.</p>'.replace('</del> <ins>', '</del><ins>'));
check('a new paragraph', '<p>One.</p>\n<p>Three.</p>', '<p>One.</p>\n<p>Two.</p>\n<p>Three.</p>', '<p>One.</p>\n<p><ins>Two.</ins></p>\n<p>Three.</p>');
check('a paragraph that is gone keeps no id', '<p>One.</p><p id="a">Two.</p>', '<p>One.</p>', '<p>One.</p><p data-gone><del>Two.</del></p>');
check('a row in a table', '<table><tbody><tr><td>a</td><td>1</td></tr></tbody></table>',
  '<table><tbody><tr><td>a</td><td>1</td></tr><tr><td>b</td><td>2</td></tr></tbody></table>',
  '<table><tbody><tr><td>a</td><td>1</td></tr><tr><td><ins>b</ins></td><td><ins>2</ins></td></tr></tbody></table>');
check('a cell in a row', '<table><tr><td>Holy</td><td>Judgement</td><td></td></tr></table>',
  '<table><tr><td>Holy</td><td>Judgement</td><td>Vigil</td></tr></table>',
  '<table><tr><td>Holy</td><td>Judgement</td><td><ins>Vigil</ins></td></tr></table>');
check('a list in a list', '<ul><li>One thing</li></ul>', '<ul><li>One thing<ul><li>more</li></ul></li></ul>',
  '<ul><li>One thing<ul><li><ins>more</ins></li></ul></li></ul>');
check('a picture that changed', '<p><a href="../a.svg"><img src="../a.svg" alt="A"></a></p>', '<p><a href="a.svg"><img src="a.svg" alt="A"></a></p>', '<p>[../a.svg > a.svg]</p>');
check('badges and choices stay as they are', '<p><img src="https://img.shields.io/a"></p>', '<p><img src="https://img.shields.io/b"></p>', '<p><img src="https://img.shields.io/b"></p>');

check('a heading keeps its anchor', '<div><h2>Old one</h2><a id="old" class="anchor" href="#old"><svg></svg></a></div>',
  '<div><h2>New one</h2><a id="new" class="anchor" href="#new"><svg></svg></a></div>',
  '<div><h2><del>Old</del> <ins>New</ins> one</h2><a id="new" class="anchor" href="#new"><svg></svg></a></div>');
check('a link that goes elsewhere is no change', '<p>See <a href="a">this page</a></p>', '<p>See <a href="b">this page</a></p>', '<p>See <a href="b">this page</a></p>');
check('another text for the same picture is no change', '<p><img src="a.svg" alt="A"></p>', '<p><img src="a.svg" alt="B"></p>', '<p><img src="a.svg" alt="B"></p>');

test('everything unmarked is the new page, and everything but the new is the old', () => {
  const was = '<p>alpha beta gamma delta epsilon</p><ul><li>one two three</li><li>four</li></ul>';
  const now = '<p>alpha gamma delta zeta epsilon eta</p><ul><li>one two five</li><li>six</li><li>four</li></ul>';
  const html = diff(was, now, pair);
  const words = (s) => s.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).join(' ');
  assert.equal(words(html.replace(/<del>.*?<\/del>/g, '')), words(now));
  assert.equal(words(html.replace(/<ins>.*?<\/ins>/g, '')), words(was));
  parse(html);
});
test('HTML that is not closed is an error, not a broken page', () => assert.throws(() => parse('<p><b>x</p>')));
