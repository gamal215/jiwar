/**
 * جوار (jiwar) — a tiny neighbour-rule tile resolver.
 *
 * You paint plain tiles (water, sand, soil, field, road, house, palm...).
 * Rules then decide what each cell actually becomes from what sits around it:
 * a house ringed by five houses becomes a mosque, a house among fields becomes
 * a mill, a field by the water grows palms.
 *
 * No dependencies, no build step. MIT © جمال أيمن
 */

export const EMPTY = '.';

/* ---------------------------------------------------------------- grids --- */

/** New width × height grid filled with `fill`. */
export function makeGrid(width, height, fill = EMPTY) {
  const grid = [];
  for (let y = 0; y < height; y++) grid.push(new Array(width).fill(fill));
  return grid;
}

/**
 * Read an ASCII map. One character per tile, `.` for empty.
 *
 *   const grid = parse(`
 *     ..rr..
 *     .hhrr.
 *     ..ff..
 *   `);
 */
export function parse(text) {
  let rows = String(text).replace(/\r/g, '').split('\n');
  while (rows.length && !rows[0].trim()) rows.shift();
  while (rows.length && !rows[rows.length - 1].trim()) rows.pop();
  if (!rows.length) return [];
  const width = rows.reduce((w, row) => Math.max(w, row.length), 0);
  return rows.map((row) => {
    const line = row.split('');
    while (line.length < width) line.push(EMPTY);
    return line;
  });
}

/** Grid back to an ASCII map (rows joined with newlines). */
export function format(grid) {
  return grid.map((row) => row.join('')).join('\n');
}

/** Copy a grid. */
export function clone(grid) {
  return grid.map((row) => row.slice());
}

/* ------------------------------------------------------------ neighbours --- */

function matches(kind, want) {
  if (typeof want === 'function') return want(kind);
  if (Array.isArray(want)) return want.includes(kind);
  return kind === want;
}

/**
 * Cells within `radius` of (x, y), Chebyshev distance, outside cells skipped.
 * Returns `[{ x, y, kind, dx, dy, dist }]`, nearest first.
 */
export function neighbours(grid, x, y, radius = 1) {
  const out = [];
  const height = grid.length;
  const width = height ? grid[0].length : 0;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      out.push({ x: nx, y: ny, kind: grid[ny][nx], dx, dy, dist: Math.max(Math.abs(dx), Math.abs(dy)) });
    }
  }
  out.sort((a, b) => a.dist - b.dist);
  return out;
}

/** How many cells within `radius` of (x, y) hold `want`. */
export function count(grid, x, y, want, radius = 1) {
  let n = 0;
  for (const cell of neighbours(grid, x, y, radius)) {
    if (matches(cell.kind, want)) n++;
  }
  return n;
}

/* ----------------------------------------------------------------- rules --- */

/**
 * A rule is plain data:
 *
 *   { id: 'mosque', tile: 'house', around: { house: { min: 5 } }, then: 'mosque' }
 *
 * `tile`    which base tiles the rule applies to (string, array, function, or
 *           omitted for "any non-empty tile")
 * `around`  required counts of neighbour kinds: { kind: { min, max } }
 * `radius`  neighbour radius for `around` (default 1)
 * `then`    the kind the cell becomes
 * `keep`    optional: keep the base tile's own kind out of the count (default
 *           true, so a house never counts itself as a neighbouring house)
 *
 * Rules are checked in order and the first match wins, so put the specific
 * rules first and the generic ones last.
 */
export function validateRules(rules) {
  if (!Array.isArray(rules)) throw new TypeError('rules must be an array');
  const seen = new Set();
  rules.forEach((rule, i) => {
    if (!rule || typeof rule !== 'object') throw new TypeError(`rule ${i}: must be an object`);
    if (typeof rule.then !== 'string' || !rule.then) throw new TypeError(`rule ${i}: "then" must be a non-empty string`);
    if (rule.id != null) {
      if (typeof rule.id !== 'string') throw new TypeError(`rule ${i}: "id" must be a string`);
      if (seen.has(rule.id)) throw new TypeError(`rule ${i}: duplicate id "${rule.id}"`);
      seen.add(rule.id);
    }
    if (rule.around != null) {
      if (typeof rule.around !== 'object') throw new TypeError(`rule ${i}: "around" must be an object`);
      for (const [kind, want] of Object.entries(rule.around)) {
        if (!want || typeof want !== 'object') throw new TypeError(`rule ${i}: around.${kind} must be an object`);
        const { min, max } = want;
        if (min == null && max == null) throw new TypeError(`rule ${i}: around.${kind} needs "min" or "max"`);
        if (min != null && (typeof min !== 'number' || min < 0)) throw new TypeError(`rule ${i}: around.${kind}.min must be a number >= 0`);
        if (max != null && (typeof max !== 'number' || max < 0)) throw new TypeError(`rule ${i}: around.${kind}.max must be a number >= 0`);
      }
    }
    if (rule.radius != null && (typeof rule.radius !== 'number' || rule.radius < 1)) {
      throw new TypeError(`rule ${i}: "radius" must be a number >= 1`);
    }
  });
  return rules;
}

function ruleFits(grid, x, y, rule) {
  const base = grid[y][x];
  if (base === EMPTY) return false;
  if (rule.tile != null && !matches(base, rule.tile)) return false;
  if (!rule.around) return true;
  const radius = rule.radius || 1;
  for (const [kind, want] of Object.entries(rule.around)) {
    const n = count(grid, x, y, kind, radius);
    if (want.min != null && n < want.min) return false;
    if (want.max != null && n > want.max) return false;
  }
  return true;
}

/**
 * Resolve one cell. Returns `{ x, y, base, kind, rule }` where `rule` is the id
 * of the rule that fired, or null when the cell keeps its painted kind.
 */
export function resolveTile(grid, x, y, rules) {
  const base = grid[y][x];
  for (const rule of rules) {
    if (ruleFits(grid, x, y, rule)) {
      return { x, y, base, kind: rule.then, rule: rule.id ?? null };
    }
  }
  return { x, y, base, kind: base, rule: null };
}

/**
 * Resolve the whole grid.
 *
 * Returns `{ width, height, cells, counts }`:
 *   cells[y][x] = { x, y, base, kind, rule }
 *   counts      = how many cells ended up as each kind
 */
export function resolve(grid, rules) {
  validateRules(rules);
  const height = grid.length;
  const width = height ? grid[0].length : 0;
  const cells = [];
  const counts = Object.create(null);
  for (let y = 0; y < height; y++) {
    const row = [];
    for (let x = 0; x < width; x++) {
      const cell = resolveTile(grid, x, y, rules);
      row.push(cell);
      if (cell.base !== EMPTY) counts[cell.kind] = (counts[cell.kind] || 0) + 1;
    }
    cells.push(row);
  }
  return { width, height, cells, counts };
}

/* -------------------------------------------------------------- text code --- */

/**
 * Encode a grid as a short text code you can paste anywhere.
 * Run-length, decimal: `.8h3r2` is eight empty, three houses, two roads.
 * Rows are separated by `|`, and the code starts with `width x height`.
 * Counts are decimal digits, so tile characters must not be digits.
 */
export function encode(grid) {
  const height = grid.length;
  const width = height ? grid[0].length : 0;
  const rows = grid.map((row) => {
    let out = '';
    let run = 1;
    for (let i = 1; i <= row.length; i++) {
      if (i < row.length && row[i] === row[i - 1]) run++;
      else {
        out += row[i - 1] + String(run);
        run = 1;
      }
    }
    return out;
  });
  return `${width}x${height}|${rows.join('|')}`;
}

/** Read a code made by `encode`. Throws on a code that does not parse. */
export function decode(code) {
  const text = String(code).trim();
  const parts = text.split('|');
  const head = /^(\d+)x(\d+)$/.exec(parts.shift() || '');
  if (!head) throw new Error('jiwar: code must start with "widthxheight"');
  const width = Number(head[1]);
  const height = Number(head[2]);
  if (!width || !height) throw new Error('jiwar: width and height must be positive');
  const grid = [];
  for (let y = 0; y < height; y++) {
    const row = [];
    const body = parts[y] ?? '';
    for (let i = 0; i < body.length; ) {
      const ch = body[i];
      i++;
      let digits = '';
      while (i < body.length && /[0-9]/.test(body[i])) digits += body[i++];
      const run = digits ? parseInt(digits, 10) : 1;
      if (!Number.isFinite(run) || run <= 0) throw new Error(`jiwar: bad run in row ${y}`);
      for (let k = 0; k < run; k++) row.push(ch);
    }
    if (row.length !== width) throw new Error(`jiwar: row ${y} has ${row.length} tiles, expected ${width}`);
    grid.push(row);
  }
  if (grid.length !== height) throw new Error(`jiwar: code has ${grid.length} rows, expected ${height}`);
  return grid;
}

export default { EMPTY, makeGrid, parse, format, clone, neighbours, count, validateRules, resolveTile, resolve, encode, decode };
