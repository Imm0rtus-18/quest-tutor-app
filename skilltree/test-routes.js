// End-to-end test of GET /api/skilltree and the "skill up" dev command
// over real HTTP, with an in-memory fake of the tables they read.
//   node skilltree/test-routes.js
const assert = require('assert');
const express = require('express');
const { mountSkilltree } = require('./routes');
const { CURRICULUM } = require('../curriculum');

let progress = { subject_level: 'algebra1', current_topic_index: 1 };
const practiceRows = [];
const quizRows = [{
  created_at: '2026-01-01T00:00:00Z',
  questions: [{ id: 'q1', concept: 'absolute-value-basics', correctIndex: 0 }, { id: 'q2', concept: 'absolute-value-basics', correctIndex: 0 }, { id: 'q3', concept: 'absolute-value-basics', correctIndex: 0 }],
  answers: [{ questionId: 'q1', selectedIndex: 0, correct: true, concept: 'absolute-value-basics' }, { questionId: 'q2', selectedIndex: 0, correct: true, concept: 'absolute-value-basics' }, { questionId: 'q3', selectedIndex: 0, correct: true, concept: 'absolute-value-basics' }]
}];
const fakePool = {
  async query(sql, params) {
    if (/FROM user_progress/.test(sql)) return { rows: [progress] };
    if (/FROM quiz_sessions/.test(sql)) return { rows: params[0] === 1 ? quizRows : [] };
    if (/FROM practice_attempts/.test(sql)) return { rows: practiceRows.filter((r) => r.user_id === params[0]) };
    if (/INSERT INTO practice_attempts/.test(sql)) {
      assert.ok(/'dev'/.test(sql), 'skill up rows must be mode dev');
      practiceRows.push({ user_id: params[0], mode: 'dev', concept_id: params[1], correct: true, nonce: params[2], created_at: new Date().toISOString() });
      return { rowCount: 1, rows: [] };
    }
    throw new Error('unexpected query ' + sql);
  }
};

const app = express();
app.use(express.json());
app.use((req, res, next) => { const u = Number(req.headers['x-test-user'] || 0); req.session = u ? { userId: u } : {}; next(); });
const requireAuth = (req, res, next) => (req.session.userId ? next() : res.status(401).json({ error: 'Not authenticated.' }));
const tree = mountSkilltree(app, { pool: fakePool, requireAuth, curriculum: CURRICULUM });

const results = [];
async function run(name, fn) {
  try { await fn(); results.push({ test: name, result: 'PASS' }); } catch (err) { results.push({ test: name, result: 'FAIL: ' + err.message }); }
}

(async () => {
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const get = async (user) => { const r = await fetch(base + '/api/skilltree', { headers: user ? { 'x-test-user': String(user) } : {} }); return { status: r.status, body: await r.json() }; };

  await run('login required', async () => assert.strictEqual((await get(0)).status, 401));
  await run('payload shape', async () => {
    const { status, body } = await get(1);
    assert.strictEqual(status, 200);
    assert.strictEqual(body.concepts.length, 120);
    assert.strictEqual(body.hubs.length, 7);
    assert.strictEqual(body.hubTotals.length, 7);
    const n = body.concepts[0];
    for (const k of ['id', 'hub', 'title', 'description', 'prerequisites', 'state', 'pips', 'cracked', 'available', 'recommended']) assert.ok(k in n, 'missing ' + k);
    assert.strictEqual(body.concepts.filter((c) => c.recommended).length, 1);
  });
  await run('quiz answers count toward mastery', async () => {
    const { body } = await get(1);
    const n = body.concepts.find((c) => c.id === 'absolute-value-basics');
    assert.strictEqual(n.state, 'mastered');
    assert.strictEqual(body.totals.mastered, 1);
    assert.ok(body.concepts.find((c) => c.id === 'adding-signed-numbers').available, 'dependent unlocked');
  });
  await run('recommended prefers current chapter (algebra1-02)', async () => {
    const { body } = await get(1);
    assert.strictEqual(body.concepts.find((c) => c.recommended).chapterId, 'algebra1-02');
  });
  await run('skill up masters exactly the available unmastered set', async () => {
    const before = (await get(1)).body;
    const targets = before.concepts.filter((c) => c.available && !c.mastered).map((c) => c.id);
    const reply = await tree.skillUp(1);
    assert.ok(reply.includes(String(targets.length)), reply);
    assert.strictEqual(practiceRows.length, targets.length * 3);
    const after = (await get(1)).body;
    for (const id of targets) assert.strictEqual(after.concepts.find((c) => c.id === id).state, 'mastered');
    assert.strictEqual(after.totals.mastered, before.totals.mastered + targets.length);
    assert.ok(after.concepts.filter((c) => c.available && !c.mastered).length > 0, 'new concepts unlocked');
  });
  await run('skill up command matching', async () => {
    assert.ok(tree.isSkillUpCommand('Skill Up'));
    assert.ok(tree.isSkillUpCommand('  skill up '));
    assert.ok(!tree.isSkillUpCommand('skill up please'));
  });
  await run('other users unaffected', async () => {
    assert.strictEqual((await get(2)).body.totals.mastered, 0);
  });
  await run('subject_level above algebra1 unlocks everything', async () => {
    progress = { subject_level: 'algebra2', current_topic_index: 0 };
    assert.strictEqual((await get(2)).body.concepts.filter((c) => c.available).length, 120);
    progress = { subject_level: 'algebra1', current_topic_index: 1 };
  });
  await run('conceptStatus rejects unknown ids', async () => {
    assert.strictEqual(await tree.conceptStatus(1, 'nope'), null);
    assert.strictEqual((await tree.conceptStatus(2, 'two-step-equations')).available, false);
  });

  server.close();
  console.table(results);
  const failed = results.filter((r) => r.result !== 'PASS').length;
  console.log(`${results.length - failed}/${results.length} passed`);
  if (failed) process.exit(1);
})();
