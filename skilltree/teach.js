// "Ask Nova to teach this" — pure helpers for the teach_concept trigger
// and for any later message in a conversation tied to a concept. Kept out
// of server.js so they can be unit-tested without a database.
//
// A concept conversation teaches just that concept and must never move
// chapter progress, so adjust_lesson_progress is not offered there.

const { CONCEPT_BY_ID } = require('../concepts');

const TEACH_TRIGGER = 'teach_concept';
const LESSON_PROGRESS_TOOL = 'adjust_lesson_progress';

const SKILLTREE_SCHEMA_SQL = `
  ALTER TABLE conversations ADD COLUMN IF NOT EXISTS concept_id TEXT;
`;

const TEACH_CONCEPT_INSTRUCTION =
  "The student opened this conversation from their skill tree to learn one specific skill. Don't say hello or introduce yourself. " +
  'Teach just this skill: give a short plain-language explanation, walk through one worked example, then ask the student to try one similar problem themselves.';

function conceptForConversation(conceptId) {
  return (conceptId && CONCEPT_BY_ID[conceptId]) || null;
}

// Replaces the chapter-topic focus note for concept conversations.
function buildConceptFocusNote(concept) {
  return `\n\nThis conversation is about one skill: "${concept.title}": ${concept.description} ` +
    'Keep the teaching focused on this skill rather than the wider chapter. ' +
    'Moving the student between chapters is not available in this conversation.';
}

// Tutor tools minus adjust_lesson_progress (same Gemini tool shape).
function toolsWithoutLessonProgress(tools) {
  return (tools || [])
    .map((group) => ({
      ...group,
      functionDeclarations: (group.functionDeclarations || []).filter((fd) => fd.name !== LESSON_PROGRESS_TOOL)
    }))
    .filter((group) => group.functionDeclarations.length);
}

// status: a skill-tree node for this student (or null). Returns null when
// the concept may be taught, else { status, error }.
function teachRejection(status) {
  if (!status) return { status: 400, error: 'Unknown skill.' };
  if (!status.available && !status.mastered) return { status: 403, error: 'That skill is still locked. Master what it needs first.' };
  return null;
}

module.exports = {
  TEACH_TRIGGER, LESSON_PROGRESS_TOOL, SKILLTREE_SCHEMA_SQL, TEACH_CONCEPT_INSTRUCTION,
  conceptForConversation, buildConceptFocusNote, toolsWithoutLessonProgress, teachRejection
};
