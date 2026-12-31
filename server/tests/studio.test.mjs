import test from 'node:test';
import assert from 'node:assert/strict';
import { rankIdeas } from '../dist/dao/studio.dao.js';
import { createStudioController } from '../dist/controller/studio.controller.js';
test('rank real evidence before hypotheses, cap ten', () => {
  const items = rankIdeas([
    { count: 100, hypothesis: true },
    ...Array.from({ length: 12 }, (_, count) => ({ count, hypothesis: false })),
  ]);
  assert.equal(items.length, 10);
  assert.equal(items[0].count, 11);
});
test('foreign idea updates use session identity and return 404', async () => {
  const c = createStudioController({ dao: { changeIdea: async (u) => (u === 'owner' ? {} : null) } });
  const error = await new Promise((resolve) =>
    c.update(
      {
        authUser: { id: 'other' },
        params: { id: 'a'.repeat(24) },
        body: { userId: 'owner', state: 'saved' },
      },
      {},
      resolve,
    ),
  );
  assert.equal(error.statusCode, 404);
});
import { createWriter } from '../dist/services/writing.service.js';
import { createWritingController } from '../dist/controller/studio.controller.js';
test('style and script generation isolate untrusted data, reject incomplete fields', async () => {
  const generate = createWriter({
    apiKey: 'test',
    model: 'mock',
    fetchImpl: async (_, init) => {
      const body = JSON.parse(init.body);
      assert.doesNotMatch(JSON.stringify(body.systemInstruction), /secret-sample/);
      assert.doesNotMatch(JSON.stringify(body.contents), /test@example/);
      return Response.json({ candidates: [{ content: { parts: [{ text: '{}' }] } }] });
    },
  });
  await assert.rejects(
    generate('write', { text: 'secret-sample test@example.com' }, ['hook'], 100),
    /Invalid writing/,
  );
});
test('draft, style and writing job queries always take identity from authentication', async () => {
  const mine = async (u) => (u === 'other' ? null : {});
  const c = createWritingController({ dao: { script: mine, profile: mine, task: mine, savedIdea: mine } });
  for (const handler of [c.script, c.profile, c.task, c.draft]) {
    const error = await new Promise((resolve) =>
      handler(
        {
          authUser: { id: 'other' },
          params: { id: 'a'.repeat(24) },
          body: { userId: 'owner', ideaId: 'a'.repeat(24), length: 'short' },
        },
        {},
        resolve,
      ),
    );
    assert.equal(error.statusCode, 404);
  }
});
import { citedAnswer, insufficient } from '../dist/dao/studio.dao.js';
import { createResearchController } from '../dist/controller/studio.controller.js';
test('unrecognized references cannot produce a chat answer', () => {
  assert.equal(citedAnswer('claim', '9', [{ id: 'x' }]).text, insufficient);
  assert.deepEqual(citedAnswer('claim', '0,9', [{ id: 'x' }]).sources, [{ id: 'x' }]);
});
test('foreign conversations, feedback and revisions are inaccessible', async () => {
  const mine = async (u) => (u === 'other' ? null : {});
  const c = createResearchController({
    dao: { script: mine, thread: mine, history: mine, clearThread: mine },
  });
  for (const handler of [c.history, c.send, c.remove, c.feedback, c.revisions]) {
    const error = await new Promise((resolve) =>
      handler(
        {
          authUser: { id: 'other' },
          params: { id: 'a'.repeat(24) },
          body: { userId: 'owner', question: 'test' },
        },
        {},
        resolve,
      ),
    );
    assert.equal(error.statusCode, 404);
  }
});
import { checkLimits } from '../dist/dao/account.dao.js';
import { createAccountController } from '../dist/controller/account.controller.js';
test('direct usage enforcement includes zero, daily, monthly and chat limits', () => {
  const counts = { daily: 2, monthly: 5, chat: 1 };
  for (const key of Object.keys(counts)) {
    assert.throws(
      () => checkLimits(counts, { daily: null, monthly: null, chat: null, [key]: counts[key] }, 'chat'),
      /limit/,
    );
  }
  assert.throws(
    () => checkLimits({ ...counts, daily: 0 }, { daily: 0, monthly: null, chat: null }, 'insights'),
    /limit/,
  );
});
test('password confirmation precedes deletion and ignores supplied owner ID', async () => {
  const events = [];
  const c = createAccountController({
    dao: {
      confirm: async (u) => {
        events.push(u);
        throw Error('invalid');
      },
    },
    cancel: async () => events.push('cancel'),
  });
  await new Promise((resolve) =>
    c.erase({ authUser: { id: 'other' }, body: { userId: 'owner' } }, {}, resolve),
  );
  assert.deepEqual(events, ['other']);
});

test('profile edits and bookmarks validate the payload and use the authenticated account', async () => {
  const calls = [];
  const record = async (...args) => {
    calls.push(args);
    return {};
  };
  const c = createAccountController({ dao: { rename: record, bookmark: record } });
  const invoke = (fn, body) =>
    new Promise((resolve, reject) =>
      fn(
        { authUser: { id: 'owner' }, body: { userId: 'other', ...body } },
        {
          status() {
            return this;
          },
          json: resolve,
        },
        reject,
      ),
    );
  await invoke(c.rename, { name: ' Pilot ', bio: 'Creator', niche: 'Video', email: 'other@example.test' });
  await invoke(c.bookmark, { id: 'abcdefghijk', save: true });
  await assert.rejects(invoke(c.rename, { name: 'Pilot', bio: 'x'.repeat(401) }), /length/);
  await assert.rejects(invoke(c.bookmark, { id: 'invalid', save: true }), /bookmark/);
  await assert.rejects(invoke(c.bookmark, { id: 'abcdefghijk', save: 'false' }), /bookmark/);
  assert.deepEqual(calls, [
    ['owner', 'Pilot', 'Creator', 'Video'],
    ['owner', 'abcdefghijk', true],
  ]);
});
