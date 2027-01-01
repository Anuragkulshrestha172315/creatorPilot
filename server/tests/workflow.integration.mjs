// Run after building the server, with disposable loopback MongoDB (replica set) and Redis.
// No .env is loaded. Replace fetch before importing any provider or starting workers.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
const http = globalThis.fetch;
const channelId = 'UC' + 'a'.repeat(22);
const publishedAt = '2026-10-01T00:00:00Z';
const titles = [
  'How to light a small room with one lamp',
  'A pocket guide to street photography',
  'Finding your first camera angle',
  'The sound of a quiet studio',
  'Making a travel film in one day',
  'A portrait with natural light',
  'Choosing a lens for close-ups',
  'Editing a documentary at home',
];
const videos = titles.map((title, i) => ({
  id: 'studiofilm' + i,
  snippet: {
    title,
    channelTitle: 'Frame Studies',
    channelId,
    publishedAt,
    thumbnails: { medium: { url: 'https://i.ytimg.com/vi/studiofilm' + i + '/mqdefault.jpg' } },
  },
  statistics: { viewCount: String(7800 + i * 4021), commentCount: '6' },
  contentDetails: { duration: 'PT6M35S' },
}));
const comments = [
  'Can you show the lamp position?',
  'Where do you place the light?',
  'How far away is the lamp?',
  'How do you soften the light?',
  'Could you show a diffuser?',
  'Can I use a sheet for diffusion?',
];
async function provider(url, options) {
  const { pathname, hostname } = new URL(url);
  if (hostname === 'generativelanguage.googleapis.com') {
    const body = JSON.parse(options.body);
    const data = JSON.parse(body.contents[0].parts[0].text);
    const response = data.comments
      ? {
          items: ['Where should the lamp go?', 'How can I soften the light?'].map((title, i) => ({
            kind: 'question',
            title,
            summary: i ? 'Viewers want a simple diffuser.' : 'Viewers ask about distance and angle.',
            supportingCommentIds: data.comments.slice(i * 3, i * 3 + 3).map((c) => c.id),
            answeredInTranscript: false,
            inference: false,
          })),
        }
      : {
          title: 'One lamp, three angles',
          hook: 'Start with a lamp and a blank wall.',
          sections: 'Move the lamp to your left. Watch the shadows change. '.repeat(9),
          closing: 'Which angle do you prefer?',
          outline: 'Compare three angles',
          alternateHook: 'Look at this shadow.',
          titles: 'Three quick setups',
          thumbnail: 'Before and after',
          shots: 'Wide shot of the room',
          description: 'A lighting demonstration',
          pinnedComment: 'What should we try next?',
        };
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(response) }] } }] });
  }
  if (hostname !== 'www.googleapis.com') throw Error('Unexpected provider');
  const routes = {
    channels: [
      {
        id: channelId,
        snippet: { title: 'Frame Studies', publishedAt },
        statistics: { videoCount: '8' },
        contentDetails: { relatedPlaylists: { uploads: 'UU' + 'a'.repeat(22) } },
      },
    ],
    playlistItems: videos.map((v) => ({ snippet: { resourceId: { videoId: v.id } } })),
    videos,
    commentThreads: comments.map((textOriginal, i) => ({
      snippet: { topLevelComment: { id: 'response' + i, snippet: { textOriginal, publishedAt } } },
    })),
  };
  const items = routes[pathname.split('/').pop()];
  if (!items) throw Error('Unexpected endpoint');
  return Response.json({ items });
}
export async function fixture(run) {
  const name = 'workflow_' + randomUUID().replaceAll('-', '');
  Object.assign(process.env, {
    NODE_ENV: 'test',
    CLIENT_URL: 'http://127.0.0.1:5198',
    MONGODB_URI: 'mongodb://127.0.0.1:27029/' + name + '?directConnection=true',
    REDIS_URL: 'redis://127.0.0.1:6398',
    YOUTUBE_API_KEY: 'fixture',
    GEMINI_API_KEY: 'fixture',
  });
  globalThis.fetch = provider;
  const { app } = await import('../dist/app.js');
  const { connectDatabase } = await import('../dist/config/db.js');
  await connectDatabase();
  const login = { email: 'test@creator.example', password: randomUUID() + 'Aa1' };
  const server = app.listen(5098, '127.0.0.1');
  try {
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
    await mongoose.models.User.create({ ...login, name: 'Asha Kumar', emailVerified: true });
    await run(login);
  } finally {
    server.close();
    if (mongoose.connection.name === name) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
}
async function test(login) {
  let token;
  async function request(path, method = 'GET', body, expected) {
    const response = await http('http://127.0.0.1:5098/api/v1/' + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: JSON.stringify(body),
    });
    const payload = await response.json();
    assert.ok(
      expected ? response.status === expected : response.ok,
      path + ' ' + response.status + ' ' + payload.message,
    );
    return payload.data;
  }
  async function waitFor(path) {
    for (let i = 0; i < 30; i++) {
      const data = await request(path);
      if (data.status === 'completed') return data;
      assert.ok(
        ['running', 'queued', 'importing'].includes(data.status),
        data.failureMessage || data.message || path,
      );
      await new Promise((r) => setTimeout(r, 400));
    }
    throw Error('Timed out ' + path);
  }
  token = (await request('auth/login', 'POST', login)).accessToken;
  const ownerToken = token;
  const other = { email: 'another@creator.example', password: randomUUID() + 'Aa1' };
  const otherUser = await mongoose.models.User.create({
    ...other,
    name: 'Another creator',
    emailVerified: true,
  });
  const title = 'My first video';
  await request('scripts/manual', 'POST', { title, content: '   ' }, 400);
  const manual = await request(
    'scripts/manual',
    'POST',
    { title, content: 'Private first take', userId: otherUser.id },
    201,
  );
  const manualPath = 'scripts/' + manual.scriptId;
  await request(manualPath, 'PATCH', { content: 'Private second take' });
  const generated = await request('explore/scripts', 'POST', { topic: title, length: 'medium' });
  const taskPath = 'writing-jobs/' + generated.jobId;
  const aiPath = 'scripts/' + (await waitFor(taskPath)).result.scriptId;
  assert.equal((await request('scripts')).length, 2);
  token = (await request('auth/login', 'POST', other)).accessToken;
  assert.deepEqual(await request('scripts'), []);
  await request(taskPath, 'GET', undefined, 404);
  for (const path of [manualPath, aiPath]) {
    await request(path, 'GET', undefined, 404);
    await request(path + '/revisions', 'GET', undefined, 404);
    await request(path, 'PATCH', { content: 'Not my script' }, 404);
    await request(path, 'DELETE', undefined, 404);
  }
  token = ownerToken;
  assert.equal((await request(manualPath)).content, 'Private second take');
  assert.equal((await request(manualPath + '/revisions')).length, 1);
  assert.ok((await request(aiPath)).content);
  console.log('Two-account topic draft isolation passed');
  assert.equal((await request('channel')).connected, false);
  await request('channel', 'POST', { url: 'https://youtube.com/@framestudies' });
  const videoId = (await request('channel/videos')).videos[0].id;
  const base = 'channel/videos/' + videoId;
  await request(base + '/comments/import', 'POST');
  assert.equal((await waitFor(base + '/comments/status')).totalComments, 6);
  await request(base + '/insights/analyze', 'POST');
  assert.equal((await waitFor(base + '/insights')).items[0].supportingComments.length, 3);
  const q = '?videoId=' + videoId;
  const [idea, second] = (await request('ideas/generate' + q, 'POST')).ideas;
  await request('ideas/' + second._id, 'PATCH', { state: 'dismissed' });
  await request('ideas/' + idea._id, 'PATCH', { state: 'saved' });
  const saved = (await request('ideas' + q)).ideas;
  assert.equal(saved.length, 1);
  assert.equal(saved[0].state, 'saved');
  assert.equal((await request('ideas?videoId=unrelated01')).ideas.length, 0);
  await request('ideas?videoId=invalid', 'GET', undefined, 400);
  const job = await request('scripts', 'POST', {
    ideaId: idea._id,
    brief: { language: 'Hinglish' },
    length: 'medium',
  });
  const result = await waitFor('writing-jobs/' + job.jobId);
  const path = 'scripts/' + result.result.scriptId;
  const script = await request(path);
  assert.equal(script.ideaId, idea._id);
  assert.equal(script.brief.language, 'Hinglish');
  assert.equal(script.evidence[1].videoId, videoId);
  assert.match(script.content, /blank wall/);
  await request(path, 'PATCH', { content: 'Ready to record.' });
  assert.equal((await request(path)).content, 'Ready to record.');
  await mongoose.models.Channel.updateOne({}, { fetchedAt: new Date(0) });
  await request(base + '/comments/status', 'GET', undefined, 409);
  console.log('Signed-in creator workflow passed');
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  fixture(test).then(
    () => process.exit(0),
    (e) => {
      console.error(e.message);
      process.exit(1);
    },
  );
}
