import { parse, resolve, encode, decode, clone, EMPTY } from './src/jiwar.js';

/* ---------------------------------------------------------------- kinds --- */

const KINDS = {
  w: { name: 'مية', css: 'water' },
  s: { name: 'رمل', css: 'sand' },
  t: { name: 'تراب', css: 'soil' },
  f: { name: 'زرع', css: 'field' },
  r: { name: 'طريق', css: 'road' },
  h: { name: 'بيت', css: 'house' },
  p: { name: 'نخل', css: 'palm' },
};

const RESULTS = {
  mosque: { name: 'جامع', tag: 'ج' },
  mill: { name: 'طاحونة', tag: 'ط' },
  shop: { name: 'دكان', tag: 'د' },
  dock: { name: 'مرسى', tag: 'م' },
  palms: { name: 'نخل', tag: 'ن' },
};

/* ---------------------------------------------------------------- rules --- */

const RULES = [
  { id: 'mosque', tile: 'h', around: { h: { min: 5 } }, then: 'mosque', note: 'بيت حواليه ٥ بيوت أو أكتر' },
  { id: 'mill', tile: 'h', around: { f: { min: 2 } }, then: 'mill', note: 'بيت حواليه حقلين زرع' },
  { id: 'dock', tile: 'h', around: { w: { min: 1 } }, then: 'dock', note: 'بيت على المية' },
  { id: 'shop', tile: 'h', around: { r: { min: 2 } }, then: 'shop', note: 'بيت على طريقين' },
  { id: 'palms', tile: 'f', around: { w: { min: 1 } }, then: 'palms', note: 'زرع جنب المية' },
];

/* ------------------------------------------------------------- examples --- */

const EXAMPLES = [
  {
    name: 'قرية النيل',
    rows: [
      'w...............',
      'w...hh....ff....',
      'ws..hh.rr.ff....',
      'ws......rr......',
      'ws..hh..........',
      'wss.hh..rr.ww...',
      'w...ff..rr.ww...',
      'w...ff..........',
      'w...hh....ff....',
      'ww..............',
    ],
  },
  {
    name: 'واحة',
    rows: [
      '................',
      '....wwww........',
      '...wwwwww.......',
      '..wwwwwwww......',
      '..swwwwwws......',
      '...swwwws..hh...',
      '....ssss...hh...',
      '..pp......ff....',
      '..pp..ff..ff....',
      '................',
    ],
  },
  {
    name: 'حصن',
    rows: [
      '................',
      '..hhhhhh........',
      '..hhhhhh..ff....',
      '..hhhhhh..ff....',
      '..hhhhhh........',
      '...rrrr.........',
      '....rr....hh....',
      '....rr....hh....',
      '....rr..........',
      '................',
    ],
  },
];

/* ----------------------------------------------------------------- state --- */

let grid = parse(EXAMPLES[0].rows.join('\n'));
let brush = 'h';
let painting = false;
let history = [];

const board = document.getElementById('board');
const palette = document.getElementById('palette');
const examplesBox = document.getElementById('examples');
const rulesList = document.getElementById('rules');
const countsList = document.getElementById('counts');
const codeOut = document.getElementById('code');
const codeInput = document.getElementById('codeInput');
const loadCode = document.getElementById('loadCode');

/* ----------------------------------------------------------------- paint --- */

function buildPalette() {
  palette.innerHTML = '';
  for (const [key, kind] of Object.entries(KINDS)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'brush';
    button.dataset.brush = key;
    button.setAttribute('aria-pressed', String(key === brush));
    button.innerHTML = `<span class="swatch" style="background: var(--${kind.css})"></span><span>${kind.name}</span>`;
    palette.append(button);
  }
}

function buildExamples() {
  examplesBox.innerHTML = '';
  for (const example of EXAMPLES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = example.name;
    button.addEventListener('click', () => {
      remember();
      grid = parse(example.rows.join('\n'));
      render();
    });
    examplesBox.append(button);
  }
}

function buildRules() {
  rulesList.innerHTML = '';
  for (const rule of RULES) {
    const item = document.createElement('li');
    const from = KINDS[rule.tile]?.name ?? rule.tile;
    item.innerHTML = `<span class="pill">${from}</span><span>${rule.note}</span><span class="pill">${RESULTS[rule.then]?.name ?? rule.then}</span>`;
    rulesList.append(item);
  }
}

function remember() {
  history.push(clone(grid));
  if (history.length > 40) history.shift();
}

function render() {
  const { width, height, cells, counts } = resolve(grid, RULES);

  board.style.gridTemplateColumns = `repeat(${width}, minmax(0, 1fr))`;
  board.innerHTML = '';
  const fragment = document.createDocumentFragment();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const cell = cells[y][x];
      const div = document.createElement('div');
      div.className = 'cell' + (cell.rule ? ' derived' : '');
      div.dataset.kind = cell.kind;
      div.dataset.x = x;
      div.dataset.y = y;
      div.setAttribute('role', 'gridcell');
      div.title = cell.rule ? `${RESULTS[cell.kind]?.name ?? cell.kind} — ${cell.rule}` : KINDS[cell.base]?.name ?? '';
      if (cell.rule) {
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = RESULTS[cell.kind]?.tag ?? '';
        div.append(tag);
      }
      fragment.append(div);
    }
  }
  board.append(fragment);

  countsList.innerHTML = '';
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  for (const [kind, n] of entries) {
    const li = document.createElement('li');
    li.textContent = `${RESULTS[kind]?.name ?? KINDS[kind]?.name ?? kind}: ${n}`;
    countsList.append(li);
  }

  codeOut.textContent = encode(grid);
}

function paintAt(target) {
  const cell = target.closest?.('.cell');
  if (!cell) return;
  const x = Number(cell.dataset.x);
  const y = Number(cell.dataset.y);
  if (grid[y][x] === brush) return;
  grid[y][x] = brush;
  render();
}

/* ---------------------------------------------------------------- events --- */

board.addEventListener('pointerdown', (event) => {
  painting = true;
  remember();
  board.setPointerCapture(event.pointerId);
  paintAt(event.target);
});

board.addEventListener('pointermove', (event) => {
  if (!painting) return;
  const el = document.elementFromPoint(event.clientX, event.clientY);
  if (el) paintAt(el);
});

const stop = () => { painting = false; };
board.addEventListener('pointerup', stop);
board.addEventListener('pointercancel', stop);
board.addEventListener('pointerleave', stop);

palette.addEventListener('click', (event) => {
  const button = event.target.closest('.brush');
  if (!button) return;
  brush = button.dataset.brush;
  for (const other of palette.querySelectorAll('.brush')) {
    other.setAttribute('aria-pressed', String(other === button));
  }
});

document.getElementById('undo').addEventListener('click', () => {
  const last = history.pop();
  if (last) {
    grid = last;
    render();
  }
});

document.getElementById('clear').addEventListener('click', () => {
  remember();
  grid = grid.map((row) => row.map(() => EMPTY));
  render();
});

document.getElementById('copy').addEventListener('click', async () => {
  const button = document.getElementById('copy');
  try {
    await navigator.clipboard.writeText(codeOut.textContent);
    button.textContent = 'اتنسخ ✓';
  } catch {
    button.textContent = 'انسخه بإيدك';
  }
  setTimeout(() => { button.textContent = 'انسخ'; }, 1600);
});

document.getElementById('paste').addEventListener('click', () => {
  const showing = codeInput.hidden === false;
  codeInput.hidden = !showing;
  loadCode.hidden = !showing;
  if (!showing) codeInput.focus();
});

loadCode.addEventListener('click', () => {
  try {
    const next = decode(codeInput.value);
    remember();
    grid = next;
    codeInput.hidden = true;
    loadCode.hidden = true;
    render();
  } catch (error) {
    codeInput.setCustomValidity(error.message);
    codeInput.reportValidity();
  }
});

/* ------------------------------------------------------------------ boot --- */

buildPalette();
buildExamples();
buildRules();
render();
