// Skill-tree API. Mounted from server.js via mountSkilltree().
//
// Principle: code decides mastery and unlocks; the LLM never judges either.
// Every request re-reads the student's state from the database.

const crypto = require('crypto');
const { CONCEPTS, CONCEPT_BY_ID } = require('../concepts');
const { HUBS, HUB_OF_CHAPTER } = require('../hubs');
const { collectAttempts, buildTree } = require('./state');
const { FLAVOR } = require('./flavor');
const { CONCEPT_CHAPTER: PRACTICABLE } = require('../practice/generators');

const DEV_ATTEMPTS_PER_CONCEPT = 3;

function mountSkilltree(app, { pool, requireAuth, curriculum, symbols = {} }) {
  const hubSymbol = Object.fromEntries(HUBS.map((h) => [h.id, h.symbol]));
  async function loadTree(userId) {
    const { rows: prog } = await pool.query(
      'SELECT subject_level, current_topic_index FROM user_progress WHERE user_id = $1', [userId]
    );
    const p = prog[0] || {};
    const topics = curriculum[p.subject_level] || [];
    const currentChapterId = (topics[p.current_topic_index || 0] || {}).id || null;
    const { rows: quizRows } = await pool.query(
      'SELECT created_at, questions, answers FROM quiz_sessions WHERE user_id = $1 ORDER BY created_at, id', [userId]
    );
    const { rows: practiceRows } = await pool.query(
      'SELECT concept_id, correct, created_at FROM practice_attempts WHERE user_id = $1 ORDER BY created_at, id', [userId]
    );
    const tree = buildTree({
      concepts: CONCEPTS,
      hubs: HUBS,
      hubOfChapter: HUB_OF_CHAPTER,
      attemptsByConcept: collectAttempts(quizRows, practiceRows),
      subjectLevel: p.subject_level || null,
      currentChapterId
    });
    // Topic symbol from the Knowledge Map where one exists, else the hub's.
    // Cosmetic codename/perk, and whether the Practice view has a
    // generator for this concept (the drawer hides "Practice this" if not).
    for (const n of tree.concepts) {
      n.symbol = symbols[n.chapterId] || hubSymbol[n.hub];
      [n.codename, n.perk] = FLAVOR[n.id] || [n.title, ''];
      n.practicable = !!PRACTICABLE[n.id];
    }
    return tree;
  }

  app.get('/api/skilltree', requireAuth, async (req, res) => {
    try {
      res.json(await loadTree(req.session.userId));
    } catch (err) {
      console.error('Skill tree error:', err);
      res.status(500).json({ error: 'Could not load the skill tree.' });
    }
  });

  // Dev command "skill up": 3 synthetic correct 'dev' attempts for every
  // currently available, unmastered concept. Returns the reply text.
  async function skillUp(userId) {
    const tree = await loadTree(userId);
    const targets = tree.concepts.filter((n) => n.available && !n.mastered);
    for (const n of targets) {
      for (let i = 0; i < DEV_ATTEMPTS_PER_CONCEPT; i++) {
        await pool.query(
          `INSERT INTO practice_attempts (user_id, mode, concept_id, correct, nonce)
           VALUES ($1, 'dev', $2, TRUE, $3)`,
          [userId, n.id, 'dev-' + crypto.randomUUID()]
        );
      }
    }
    return targets.length
      ? `Skill up (dev): mastered ${targets.length} skill${targets.length === 1 ? '' : 's'}. Open the skill tree to see what unlocked.`
      : 'Skill up (dev): nothing left to master right now.';
  }

  // Locked concepts can't be taught from the tree; the server checks the
  // student's real state rather than trusting the client.
  async function conceptStatus(userId, conceptId) {
    if (!CONCEPT_BY_ID[conceptId]) return null;
    const tree = await loadTree(userId);
    return tree.concepts.find((n) => n.id === conceptId) || null;
  }

  return { loadTree, skillUp, conceptStatus, isSkillUpCommand: (text) => typeof text === 'string' && text.trim().toLowerCase() === 'skill up' };
}

module.exports = { mountSkilltree };
