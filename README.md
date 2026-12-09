# جوار (jiwar)

مكتبة صغيرة بلا أي اعتماديات: تلوّن الأرض بأنواع أساسية، والقواعد تقرّر كل خانة بتبقى إيه حسب اللي حواليها.

بتشتغل في المتصفّح وفي Node. حجمها حوالي ٨ كيلوبايت، ومفيش فيها خطوة بناء.

**جرّبها:** <https://gamal215.github.io/jiwar/>

## الفكرة

في ألعاب الخرايط، إنت عادةً بتحط كل تفصيلة بإيدك. جوار بتعمل العكس: إنت بتحط الأرض الخام (مية، رمل، تراب، زرع، طريق، بيت، نخل)، والقواعد بتحوّلها لحاجة أذكى:

```js
import { parse, resolve } from './src/jiwar.js';

const rules = [
  { id: 'mosque', tile: 'h', around: { h: { min: 6 } }, then: 'mosque' },
  { id: 'mill',   tile: 'h', around: { f: { min: 4 } }, then: 'mill' },
  { id: 'shop',   tile: 'h', around: { r: { min: 2 } }, then: 'shop' },
  { id: 'dock',   tile: 'h', around: { w: { min: 1 } }, then: 'dock' },
  { id: 'palms',  tile: 'f', around: { w: { min: 1 } }, then: 'palms' },
];

const grid = parse(`
  ..rr....
  .hhrr...
  ..ffh...
  ...wf...
`);

const { cells, counts } = resolve(grid, rules);
cells[1][1].kind;  // 'mosque' — بيت حواليه ٦ بيوت
counts;            // { h: 3, r: 4, f: 4, w: 1, mosque: 1, ... }
```

## شكل القاعدة

القاعدة بيانات عادية، مش كود. أول قاعدة تنطبق هي اللي بتفوز، فحطّ المتخصّص الأول والعام الآخر.

```js
{
  id: 'mosque',              // اسم للقاعدة (اختياري، بس مفيد في التتبّع)
  tile: 'h',                 // الخانة الأصلية: حرف، أو مصفوفة، أو دالة، أو مش موجودة = أي خانة
  around: { h: { min: 6 } }, // شروط الجيران: النوع ← { min, max }
  radius: 1,                 // مدى الجيران (اختياري، الافتراضي ١)
  then: 'mosque',            // اللي الخانة بتبقى عليه
}
```

`radius: 2` بيخلّي القاعدة تبصّ على ٢٤ خانة حوالين الخانة بدل ٨.

## الواجهة

| الدالة | بتعمل إيه |
| --- | --- |
| `parse(text)` | خريطة نصّية (حرف لكل خانة، `.` فاضية) ← شبكة |
| `format(grid)` | شبكة ← نص |
| `makeGrid(w, h, fill)` | شبكة جديدة |
| `clone(grid)` | نسخة مستقلة |
| `neighbours(grid, x, y, radius)` | الخانات اللي حوالين خانة، الأقرب الأول |
| `count(grid, x, y, kind, radius)` | عدد الجيران من نوع معيّن |
| `validateRules(rules)` | بترمي خطأ لو القواعد فيها غلط |
| `resolveTile(grid, x, y, rules)` | نتيجة خانة واحدة `{ base, kind, rule }` |
| `resolve(grid, rules)` | الخريطة كلها `{ width, height, cells, counts }` |
| `encode(grid)` | كود نصّي قصير للخريطة |
| `decode(code)` | الكود ← شبكة |

### كود الخريطة

الكود قصير وينفع يتبعت في رسالة. طول بالحرف ثم `|` بين الصفوف:

```js
encode(parse('....\n.hh.\n....'));  // '4x3|.4|.1h2.1|.4'
decode('4x3|.4|.1h2.1|.4');         // نفس الشبكة
```

العدّ بالأرقام العشرية، فمتخلّيش حروف البلاطات أرقام.

## الاختبارات

```bash
node test/test.js
```

١٨ اختبار، من غير أي مكتبة اختبارات.

## الترخيص

MIT. © جمال أيمن

---

## English

A tiny, dependency-free neighbour-rule tile resolver. You paint plain tiles; rules decide what each cell becomes from what sits around it. Runs in the browser and in Node, about 8 KB, no build step.

Rules are plain data and are checked in order, first match wins:

```js
{ id: 'mill', tile: 'h', around: { f: { min: 4 } }, then: 'mill' }
```

`parse`, `format`, `makeGrid`, `clone`, `neighbours`, `count`, `validateRules`, `resolveTile`, `resolve`, `encode`, `decode` are the whole API. Grids are arrays of rows of single-character tile kinds; `encode` turns a grid into a short shareable text code.

Tests: `node test/test.js`.

MIT © Gamal Ayman
