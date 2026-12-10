// Skill-tree state: pure functions, no DB and no LLM. Code alone decides
// mastery and unlocks.
//
// A concept's attempts are its quiz answers (from quiz_sessions) plus its
// practice_attempts rows (every mode, including 'dev'), in time order.

const { isCorrectAnswer } = require('../quiz-grading');

// Mastery: the first time any run of up to WINDOW consecutive attempts
// holds NEEDED correct answers. Sticky: it never reverts.
const MASTERY_WINDOW = 4;
const MASTERY_NEEDED = 3;

// Availability rule, kept in one place so it can be relaxed later:
//   'all'  every prerequisite mastered (or none)
//   'any'  at least one prerequisite mastered (or none)
//   'none' everything is available
const UNLOCK_RULE = 'all';

// Flattens quiz sessions and practice rows into
// { conceptId: [{ correct, t, seq }] } sorted by time. Quiz answers left
// unanswered (selectedIndex null) are not attempts. Ungraded sessions
// (battle answers recorded one at a time) are graded on the fly with the
// same comparison quiz grading uses.
function collectAttempts(quizSessions, practiceRows) {
  const list = [];
  let seq = 0;
  for (const s of quizSessions || []) {
    const t = new Date(s.created_at).getTime() || 0;
    const qById = new Map((s.questions || []).map((q) => [q.id, q]));
    for (const a of Array.isArray(s.answers) ? s.answers : []) {
      if (!a || typeof a.selectedIndex !== 'number') continue;
      const q = qById.get(a.questionId);
      const concept = a.concept || (q && q.concept);
      if (!concept) continue;
      const correct = typeof a.correct === 'boolean' ? a.correct : !!(q && isCorrectAnswer(q, a.selectedIndex));
      list.push({ concept, correct, t, seq: seq++ });
    }
  }
  for (const r of practiceRows || []) {
    list.push({ concept: r.concept_id, correct: !!r.correct, t: new Date(r.created_at).getTime() || 0, seq: seq++ });
  }
  list.sort((a, b) => a.t - b.t || a.seq - b.seq);
  const by = {};
  for (const a of list) (by[a.concept] = by[a.concept] || []).push(a.correct);
  return by;
}

// history: booleans in time order. Returns the per-concept status.
function scanMastery(history) {
  const h = history || [];
  let masteredAt = null;
  for (let end = 1; end <= h.length && masteredAt === null; end++) {
    const window = h.slice(Math.max(0, end - MASTERY_WINDOW), end);
    if (window.filter(Boolean).length >= MASTERY_NEEDED) masteredAt = end;
  }
  const mastered = masteredAt !== null;
  const latest = h.slice(-MASTERY_WINDOW);
  const pips = Math.min(MASTERY_NEEDED, latest.filter(Boolean).length);
  const cracked = mastered && h.length >= 2 && !h[h.length - 1] && !h[h.length - 2];
  const state = h.length === 0 ? 'untouched' : mastered ? 'mastered' : 'in_progress';
  return { state, mastered, masteredAt, pips, cracked, attempts: h.length };
}

function isAvailable(concept, masteredSet, subjectLevel, rule = UNLOCK_RULE) {
  if (subjectLevel && subjectLevel !== 'algebra1') return true;
  const pre = concept.prerequisites || [];
  if (!pre.length || rule === 'none') return true;
  if (rule === 'any') return pre.some((p) => masteredSet.has(p));
  return pre.every((p) => masteredSet.has(p));
}

// Number of concepts that (transitively) depend on each concept.
function countDescendants(concepts) {
  const children = {};
  for (const c of concepts) for (const p of c.prerequisites) (children[p] = children[p] || []).push(c.id);
  const out = {};
  for (const c of concepts) {
    const seen = new Set();
    const stack = [...(children[c.id] || [])];
    while (stack.length) {
      const id = stack.pop();
      if (seen.has(id)) continue;
      seen.add(id);
      stack.push(...(children[id] || []));
    }
    out[c.id] = seen.size;
  }
  return out;
}

const chapterNum = (ch) => parseInt(String(ch).split('-')[1], 10) || 0;

// Among available, unmastered nodes: current chapter first, then most
// descendants, then earliest chapter, then id.
function pickRecommended(nodes, currentChapterId, descendants) {
  const pool = nodes.filter((n) => n.available && !n.mastered);
  if (!pool.length) return null;
  pool.sort((a, b) =>
    (b.chapterId === currentChapterId) - (a.chapterId === currentChapterId) ||
    descendants[b.id] - descendants[a.id] ||
    chapterNum(a.chapterId) - chapterNum(b.chapterId) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
  return pool[0].id;
}

// Builds the full tree payload served by GET /api/skilltree.
function buildTree({ concepts, hubs, hubOfChapter, attemptsByConcept, subjectLevel, currentChapterId }) {
  const status = {};
  for (const c of concepts) status[c.id] = scanMastery(attemptsByConcept[c.id]);
  const masteredSet = new Set(concepts.filter((c) => status[c.id].mastered).map((c) => c.id));
  const descendants = countDescendants(concepts);
  const nodes = concepts.map((c) => {
    const s = status[c.id];
    return {
      id: c.id,
      title: c.title,
      description: c.description,
      chapterId: c.chapterId,
      hub: hubOfChapter[c.chapterId],
      prerequisites: c.prerequisites,
      state: s.state,
      mastered: s.mastered,
      pips: s.pips,
      cracked: s.cracked,
      attempts: s.attempts,
      available: isAvailable(c, masteredSet, subjectLevel),
      recommended: false
    };
  });
  const rec = pickRecommended(nodes, currentChapterId, descendants);
  for (const n of nodes) n.recommended = n.id === rec;
  const hubTotals = hubs.map((h) => {
    const inHub = nodes.filter((n) => n.hub === h.id);
    return { id: h.id, mastered: inHub.filter((n) => n.mastered).length, total: inHub.length };
  });
  return {
    concepts: nodes,
    hubs: hubs.map((h) => ({ id: h.id, name: h.name, subtitle: h.subtitle, order: h.order, symbol: h.symbol, chapters: h.chapters })),
    totals: { mastered: masteredSet.size, total: nodes.length },
    hubTotals,
    recommended: rec
  };
}

module.exports = {
  UNLOCK_RULE, MASTERY_WINDOW, MASTERY_NEEDED,
  collectAttempts, scanMastery, isAvailable, countDescendants, pickRecommended, buildTree
};
