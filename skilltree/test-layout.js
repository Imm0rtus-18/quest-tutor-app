// Layout checks for public/skilltreeLayout.js.
//   node skilltree/test-layout.js
const { layoutSkillTree, SIZES } = require('../public/skilltreeLayout');
const { CONCEPTS } = require('../concepts');
const { HUBS, HUB_OF_CHAPTER } = require('../hubs');

const input = CONCEPTS.map((c) => ({ ...c, hub: HUB_OF_CHAPTER[c.chapterId] }));
const a = layoutSkillTree(input, HUBS);
const b = layoutSkillTree(input.slice().reverse(), HUBS.slice().reverse());

const rows = [];
let failed = 0;
function check(name, ok, detail) {
  if (!ok) failed++;
  rows.push({ check: name, detail, result: ok ? 'PASS' : 'FAIL' });
}

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
// Concept nodes are square blocks; the diagonal is the safe radius.
const half = (r) => r * Math.SQRT2;

let worst = Infinity, pair = '';
for (let i = 0; i < a.nodes.length; i++) {
  for (let j = i + 1; j < a.nodes.length; j++) {
    const d = dist(a.nodes[i], a.nodes[j]);
    if (d < worst) { worst = d; pair = a.nodes[i].id + ' / ' + a.nodes[j].id; }
  }
}
const minNodeDist = 2 * half(SIZES.node) + SIZES.gap;
check('no two concept nodes overlap', worst >= minNodeDist, `closest ${worst.toFixed(1)}px (need ${minNodeDist}) ${pair}`);

let worstHub = Infinity;
for (const n of a.nodes) for (const h of [...a.hubs, ...a.ghosts]) worstHub = Math.min(worstHub, dist(n, h) - half(n.r) - half(h.r));
check('no node overlaps a hub or ghost hub', worstHub >= SIZES.gap, `closest edge gap ${worstHub.toFixed(1)}px`);

let worstCore = Infinity;
for (const n of [...a.nodes, ...a.hubs]) worstCore = Math.min(worstCore, dist(n, a.core) - half(n.r) - a.core.r);
check('nothing overlaps the core', worstCore >= SIZES.gap, `closest edge gap ${worstCore.toFixed(1)}px`);

let worstHubHub = Infinity;
const bigs = [...a.hubs, ...a.ghosts];
for (let i = 0; i < bigs.length; i++) for (let j = i + 1; j < bigs.length; j++) worstHubHub = Math.min(worstHubHub, dist(bigs[i], bigs[j]) - half(bigs[i].r) - half(bigs[j].r));
check('hubs do not overlap each other', worstHubHub >= SIZES.gap, `closest edge gap ${worstHubHub.toFixed(1)}px`);

check('every concept placed once', a.nodes.length === CONCEPTS.length && new Set(a.nodes.map((n) => n.id)).size === CONCEPTS.length, `${a.nodes.length} nodes`);
check('7 hubs + 3 ghost hubs', a.hubs.length === 7 && a.ghosts.length === 3, a.ghosts.map((g) => g.name).join(', '));
check('first hub at the top', a.hubs[0].id === 'number-sense' && Math.abs(a.hubs[0].x) < 0.01 && a.hubs[0].y < 0, `(${a.hubs[0].x}, ${a.hubs[0].y})`);
check('second hub is clockwise (to the right)', a.hubs[1].x > 0, `${a.hubs[1].id} x=${a.hubs[1].x}`);
check('identical across runs and input orders', JSON.stringify(a) === JSON.stringify(layoutSkillTree(input, HUBS)) && JSON.stringify(a) === JSON.stringify(b), 'deep-equal');

const sameHubPrereqOutward = CONCEPTS.every((c) => c.prerequisites.every((p) => {
  const pn = a.nodes.find((n) => n.id === p), cn = a.nodes.find((n) => n.id === c.id);
  return pn.hub !== cn.hub || pn.radius < cn.radius;
}));
check('same-hub prerequisites sit closer to the center', sameHubPrereqOutward, 'tier ordering');
const tiers = Math.max(...a.nodes.map((n) => n.tier)) + 1;
check('layout extent is reasonable', a.bounds.maxX < 2500, `extent ±${a.bounds.maxX}px, ${tiers} tiers max`);

console.table(rows);
console.log(`${rows.length - failed}/${rows.length} passed`);
if (failed) process.exit(1);
