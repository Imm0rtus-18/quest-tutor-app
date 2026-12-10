// End-to-end test of the teach_concept trigger through the REAL server.js
// /api/tutor route: Postgres is replaced by an in-memory fake, sessions by
// express-session's MemoryStore, and Gemini/Groq by a fake fetch. No
// network, no database.
//   node skilltree/test-teach.js
const assert = require('assert');
const Module = require('module');
const bcrypt = require('bcrypt');

// ── Fake database ────────────────────────────────────────────────────────
const db = {
  convs: [{ id: 1, user_id: 1, title: 'Old chat', concept_id: null }],
  messages: [],
  practice: [],
  xpUpdates: 0,
  quizInserts: 0,
  progressUpdates: 0
};
const hash = bcrypt.hashSync('pw', 4);
class FakePool {
  async query(sql, params = []) {
    if (/CREATE TABLE|ALTER TABLE|CREATE INDEX/.test(sql)) return { rows: [], rowCount: 0 };
    if (/FROM users WHERE username/.test(sql)) return { rows: [{ id: 1, username: 'tester', password_hash: hash }] };
    if (/^\s*UPDATE user_progress SET xp/.test(sql) || /SET xp =/.test(sql)) { db.xpUpdates++; return { rows: [{ xp: 18, level: 1 }] }; }
    if (/UPDATE user_progress/.test(sql)) { db.progressUpdates++; return { rows: [] }; }
    if (/FROM user_progress/.test(sql)) return { rows: [{ xp: 0, level: 1, subject_level: 'algebra1', current_topic_index: 0 }] };
    if (/INSERT INTO conversations/.test(sql)) {
      const c = { id: db.convs.length + 1, user_id: params[0], title: params[1], concept_id: null, created_at: new Date().toISOString() };
      db.convs.push(c);
      return { rows: [c] };
    }
    if (/SELECT id, concept_id FROM conversations/.test(sql)) {
      return { rows: db.convs.filter((c) => c.id === params[0] && c.user_id === params[1]) };
    }
    if (/UPDATE conversations SET concept_id/.test(sql)) {
      const [conceptId, title, id, userId] = params;
      const c = db.convs.find((x) => x.id === id && x.user_id === userId && x.concept_id === null);
      if (!c || db.messages.some((m) => m.conversation_id === id)) return { rows: [] };
      c.concept_id = conceptId; c.title = title;
      return { rows: [{ id: c.id, title: c.title }] };
    }
    if (/INSERT INTO messages/.test(sql)) { db.messages.push({ user_id: params[0], conversation_id: params[1], role: params[2], content: params[3] }); return { rows: [] }; }
    if (/INSERT INTO quiz_sessions/.test(sql)) { db.quizInserts++; return { rows: [{ id: 99 }] }; }
    if (/FROM quiz_sessions/.test(sql)) return { rows: [] };
    if (/INSERT INTO practice_attempts/.test(sql)) { db.practice.push({ user_id: params[0], concept_id: params[1], correct: true, created_at: new Date().toISOString() }); return { rows: [], rowCount: 1 }; }
    if (/FROM practice_attempts/.test(sql)) return { rows: db.practice.filter((r) => r.user_id === params[0]) };
    throw new Error('fake pool: unexpected query ' + sql.slice(0, 120));
  }
  on() {}
}

const realLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'pg') return { Pool: FakePool };
  if (request === 'connect-pg-simple') return (session) => class extends session.MemoryStore { constructor() { super(); } };
  return realLoad.apply(this, arguments);
};

// ── Fake Gemini / Groq ───────────────────────────────────────────────────
const calls = [];
let geminiMode = 'ok';      // 'ok' | 'overloaded' | 'adjust'
const realFetch = global.fetch;
global.fetch = async (url, opts) => {
  const u = String(url);
  const json = (status, body) => ({ ok: status < 400, status, json: async () => body });
  if (u.includes('generativelanguage.googleapis.com')) {
    const body = JSON.parse(opts.body);
    calls.push({ provider: 'gemini', body });
    if (geminiMode === 'overloaded') return json(429, { error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Quota exceeded' } });
    if (geminiMode === 'adjust' && !body.contents.some((c) => c.parts.some((p) => p.functionResponse))) {
      return json(200, { candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'adjust_lesson_progress', args: { direction: 'advance' } } }] } }] });
    }
    return json(200, { candidates: [{ content: { role: 'model', parts: [{ text: 'Here is **the idea**: $x + 2$ works like this. Try one!' }] } }] });
  }
  if (u.includes('api.groq.com')) {
    const body = JSON.parse(opts.body);
    calls.push({ provider: 'groq', body });
    return json(200, { choices: [{ message: { role: 'assistant', content: '**Groq** says: try 3 + 4.' } }] });
  }
  return realFetch(url, opts);
};

process.env.GEMINI_API_KEY = 'test-gemini';
process.env.GROQ_API_KEY = 'test-groq';
process.env.SESSION_SECRET = 'test-secret';
process.env.DATABASE_URL = 'postgres://fake';
const PORT = 5600 + Math.floor(Math.random() * 300);
process.env.PORT = String(PORT);
const origLog = console.log, origWarn = console.warn;
console.log = () => {}; console.warn = () => {};
require('../server.js');
const { toOpenAiTools } = require('../groq-tools');

// The session cookie is Secure; behind Render's proxy requests arrive with
// x-forwarded-proto: https (trust proxy is on), so the test sends it too.
const base = `http://127.0.0.1:${PORT}`;
let cookie = '';
async function api(method, path, body) {
  const res = await realFetch(base + path, {
    method, headers: { 'content-type': 'application/json', 'x-forwarded-proto': 'https', cookie }, body: body ? JSON.stringify(body) : undefined
  });
  const sc = res.headers.get('set-cookie');
  if (sc) cookie = sc.split(';')[0];
  return { status: res.status, body: await res.json().catch(() => ({})) };
}
const toolNamesGemini = (b) => (b.tools || []).flatMap((g) => g.functionDeclarations.map((f) => f.name));
const toolNamesGroq = (b) => (b.tools || []).map((t) => t.function.name);

const results = [];
async function run(name, fn) {
  try { await fn(); results.push({ test: name, result: 'PASS' }); } catch (err) { results.push({ test: name, result: 'FAIL: ' + err.message }); }
}

(async () => {
  for (let i = 0; i < 50; i++) { try { await realFetch(base + '/api/me'); break; } catch (e) { await new Promise((r) => setTimeout(r, 100)); } }
  console.log = origLog; console.warn = origWarn;
  assert.strictEqual((await api('POST', '/api/login', { username: 'tester', password: 'pw' })).status, 200);

  const newConv = async () => (await api('POST', '/api/conversations')).body.conversation.id;

  await run('locked concept is rejected (403) with no LLM call', async () => {
    const before = calls.length;
    const id = await newConv();
    const r = await api('POST', '/api/tutor', { messages: [], trigger: 'teach_concept', concept_id: 'two-step-equations', conversation_id: id });
    assert.strictEqual(r.status, 403, JSON.stringify(r.body));
    assert.strictEqual(calls.length, before);
    assert.strictEqual(db.convs.find((c) => c.id === id).concept_id, null);
  });

  await run('unknown concept is rejected (400)', async () => {
    const r = await api('POST', '/api/tutor', { messages: [], trigger: 'teach_concept', concept_id: 'not-a-concept', conversation_id: await newConv() });
    assert.strictEqual(r.status, 400);
  });

  let teachConv;
  await run('teach_concept (Gemini): focus, instruction, no adjust tool, trailing user turn, no XP', async () => {
    geminiMode = 'ok';
    teachConv = await newConv();
    const xp = db.xpUpdates;
    const r = await api('POST', '/api/tutor', {
      messages: [{ role: 'assistant', content: 'Earlier reply' }], trigger: 'teach_concept', concept_id: 'order-of-operations-pemdas', conversation_id: teachConv
    });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const call = calls[calls.length - 1];
    assert.strictEqual(call.provider, 'gemini');
    const sys = call.body.system_instruction.parts[0].text;
    assert.ok(sys.includes('"Order of operations"'), 'concept title in prompt');
    assert.ok(sys.includes('worked example'), 'teach instruction in prompt');
    assert.ok(!sys.includes("current lesson topic"), 'chapter focus note replaced');
    assert.ok(!toolNamesGemini(call.body).includes('adjust_lesson_progress'), 'adjust tool absent');
    assert.ok(toolNamesGemini(call.body).includes('search_youtube_video'), 'other tools kept');
    const last = call.body.contents[call.body.contents.length - 1];
    assert.strictEqual(last.role, 'user', 'contents end on a user turn');
    assert.strictEqual(db.xpUpdates, xp, 'no XP');
    assert.ok(!/\*\*|\$/.test(r.body.reply), 'markdown/LaTeX stripped');
    assert.deepStrictEqual(r.body.concept_conversation, { id: teachConv, title: 'Order of operations' });
    const conv = db.convs.find((c) => c.id === teachConv);
    assert.strictEqual(conv.concept_id, 'order-of-operations-pemdas');
  });

  await run('a different concept on the same conversation is refused (409)', async () => {
    const r = await api('POST', '/api/tutor', { messages: [], trigger: 'teach_concept', concept_id: 'variables-as-unknowns', conversation_id: teachConv });
    assert.strictEqual(r.status, 409);
  });

  await run('teach_concept on an old conversation with messages is refused (409)', async () => {
    db.messages.push({ user_id: 1, conversation_id: 1, role: 'user', content: 'hi' });
    const r = await api('POST', '/api/tutor', { messages: [], trigger: 'teach_concept', concept_id: 'variables-as-unknowns', conversation_id: 1 });
    assert.strictEqual(r.status, 409);
  });

  await run('later message in a concept conversation (Groq fallback): focus kept, adjust tool absent after translation', async () => {
    geminiMode = 'overloaded';
    const r = await api('POST', '/api/tutor', { messages: [{ role: 'user', content: 'Can you show another one?' }], conversation_id: teachConv });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const call = calls[calls.length - 1];
    assert.strictEqual(call.provider, 'groq');
    assert.ok(call.body.messages[0].content.includes('"Order of operations"'));
    const names = toolNamesGroq(call.body);
    assert.ok(!names.includes('adjust_lesson_progress'), 'adjust tool absent: ' + names);
    assert.ok(names.includes('search_youtube_video'));
    assert.ok(!r.body.reply.includes('**'));
  });

  await run('teach_concept through the Groq fallback ends on a user turn and earns no XP', async () => {
    geminiMode = 'overloaded';
    const id = await newConv();
    const xp = db.xpUpdates;
    const r = await api('POST', '/api/tutor', {
      messages: [{ role: 'assistant', content: 'Earlier reply' }], trigger: 'teach_concept', concept_id: 'absolute-value-basics', conversation_id: id
    });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const call = calls[calls.length - 1];
    assert.strictEqual(call.provider, 'groq');
    const msgs = call.body.messages;
    assert.strictEqual(msgs[msgs.length - 1].role, 'user');
    assert.ok(msgs[0].content.includes('worked example'));
    assert.ok(!toolNamesGroq(call.body).includes('adjust_lesson_progress'));
    assert.strictEqual(db.xpUpdates, xp);
  });

  await run('a model-issued adjust_lesson_progress call is ignored in a concept conversation', async () => {
    geminiMode = 'adjust';
    const quiz = db.quizInserts, prog = db.progressUpdates;
    const r = await api('POST', '/api/tutor', { messages: [{ role: 'user', content: 'ok next' }], conversation_id: teachConv });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual(r.body.topic_adjustment, null);
    assert.strictEqual(db.quizInserts, quiz);
    assert.strictEqual(db.progressUpdates, prog);
  });

  await run('regular conversations still offer adjust_lesson_progress', async () => {
    geminiMode = 'ok';
    const id = await newConv();
    const r = await api('POST', '/api/tutor', { messages: [{ role: 'user', content: 'hello' }], conversation_id: id });
    assert.strictEqual(r.status, 200);
    const call = calls[calls.length - 1];
    assert.ok(toolNamesGemini(call.body).includes('adjust_lesson_progress'));
    assert.ok(call.body.system_instruction.parts[0].text.includes('current lesson topic'));
  });

  await run('groq-tools translation of the filtered tool list', async () => {
    const { toolsWithoutLessonProgress } = require('./teach');
    const sample = [{ functionDeclarations: [{ name: 'a', description: 'x', parameters: { type: 'OBJECT', properties: {} } }, { name: 'adjust_lesson_progress', description: 'y', parameters: { type: 'OBJECT', properties: {} } }] }];
    assert.deepStrictEqual(toOpenAiTools(toolsWithoutLessonProgress(sample)).map((t) => t.function.name), ['a']);
  });

  await run('skill up dev command: no LLM call, no XP, masters available skills', async () => {
    const before = calls.length, xp = db.xpUpdates;
    db.practice.length = 0;
    const id = await newConv();
    const r = await api('POST', '/api/tutor', { messages: [{ role: 'user', content: 'Skill Up' }], conversation_id: id });
    assert.strictEqual(r.status, 200);
    assert.ok(/mastered 6 skills/.test(r.body.reply), r.body.reply);
    assert.strictEqual(calls.length, before);
    assert.strictEqual(db.xpUpdates, xp);
  });

  console.table(results);
  const failed = results.filter((r) => r.result !== 'PASS').length;
  console.log(`${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})();
