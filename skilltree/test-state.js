// Table-driven tests for the skill-tree mastery and unlock rules.
//   node skilltree/test-state.js
const { scanMastery, isAvailable, pickRecommended, countDescendants, collectAttempts, buildTree, UNLOCK_RULE } = require('./state');
const { CONCEPTS } = require('../concepts');
const { HUBS, HUB_OF_CHAPTER } = require('../hubs');
const { FLAVOR } = require('./flavor');

const rows = [];
let failed = 0;
function check(group, name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failed++;
  rows.push({ group, case: name, expected: JSON.stringify(expected), actual: JSON.stringify(actual), result: ok ? 'PASS' : 'FAIL' });
}
const H = (s) => s.split(' ').filter(Boolean).map((x) => x === 'C');

// ── Mastery scan ─────────────────────────────────────────────────────────
const scanCases = [
  ['(none)', '', { state: 'untouched', mastered: false, masteredAt: null, pips: 0, cracked: false }],
  ['C', 'C', { state: 'in_progress', mastered: false, masteredAt: null, pips: 1, cracked: false }],
  ['C C C', 'C C C', { state: 'mastered', mastered: true, masteredAt: 3, pips: 3, cracked: false }],
  ['C W C C', 'C W C C', { state: 'mastered', mastered: true, masteredAt: 4, pips: 3, cracked: false }],
  ['C W C W C W', 'C W C W C W', { state: 'in_progress', mastered: false, masteredAt: null, pips: 2, cracked: false }],
  ['W W C C C', 'W W C C C', { state: 'mastered', mastered: true, masteredAt: 5, pips: 3, cracked: false }],
  ['C C C W W (sticky + cracked)', 'C C C W W', { state: 'mastered', mastered: true, masteredAt: 3, pips: 2, cracked: true }],
  ['C C C W W W W (still mastered)', 'C C C W W W W', { state: 'mastered', mastered: true, masteredAt: 3, pips: 0, cracked: true }],
  ['C C C W C (not cracked)', 'C C C W C', { state: 'mastered', mastered: true, masteredAt: 3, pips: 3, cracked: false }],
  ['C C W W C C W W (never 3 in 4)', 'C C W W C C W W', { state: 'in_progress', mastered: false, masteredAt: null, pips: 2, cracked: false }]
];
for (const [name, hist, exp] of scanCases) {
  const r = scanMastery(H(hist));
  check('mastery', name, { state: r.state, mastered: r.mastered, masteredAt: r.masteredAt, pips: r.pips, cracked: r.cracked }, exp);
}

// ── Availability ─────────────────────────────────────────────────────────
const A = { id: 'a', prerequisites: [] };
const B = { id: 'b', prerequisites: ['a'] };
const C2 = { id: 'c', prerequisites: ['a', 'b'] };
const availCases = [
  ['no prerequisites', A, [], 'algebra1', true],
  ['prereq not mastered', B, [], 'algebra1', false],
  ['prereq mastered', B, ['a'], 'algebra1', true],
  ['one of two mastered', C2, ['a'], 'algebra1', false],
  ['both mastered', C2, ['a', 'b'], 'algebra1', true],
  ['null subject_level = algebra1 rule', B, [], null, false],
  ['geometry overrides prereqs', C2, [], 'geometry', true],
  ['precalc overrides prereqs', B, [], 'precalc', true]
];
for (const [name, c, mastered, level, exp] of availCases) check('availability', name, isAvailable(c, new Set(mastered), level), exp);
check('availability', "rule 'any': one of two mastered", isAvailable(C2, new Set(['a']), 'algebra1', 'any'), true);
check('availability', 'UNLOCK_RULE constant', UNLOCK_RULE, 'all');

// ── Recommended pick ─────────────────────────────────────────────────────
const recConcepts = [
  { id: 'p', chapterId: 'algebra1-01', prerequisites: [] },
  { id: 'q', chapterId: 'algebra1-01', prerequisites: [] },
  { id: 'r', chapterId: 'algebra1-02', prerequisites: ['q'] },
  { id: 's', chapterId: 'algebra1-02', prerequisites: [] },
  { id: 't', chapterId: 'algebra1-03', prerequisites: ['r', 's'] }
];
const desc = countDescendants(recConcepts);
const node = (id, ch, available, mastered = false) => ({ id, chapterId: ch, available, mastered });
const recCases = [
  ['current chapter wins over more descendants', [node('p', 'algebra1-01', true), node('s', 'algebra1-02', true)], 'algebra1-02', 's'],
  ['then most descendants (q has 2, p has 0)', [node('p', 'algebra1-01', true), node('q', 'algebra1-01', true)], 'algebra1-01', 'q'],
  ['then earliest chapter (tie on descendants)', [node('s', 'algebra1-02', true), node('q', 'algebra1-01', true)], 'algebra1-05', 'q'],
  ['then id order', [node('t', 'algebra1-03', true), node('p', 'algebra1-01', true)], 'algebra1-05', 'p'],
  ['skips mastered and locked', [node('q', 'algebra1-01', true, true), node('r', 'algebra1-02', false), node('p', 'algebra1-01', true)], 'algebra1-01', 'p'],
  ['nothing available', [node('r', 'algebra1-02', false)], 'algebra1-01', null]
];
for (const [name, nodes, ch, exp] of recCases) check('recommended', name, pickRecommended(nodes, ch, desc), exp);

// ── Attempt collection ───────────────────────────────────────────────────
const quiz = [{
  created_at: '2026-01-01T00:00:00Z',
  questions: [{ id: 'q1', concept: 'x', correctIndex: 1 }, { id: 'q2', concept: 'y', correctIndex: 0 }, { id: 'q3', concept: 'x', correctIndex: 2 }],
  answers: [{ questionId: 'q1', selectedIndex: 1 }, { questionId: 'q3', selectedIndex: 0 }] // ungraded battle answers
}, {
  created_at: '2026-01-03T00:00:00Z',
  questions: [{ id: 'q4', concept: 'y', correctIndex: 0 }],
  answers: [{ questionId: 'q4', selectedIndex: null, correct: false, concept: 'y' }] // unanswered: not an attempt
}];
const practice = [
  { concept_id: 'x', correct: true, created_at: '2026-01-02T00:00:00Z' },
  { concept_id: 'x', correct: true, created_at: '2025-12-31T00:00:00Z' }
];
check('attempts', 'quiz + practice merged in time order', collectAttempts(quiz, practice), { x: [true, true, false, true] });

// ── Whole tree, fresh algebra1 student ───────────────────────────────────
const fresh = buildTree({ concepts: CONCEPTS, hubs: HUBS, hubOfChapter: HUB_OF_CHAPTER, attemptsByConcept: {}, subjectLevel: 'algebra1', currentChapterId: 'algebra1-01' });
const roots = CONCEPTS.filter((c) => !c.prerequisites.length).length;
check('tree', 'fresh: available = roots', fresh.concepts.filter((n) => n.available).length, roots);
check('tree', 'fresh: totals', fresh.totals, { mastered: 0, total: 120 });
check('tree', 'fresh: recommended is in current chapter', (fresh.concepts.find((n) => n.recommended) || {}).chapterId, 'algebra1-01');
check('tree', 'fresh: hub totals sum to 120', fresh.hubTotals.reduce((s, h) => s + h.total, 0), 120);
check('tree', 'every concept has a hub', fresh.concepts.every((n) => n.hub), true);
const geo = buildTree({ concepts: CONCEPTS, hubs: HUBS, hubOfChapter: HUB_OF_CHAPTER, attemptsByConcept: {}, subjectLevel: 'geometry', currentChapterId: null });
check('tree', 'geometry student: all available', geo.concepts.filter((n) => n.available).length, 120);
const withProgress = buildTree({ concepts: CONCEPTS, hubs: HUBS, hubOfChapter: HUB_OF_CHAPTER, attemptsByConcept: { 'adding-signed-numbers': H('C C C') }, subjectLevel: 'algebra1', currentChapterId: 'algebra1-01' });
const asn = withProgress.concepts.find((n) => n.id === 'adding-signed-numbers');
check('tree', 'mastered shown even while locked', { state: asn.state, available: asn.available }, { state: 'mastered', available: false });

// ── Flavor text (cosmetic) ───────────────────────────────────────────────
check('flavor', 'every concept has a codename and perk', CONCEPTS.filter((c) => !FLAVOR[c.id]).map((c) => c.id), []);
check('flavor', 'no flavor for unknown ids', Object.keys(FLAVOR).filter((id) => !CONCEPTS.some((c) => c.id === id)), []);
check('flavor', 'codenames <= 24 chars', Object.entries(FLAVOR).filter(([, f]) => f[0].length > 24).map(([id]) => id), []);
check('flavor', 'perks <= 60 chars', Object.entries(FLAVOR).filter(([, f]) => f[1].length > 60).map(([id]) => id), []);

console.table(rows);
console.log(`${rows.length - failed}/${rows.length} passed`);
if (failed) process.exit(1);
