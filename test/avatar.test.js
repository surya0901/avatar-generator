import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STYLES, avatar, gridCells, hash, normalise, palette, random } from '../src/avatar.js';

test('hash matches published FNV-1a test vectors', () => {
  assert.equal(hash(''), 0x811c9dc5);
  assert.equal(hash('a'), 0xe40c292c);
  assert.equal(hash('foobar'), 0xbf9cf968);
});

test('hash handles any unicode by hashing UTF-8 bytes', () => {
  assert.notEqual(hash('é'), hash('e'));
  assert.equal(hash('日本'), hash('日本'));
  assert.ok(Number.isInteger(hash('👩‍🚀')) && hash('👩‍🚀') >= 0);
});

test('seeded generator repeats exactly and stays in [0, 1)', () => {
  const a = random(42);
  const b = random(42);
  const values = Array.from({ length: 1000 }, () => a());
  assert.deepEqual(values, Array.from({ length: 1000 }, () => b()));
  assert.ok(values.every((v) => v >= 0 && v < 1));
  assert.notEqual(random(43)(), values[0]);
});

test('the same name always draws the same avatar', () => {
  for (const style of Object.keys(STYLES)) assert.equal(avatar('Surya', { style }), avatar('Surya', { style }));
});

test('case and surrounding spaces do not change the avatar', () => {
  assert.equal(normalise('  SaM '), 'sam');
  assert.equal(avatar(' SAM '), avatar('sam'));
});

test('similar names give different avatars', () => {
  const names = ['sam', 'sam1', 'sam2', 'pam', 'sams', 'mas'];
  for (const style of Object.keys(STYLES)) {
    const drawn = new Set(names.map((name) => avatar(name, { style })));
    assert.equal(drawn.size, names.length, style);
  }
});

test('styles are distinct for the same name', () => {
  const drawn = new Set(Object.keys(STYLES).map((style) => avatar('sam', { style })));
  assert.equal(drawn.size, Object.keys(STYLES).length);
});

test('grid is mirrored and never nearly empty or nearly full', () => {
  for (let seed = 0; seed < 2000; seed++) {
    const cells = gridCells(random(seed));
    assert.equal(cells.length, 5);
    for (const row of cells) {
      assert.equal(row.length, 5);
      assert.deepEqual(row, [...row].reverse());
    }
    const filled = cells.flat().filter(Boolean).length;
    assert.ok(filled >= 5 && filled <= 22, `seed ${seed} has ${filled} filled`);
  }
});

test('palette lightness is fixed so contrast does not depend on the seed', () => {
  for (let seed = 0; seed < 200; seed++) {
    const colours = palette(random(seed));
    assert.match(colours.background, /^hsl\(\d+ 55% 92%\)$/);
    assert.match(colours.foreground, /^hsl\(\d+ 58% 38%\)$/);
    assert.match(colours.accent, /^hsl\(\d+ 62% 46%\)$/);
  }
});

test('output is one well formed svg element of the requested size', () => {
  for (const style of Object.keys(STYLES)) {
    const svg = avatar('check', { style, size: 48 });
    assert.ok(svg.startsWith('<svg ') && svg.endsWith('</svg>'));
    assert.match(svg, /width="48" height="48"/);
    assert.equal((svg.match(/<svg/g) ?? []).length, 1);
    assert.ok(!svg.includes('NaN') && !svg.includes('undefined'));
  }
});

test('names cannot inject markup into the svg', () => {
  const svg = avatar('"><script>alert(1)</script>&');
  assert.ok(!svg.includes('<script>'));
  assert.ok(svg.includes('&lt;script&gt;'));
  assert.ok(svg.includes('&amp;'));
});

test('empty input still draws, and unknown styles are rejected', () => {
  assert.ok(avatar('').includes('anonymous'));
  assert.equal(avatar(null), avatar(''));
  assert.throws(() => avatar('x', { style: 'cubist' }), /unknown style/);
});

test('round option changes only the clip shape', () => {
  assert.ok(avatar('x', { round: true }).includes('rx="50"'));
  assert.ok(avatar('x').includes('rx="14"'));
});
