import assert from 'node:assert/strict';
import {
  EMPTY, makeGrid, parse, format, clone, neighbours, count,
  validateRules, resolveTile, resolve, encode, decode,
} from '../src/jiwar.js';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`ok   ${name}`);
  } catch (err) {
    console.error(`FAIL ${name}`);
    console.error(err.message);
    process.exitCode = 1;
  }
}

// One character per tile kind: w water, s sand, t soil, f field, r road,
// h house, p palm, . empty.
const map = (...rows) => parse(rows.join('\n'));

const village = map(
  '..rr....',
  '.hhrr...',
  '..ffh...',
  '...wf...',
);

const rules = [
  { id: 'mosque', tile: 'h', around: { h: { min: 5 } }, then: 'mosque' },
  { id: 'mill', tile: 'h', around: { f: { min: 2 } }, then: 'mill' },
  { id: 'dock', tile: 'h', around: { w: { min: 1 } }, then: 'dock' },
  { id: 'shop', tile: 'h', around: { r: { min: 2 } }, then: 'shop' },
  { id: 'palms', tile: 'f', around: { w: { min: 1 } }, then: 'palms' },
];

test('parse pads rows to the same width', () => {
  const grid = parse('abc\nab');
  assert.equal(grid.length, 2);
  assert.equal(grid[0].length, 3);
  assert.equal(grid[1][2], EMPTY);
});

test('format round-trips a parsed map', () => {
  assert.equal(format(village), '..rr....\n.hhrr...\n..ffh...\n...wf...');
});

test('makeGrid and clone are independent copies', () => {
  const grid = makeGrid(3, 2, 'h');
  const copy = clone(grid);
  copy[0][0] = 'w';
  assert.equal(grid[0][0], 'h');
  assert.equal(grid.length, 2);
  assert.equal(grid[0].length, 3);
});

test('neighbours skips the cell itself and the outside', () => {
  const grid = makeGrid(3, 3, '.');
  const near = neighbours(grid, 0, 0, 1);
  assert.equal(near.length, 3);
  assert.ok(near.every((c) => c.dist === 1));
});

test('neighbours with radius 2 counts a 5x5 block', () => {
  const grid = makeGrid(5, 5, '.');
  assert.equal(neighbours(grid, 2, 2, 2).length, 24);
});

test('count reads kinds inside the radius', () => {
  const grid = map('hhh', 'h.h', 'hhh');
  assert.equal(count(grid, 1, 1, 'h', 1), 8);
  assert.equal(count(grid, 0, 0, 'h', 1), 2);
  assert.equal(count(grid, 0, 0, ['h', 'w'], 1), 2);
});

test('validateRules accepts a good rule list', () => {
  assert.equal(validateRules(rules), rules);
});

test('validateRules rejects bad data', () => {
  assert.throws(() => validateRules([{ then: '' }]), /non-empty string/);
  assert.throws(() => validateRules([{ id: 'a', then: 'x' }, { id: 'a', then: 'y' }]), /duplicate id/);
  assert.throws(() => validateRules([{ then: 'x', around: { h: {} } }]), /needs "min" or "max"/);
  assert.throws(() => validateRules('nope'), /must be an array/);
});

test('first matching rule wins', () => {
  const grid = map('hhh', 'hhh', 'hhh');
  const cell = resolveTile(grid, 1, 1, rules);
  assert.equal(cell.kind, 'mosque');
  assert.equal(cell.rule, 'mosque');
});

test('a lone house keeps its own kind', () => {
  const grid = map('...', '.h.', '...');
  const cell = resolveTile(grid, 1, 1, rules);
  assert.equal(cell.kind, 'h');
  assert.equal(cell.rule, null);
});

test('fields turn a house into a mill', () => {
  const grid = map('ff.', 'fh.', '...');
  assert.equal(resolveTile(grid, 1, 1, rules).kind, 'mill');
});

test('water turns a house into a dock and a field into palms', () => {
  const grid = map('ww.', 'wh.', 'f..');
  assert.equal(resolveTile(grid, 1, 1, rules).kind, 'dock');
  assert.equal(resolveTile(grid, 0, 2, rules).kind, 'palms');
});

test('resolve reports counts and leaves empty cells alone', () => {
  const grid = map('hhh', 'hhh', '...');
  const out = resolve(grid, rules);
  assert.equal(out.width, 3);
  assert.equal(out.height, 3);
  assert.equal(out.cells[1][1].kind, 'mosque');
  assert.equal(out.cells[0][0].kind, 'h');
  assert.equal(out.cells[2][0].base, EMPTY);
  assert.equal(out.counts.mosque, 1);
  assert.equal(out.counts.h, 5);
});

test('encode and decode round-trip a painted grid', () => {
  const code = encode(village);
  assert.equal(format(decode(code)), format(village));
});

test('a code is short and readable', () => {
  assert.equal(encode(map('....', '.hh.', '....')), '4x3|.4|.1h2.1|.4');
});

test('decode rejects a broken code', () => {
  assert.throws(() => decode('nope'), /widthxheight/);
  assert.throws(() => decode('2x2|h9|.2'), /expected 2/);
});

test('rules can use a function or an array for tile', () => {
  const grid = map('h.f', '...', '...');
  assert.equal(resolveTile(grid, 0, 0, [{ id: 'any', tile: ['h', 'f'], then: 'x' }]).kind, 'x');
  assert.equal(resolveTile(grid, 2, 0, [{ id: 'fn', tile: (k) => k === 'f', then: 'y' }]).kind, 'y');
});

test('max works as an upper bound', () => {
  const grid = map('h.h', '...', '...');
  const rule = [{ id: 'lonely', tile: 'h', around: { h: { max: 0 } }, then: 'hut' }];
  assert.equal(resolveTile(grid, 0, 0, rule).kind, 'hut');
  assert.equal(resolveTile(grid, 1, 0, rule).kind, EMPTY);
});

test('a wider radius sees further', () => {
  const grid = map(
    'h...',
    '....',
    '..w.',
    '....',
  );
  const near = [{ id: 'near', tile: 'h', around: { w: { min: 1 } }, then: 'near' }];
  const far = [{ id: 'far', tile: 'h', around: { w: { min: 1 } }, radius: 3, then: 'far' }];
  assert.equal(resolveTile(grid, 0, 0, near).kind, 'h');
  assert.equal(resolveTile(grid, 0, 0, far).kind, 'far');
});

console.log(`\n${passed} tests passed`);
