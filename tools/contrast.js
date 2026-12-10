// WCAG contrast check for the design tokens in public/theme.css.
//   node tools/contrast.js
// Reads both themes straight from theme.css (dark inherits anything it
// doesn't override), resolves var() aliases, and checks every text and
// UI-component token pair against the surfaces it sits on:
//   body text >= 4.5:1, UI components (borders, fills, focus) >= 3:1.
// Hairlines (--line) are decorative separators and are listed, not graded.
// --warning is only a fill indicator (never a text background), so it is
// graded as a UI component only.
// Exits 1 if any graded pair fails.
const fs = require('fs');
const path = require('path');

const css = fs.readFileSync(path.join(__dirname, '..', 'public', 'theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

function block(selectorRe) {
  const m = css.match(selectorRe);
  if (!m) throw new Error('block not found: ' + selectorRe);
  const vars = {};
  for (const d of m[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars[d[1]] = d[2].trim();
  return vars;
}
const light = block(/:root\s*\{([\s\S]*?)\}/);
const dark = { ...light, ...block(/:root\[data-theme="dark"\]\s*\{([\s\S]*?)\}/) };

function resolve(vars, name, depth = 0) {
  const v = vars[name];
  if (v === undefined) throw new Error('undefined token ' + name);
  const alias = v.match(/^var\((--[\w-]+)\)$/);
  if (alias && depth < 10) return resolve(vars, alias[1], depth + 1);
  return v;
}

function luminance(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const SURFACES = ['--bg', '--surface', '--surface-raised', '--surface-sunken'];
// [foreground, backgrounds, kind]   kind: text (4.5) | ui (3) | decorative
const PAIRS = [
  ['--ink', SURFACES, 'text'],
  ['--ink-muted', SURFACES, 'text'],
  ['--accent-text', SURFACES, 'text'],
  ['--success-text', SURFACES, 'text'],
  ['--warning-text', SURFACES, 'text'],
  ['--danger-text', SURFACES, 'text'],
  ['--accent-ink', ['--accent', '--danger'], 'text'],
  ['--line-strong', SURFACES, 'ui'],
  ['--accent', SURFACES, 'ui'],
  ['--success', SURFACES, 'ui'],
  ['--warning', SURFACES, 'ui'],
  ['--danger', SURFACES, 'ui'],
  ['--focus', SURFACES, 'ui'],
  ['--line', SURFACES, 'decorative']
];
const MIN = { text: 4.5, ui: 3 };

const rows = [];
let failures = 0;
for (const [themeName, vars] of [['light', light], ['dark', dark]]) {
  for (const [fg, bgs, kind] of PAIRS) {
    for (const bg of bgs) {
      const f = resolve(vars, fg), b = resolve(vars, bg);
      const r = ratio(f, b);
      const need = MIN[kind];
      const pass = need ? r >= need : null;
      if (pass === false) failures++;
      rows.push({
        theme: themeName, foreground: `${fg} ${f}`, background: `${bg} ${b}`, kind,
        ratio: r.toFixed(2), needs: need ? need + ':1' : '-', result: pass === null ? 'n/a' : pass ? 'PASS' : 'FAIL'
      });
    }
  }
}
console.table(rows);
const graded = rows.filter((r) => r.result !== 'n/a').length;
console.log(`${graded - failures}/${graded} graded pairs pass` + (failures ? `, ${failures} FAIL` : ''));
process.exit(failures ? 1 : 0);
