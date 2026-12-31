import test from 'node:test';
import assert from 'node:assert/strict';
import { createExplorer, audience } from '../dist/services/explore.service.js';
import { createExploreController } from '../dist/controller/explore.controller.js';

const channelId = 'UC' + 'x'.repeat(22);
const videoId = 'v'.repeat(11);
const video = {
  id: videoId,
  snippet: { publishedAt: '2025-01-01', title: 'A camera', channelId },
  statistics: { viewCount: '150' },
  contentDetails: { duration: 'PT2M' },
};
const channel = {
  id: channelId,
  snippet: { title: 'Creator' },
  statistics: { subscriberCount: '30', hiddenSubscriberCount: true },
  contentDetails: { relatedPlaylists: { uploads: 'UUtest' } },
};
test('guest discovery, hidden subscribers, uploads, top search and cache use official IDs', async () => {
  const calls = [];
  const service = createExplorer('example', async (url, init) => {
    assert.equal(init.headers['X-goog-api-key'], 'example');
    assert.ok(!url.searchParams.has('key'));
    calls.push(url);
    const path = url.pathname.split('/').at(-1);
    if (path === 'channels') return Response.json({ items: [channel] });
    if (path === 'search') return Response.json({ items: [{ id: { videoId } }] });
    if (path === 'playlistItems')
      return Response.json({ items: [{ contentDetails: { videoId } }], nextPageToken: 'page2' });
    return Response.json({ items: [video] });
  });
  const feed = await service.feed();
  assert.equal(feed.items[0].statistics.viewCount, 150);
  assert.equal(feed.items[0].snippet.channelId, channelId);
  const first = await service.find('');
  assert.equal(first.items[0].id, channelId);
  assert.equal(first.items[0].statistics.subscriberCount, null);
  await service.find('');
  assert.equal(calls.length, 2);
  assert.equal((await service.feed('camera')).items[0].id, videoId);
  assert.ok(
    calls.some((c) => c.searchParams.get('q') === 'camera' && c.searchParams.get('type') === 'video'),
  );
  assert.equal((await service.uploads(channelId, '', false)).next, 'page2');
  await service.uploads(channelId, 'page2', false);
  assert.ok(calls.some((c) => c.searchParams.get('pageToken') === 'page2'));
  assert.equal((await service.uploads(channelId, '', true)).videos[0].statistics.viewCount, 150);
  assert.ok(calls.some((c) => c.searchParams.get('order') === 'viewCount'));
});
test('request filter handles praise, repeated comments, spam and Hindi requests', () => {
  const rows = [
    'What an amazing video!',
    'Which camera?',
    'Which camera?',
    'Please show camera settings',
    'कैसे बनाओ',
    'Please visit https://example.com',
  ].map((text, i) => ({ text, likeCount: i }));
  const data = audience(rows);
  assert.equal(data.requests.length, 3);
  assert.deepEqual(data.topics, [['camera', 2]]);
});
const invoke = (handler, req) =>
  new Promise((resolve) =>
    handler(
      req,
      {
        status() {
          return this;
        },
        json: resolve,
      },
      resolve,
    ),
  );
test('script requests validate evidence from YouTube and use only the session user', async () => {
  const calls = [];
  const c = createExploreController({
    service: {
      video: async () => video,
      comments: async () => ({ comments: [{ videoId, id: 'real', text: 'What lens?' }] }),
    },
    enqueue: async (...args) => {
      calls.push(args);
      return { jobId: 'abc' };
    },
  });
  const req = {
    authUser: { id: 'self' },
    body: { videoId, userId: 'other', length: 'short', ids: ['forged'] },
  };
  assert.equal((await invoke(c.draft, req)).statusCode, 409);
  assert.equal(calls.length, 0);
  req.body.ids = ['real'];
  await invoke(c.draft, req);
  assert.equal(calls[0][0], 'self');
  assert.equal(calls[0][2].evidence[0].text, 'What lens?');
  await invoke(c.draft, { ...req, body: { length: 'short', topic: 'Studio lighting' } });
  assert.equal(calls[1][1], 'original');
  assert.deepEqual(calls[1][2].evidence, []);
});

test('discovery carries YouTube cursors through the API and preserves the array shape', async () => {
  const calls = [];
  const service = createExplorer('test', async (url) => {
    calls.push(url.searchParams.get('pageToken'));
    if (url.pathname.endsWith('channels')) return Response.json({ items: [channel] });
    return Response.json({ items: [video], nextPageToken: 'after' });
  });
  const c = createExploreController({ service });
  const first = await invoke(c.feed, { query: {} });
  assert.equal(first.next, 'after');
  assert.equal(first.data[0].id, videoId);
  const second = await invoke(c.find, { query: { page: first.next } });
  assert.equal(second.data[0].id, channelId);
  assert.deepEqual(calls, [null, 'after', null]);
  assert.equal((await invoke(c.feed, { query: { page: 'bad token' } })).statusCode, 400);
});

test('follow-ups verify selected comments against their original pages', async () => {
  const calls = [];
  const c = createExploreController({
    service: {
      video: async () => video,
      comments: async (_, token) => {
        calls.push(token);
        return {
          comments: [
            { id: token + '1', videoId, text: 'Original ' + token },
            { id: token + '2', videoId, text: 'Another' },
          ],
        };
      },
    },
    enqueue: async (_u, _feature, body) => body.evidence,
  });
  const req = {
    authUser: { id: 'owner' },
    body: { videoId, length: 'short', ids: ['1', 'b1', 'b2'], pages: ['', 'b', 'b'] },
  };
  const result = await invoke(c.draft, req);
  assert.deepEqual(calls, ['', 'b']);
  assert.equal(result.data[1].text, 'Original b');
  req.body.pages = ['', 'b', ''];
  assert.equal((await invoke(c.draft, req)).statusCode, 409);
  req.body.pages = [''];
  assert.equal((await invoke(c.draft, req)).statusCode, 400);
});

test('creator brief validates options, trims text and limits Short input to the source ID', async () => {
  const calls = [];
  const c = createExploreController({ service: {}, enqueue: async (...args) => calls.push(args) });
  const submit = (body) =>
    invoke(c.draft, { authUser: { id: 'self' }, body: { topic: 'Light', length: 'medium', ...body } });
  for (const brief of [
    null,
    [],
    { tone: 3 },
    { format: 'other' },
    { language: 'custom' },
    { audience: 'a'.repeat(161) },
    { action: {} },
  ])
    assert.equal((await submit({ brief })).statusCode, 400);
  const sourceScriptId = 'd'.repeat(24);
  assert.equal((await submit({ sourceScriptId })).statusCode, 400);
  assert.equal(calls.length, 0);
  await submit({
    brief: {
      audience: ' Beginners ',
      language: 'Hinglish',
      format: 'Tutorial',
      tone: 'Playful',
      extra: 'discard',
    },
  });
  assert.deepEqual(calls[0][2].brief, {
    audience: 'Beginners',
    language: 'Hinglish',
    format: 'Tutorial',
    tone: 'Playful',
    action: '',
  });
  await submit({ length: 'short', topic: '', sourceScriptId, content: 'forged' });
  assert.deepEqual(calls[1], ['self', 'original', { length: 'short', sourceScriptId }]);
});

test('production kit excludes narration and rejects missing or oversized notes', async () => {
  const { kitKeys, productionKit } = await import('../dist/services/production.service.js');
  const notes = Object.fromEntries(kitKeys.map((key) => [key, 'Test']));
  assert.deepEqual(productionKit({ ...notes, hook: 'Spoken' }), notes);
  assert.throws(() => productionKit({ ...notes, shots: ' ' }), { statusCode: 502 });
  assert.throws(() => productionKit({ ...notes, thumbnail: 'x'.repeat(121) }), { statusCode: 502 });
});

test('workshop bounds history and script, rejects conflicting sources and scopes jobs to the session', async () => {
  const calls = [];
  const c = createExploreController({ service: {}, enqueue: async (...args) => calls.push(args) });
  const edit = { text: ' Current version ', request: ' Add a twist ', history: ['Earlier message'] };
  const submit = (adaptation, extra = {}) =>
    invoke(c.draft, {
      authUser: { id: 'creator' },
      body: { length: 'short', topic: 'Film', adaptation, userId: 'other', ...extra },
    });
  for (const patch of [
    { text: '' },
    { text: 'x'.repeat(12001) },
    { request: 'a'.repeat(601) },
    { history: ['x', 'x', 'x', 'x', 'x'] },
    { history: [{}] },
    { history: null },
  ]) {
    assert.equal((await submit({ ...edit, ...patch })).statusCode, 400);
  }
  assert.equal((await submit(edit, { videoId })).statusCode, 400);
  assert.equal((await submit(edit, { sourceScriptId: 'd'.repeat(24) })).statusCode, 400);
  assert.equal(calls.length, 0);
  await submit(edit);
  const [owner, feature, job] = calls[0];
  assert.equal(owner, 'creator');
  assert.equal(feature, 'tailor');
  assert.equal(job.regenerate, true);
  assert.deepEqual(job.adaptation, {
    text: 'Current version',
    request: 'Add a twist',
    history: ['Earlier message'],
  });
});

test('production language applies to narration, assistant replies and publishing content', async () => {
  const { productionPrompt, languageDirection } = await import('../dist/services/production.service.js');
  const hindi = productionPrompt('medium', false, 'Hindi');
  const mixed = productionPrompt('short', true, 'Hinglish');
  assert.match(hindi, /Hindi in Devanagari/);
  assert.match(mixed, /Hinglish in Latin letters only/);
  assert.match(mixed, /production kit and any assistant reply/);
  assert.doesNotMatch(productionPrompt('short', false, 'English'), /Hinglish/);
  assert.match(languageDirection('Auto'), /Match the language/);
});
