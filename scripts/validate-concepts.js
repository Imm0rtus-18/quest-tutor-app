// Validates concepts.js against quizzes.js.
//   node scripts/validate-concepts.js
// Checks: ids unique, every prerequisite exists, at most 4 prerequisites,
// no prerequisite in a later chapter than its concept, no cycles, each
// concept's chapterId matches its quiz question's, and the concept ids
// match the quiz concept tags both ways.
const { CONCEPTS, CONCEPT_BY_ID } = require('../concepts');
const { QUIZZES } = require('../quizzes');

const errors = [];
const chapterNum = (ch) => parseInt(ch.split('-')[1], 10);

if (Object.keys(CONCEPT_BY_ID).length !== CONCEPTS.length) errors.push('duplicate concept ids');

for (const c of CONCEPTS) {
  if (c.prerequisites.length > 4) errors.push(`${c.id}: more than 4 prerequisites`);
  if (new Set(c.prerequisites).size !== c.prerequisites.length) errors.push(`${c.id}: duplicate prerequisite`);
  if (!c.title || !c.description) errors.push(`${c.id}: missing title or description`);
  for (const p of c.prerequisites) {
    const pre = CONCEPT_BY_ID[p];
    if (!pre) { errors.push(`${c.id}: unknown prerequisite ${p}`); continue; }
    if (p === c.id) errors.push(`${c.id}: lists itself`);
    if (chapterNum(pre.chapterId) > chapterNum(c.chapterId)) errors.push(`${c.id} (${c.chapterId}): prerequisite ${p} is in later chapter ${pre.chapterId}`);
  }
}

// Cycle check: depth-first search with an on-stack marker.
const mark = {};
function visit(id, stack) {
  if (mark[id] === 'done') return;
  if (mark[id] === 'active') { errors.push('cycle: ' + [...stack, id].join(' -> ')); return; }
  mark[id] = 'active';
  for (const p of (CONCEPT_BY_ID[id] || { prerequisites: [] }).prerequisites) visit(p, [...stack, id]);
  mark[id] = 'done';
}
for (const c of CONCEPTS) visit(c.id, []);

// Ids vs quiz tags, both ways, and matching chapters.
const quizChapterOf = {};
for (const [ch, qs] of Object.entries(QUIZZES)) for (const q of qs) quizChapterOf[q.concept] = ch;
for (const tag of Object.keys(quizChapterOf)) if (!CONCEPT_BY_ID[tag]) errors.push(`quiz tag ${tag} has no concept`);
for (const c of CONCEPTS) {
  if (!quizChapterOf[c.id]) errors.push(`concept ${c.id} is not a quiz tag`);
  else if (quizChapterOf[c.id] !== c.chapterId) errors.push(`concept ${c.id}: chapterId ${c.chapterId} but quiz says ${quizChapterOf[c.id]}`);
}

const edges = CONCEPTS.reduce((n, c) => n + c.prerequisites.length, 0);
console.log(`concepts: ${CONCEPTS.length}, quiz tags: ${Object.keys(quizChapterOf).length}, prerequisite edges: ${edges}, roots: ${CONCEPTS.filter((c) => !c.prerequisites.length).length}`);
if (errors.length) {
  console.log('FAIL');
  for (const e of errors) console.log('  ' + e);
  process.exit(1);
}
console.log('PASS: no cycles, all prerequisites exist, none in a later chapter, ids match quiz tags both ways');
