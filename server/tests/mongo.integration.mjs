import { googleAccount, findByEmailForLogin } from '../dist/dao/user.dao.js';
// Deliberately accepts no external URI. Only a generated local database is used.
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import * as dao from '../dist/dao/studio.dao.js';
import * as account from '../dist/dao/account.dao.js';
import * as billing from '../dist/dao/billing.dao.js';
import '../dist/dao/channel.dao.js';
import { ensureCommentImportIndexes } from '../dist/config/commentImportIndexes.js';

test('isolated creator workflow, concurrency, entitlement, deletion and separation', async (t) => {
  const name = 'pilot_test_' + randomUUID().replaceAll('-', '');
  await mongoose.connect('mongodb://127.0.0.1:27029/' + name + '?directConnection=true', {
    serverSelectionTimeoutMS: 5000,
  });
  t.after(async () => {
    try {
      if (mongoose.connection.name === name) await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });
  const models = mongoose.models;
  await Promise.all(Object.values(models).map((m) => m.init()));
  await ensureCommentImportIndexes();
  const user = await models.User.create({
    name: 'Creator',
    email: 'creator@example.test',
    password: 'testpass123',
    emailVerified: true,
  });
  const userId = String(user._id);
  const identity = { email: user.email, googleId: 'fixture', name: 'Creator', authoritative: true };
  await assert.rejects(googleAccount({ ...identity, authoritative: false }));
  assert.equal((await googleAccount(identity)).user.id, userId);
  assert.equal((await googleAccount(identity)).user.id, userId);
  assert.ok((await findByEmailForLogin(identity.email)).passwordHash);
  assert.equal(await models.User.countDocuments({ email: identity.email }), 1);
  await assert.rejects(googleAccount({ ...identity, googleId: 'different' }));
  const other = String(new mongoose.Types.ObjectId());
  const videoId = 'abcdefghijk';
  const recording = { wpm: 160, size: 40, speed: 60, mirror: true };
  const writing = {
    length: 'medium',
    followLanguage: false,
    brief: {
      language: 'Hinglish',
      format: 'Story',
      tone: 'Playful',
      audience: 'Creators',
      action: 'Subscribe',
      opening: 'Show the result',
      notes: 'Use brief examples',
    },
  };
  const discovery = { ideas: false, subscriptions: true, sort: 'views', duration: 'any' };
  await Promise.all([
    account.updatePreferences(userId, { recording }),
    account.updatePreferences(userId, { writing }),
    account.updatePreferences(userId, { discovery }),
  ]);
  assert.equal(await account.updatePreferences(other, { recording }), null);
  await account.rename(userId, 'Pilot', 'Creator bio', 'Science');
  await account.rename(userId, 'New Pilot');
  assert.equal((await account.profile(userId)).bio, 'Creator bio');
  assert.deepEqual((await account.profile(userId)).preferences, { writing, recording, discovery });
  assert.deepEqual((await account.exportAccount(userId)).user.preferences, { writing, recording, discovery });
  await Promise.all([account.bookmark(userId, videoId, true), account.bookmark(userId, videoId, true)]);
  assert.deepEqual((await account.profile(userId)).saved, [videoId]);
  assert.deepEqual((await account.exportAccount(userId)).user.saved, [videoId]);
  await account.bookmark(userId, videoId, false);
  assert.deepEqual((await account.profile(userId)).saved, []);
  const now = new Date();
  const ref = { userId: user._id, videoId };
  await models.Channel.collection.insertOne({ userId: user._id, fetchedAt: now, channelId: 'example' });
  await models.Video.collection.insertOne({
    ...ref,
    hasTranscript: true,
    transcript: { source: 'manual', updatedAt: now, text: 'I use a camera.' },
    snippet: { title: 'Equipment' },
  });
  await models.CommentImport.create({ ...ref, status: 'completed', lastAttemptAt: now, fetchedAt: now });
  await models.Comment.create({
    ...ref,
    commentId: 'c1',
    authorDisplayName: 'anon',
    text: 'Which microphone?',
    publishedAt: now,
  });
  const sourceExpiry = new Date(Date.now() + 3600000);
  await models.Insight.create({
    expiresAt: sourceExpiry,
    ...ref,
    status: 'completed',
    sourceVersion: '1',
    items: [
      {
        kind: 'question',
        title: 'Which microphone?',
        count: 100,
        supportingCommentIds: ['c1', 'c1', 'invalid'],
      },
    ],
  });
  const {
    ideas: [idea],
    questions,
  } = await dao.ideas(userId, true);
  assert.equal(idea.count, 1);
  assert.equal(+idea.expiresAt, +sourceExpiry);
  assert.equal(questions.length, 1);
  assert.equal(await dao.changeIdea(other, idea._id, 'saved'), null);
  await dao.changeIdea(userId, idea._id, 'saved');
  assert.equal((await dao.ideas(userId, true)).ideas[0].state, 'saved');
  async function run(feature, input) {
    const record = await dao.newTask(userId, feature, input);
    await dao.processTask(userId, record.id, 'mock', async (_, data, keys) =>
      Object.fromEntries(keys.map((k) => [k, k === 'ids' ? '0' : 'Test ' + k])),
    );
    assert.equal(await dao.task(other, record.id), null);
    return (await dao.task(userId, record.id)).result;
  }
  const review = await run('review', {
    title: 'Video',
    description: 'Setup',
    sources: [{ id: 'c1', text: 'Which microphone?' }],
  });
  assert.equal(review.ids, 'c1');
  const original = { title: 'Understanding studio light', length: 'medium', evidence: [] };
  const workshop = {
    ...original,
    regenerate: true,
    adaptation: { text: 'Edited manually', request: 'Add a twist', history: ['Make it playful'] },
  };
  const turn = await dao.newTask(userId, 'tailor', workshop);
  await dao.processTask(userId, turn.id, 'mock', async (_, data, keys) => {
    assert.equal(data.narration, workshop.adaptation.text);
    assert.equal(data.request, workshop.adaptation.request);
    assert.deepEqual(data.history, workshop.adaptation.history);
    return Object.fromEntries(keys.map((k) => [k, 'Workshop ' + k]));
  });
  const result = (await dao.task(userId, turn.id)).result;
  assert.equal(result.reply, 'Workshop reply');
  assert.equal(result.content, (await dao.script(userId, result.scriptId)).content);
  assert.equal((await dao.script(userId, result.scriptId)).kit.thumbnail, 'Workshop thumbnail');
  assert.equal(await dao.task(other, turn.id), null);
  assert.equal(await dao.script(other, result.scriptId), null);
  const rewrite = await run('tailor', workshop);
  assert.notEqual(String(rewrite.scriptId), String(result.scriptId));
  await dao.removeScript(userId, String(result.scriptId));
  assert.equal((await dao.task(userId, turn.id)).status, 'failed');
  const first = await run('original', original);
  const second = await run('original', original);
  assert.equal(String(first.scriptId), String(second.scriptId));
  const sequel = await run('followup', {
    ...original,
    evidence: [{ type: 'comment', id: 'c1', videoId, text: 'Which microphone?' }],
  });
  assert.notEqual(String(first.scriptId), String(sequel.scriptId));
  assert.equal((await dao.script(userId, sequel.scriptId)).evidence[0].id, 'c1');
  assert.equal(await dao.script(other, sequel.scriptId), null);
  const direction = { ...original, brief: { language: 'Hindi', tone: 'Playful' } };
  const directed = await run('original', direction);
  assert.notEqual(String(directed.scriptId), String(first.scriptId));
  assert.equal(String((await run('original', direction)).scriptId), String(directed.scriptId));
  const draft = await dao.script(userId, directed.scriptId);
  assert.equal(draft.content, 'Test hook\n\nTest sections\n\nTest closing');
  assert.equal(draft.kit.shots, 'Test shots');
  assert.equal(draft.brief.language, 'Hindi');
  const sourceScriptId = String(sequel.scriptId);
  const shorts = { sourceScriptId, length: 'short' };
  const unauthorized = await dao.newTask(other, 'original', shorts);
  await assert.rejects(
    dao.processTask(other, unauthorized.id, 'mock', async () => assert.fail()),
    { statusCode: 404 },
  );
  const remixed = await run('original', shorts);
  const short = await dao.script(userId, remixed.scriptId);
  assert.equal(String(short.sourceScriptId), sourceScriptId);
  assert.equal(short.evidence[0].id, 'c1');
  assert.equal(+short.expiresAt, +(await dao.script(userId, sourceScriptId)).expiresAt);
  assert.equal(String((await run('original', shorts)).scriptId), String(short._id));
  await dao.saveScript(userId, sourceScriptId, 'New version');
  assert.notEqual(String((await run('original', shorts)).scriptId), String(short._id));
  assert.equal((await dao.script(userId, sourceScriptId)).content, 'New version');
  await run('style', { videoIds: [videoId], text: '' });
  assert.equal((await dao.profile(userId)).profile.fields.tone, 'Test tone');
  const args = { ideaId: String(idea._id), length: 'short' };
  const { scriptId } = await run('draft', args);
  assert.equal(String((await run('draft', args)).scriptId), String(scriptId));
  assert.equal(await dao.script(other, scriptId), null);
  assert.equal(+(await dao.script(userId, scriptId)).expiresAt, +sourceExpiry);
  for (let i = 0; i < 23; i++) await dao.saveScript(userId, scriptId, 'Revision ' + i);
  assert.equal((await dao.revisions(userId, scriptId)).length, 20);
  assert.equal((await dao.revisions(other, scriptId)).length, 0);
  assert.equal((await run('feedback', { scriptId: String(scriptId) })).hook, 'Test hook');
  const thread = await dao.startThread(userId, 'Questions');
  await run('chat', { threadId: thread.id, question: 'microphone' });
  assert.equal((await dao.history(userId, thread.id))[1].sources[0].id, 'c1');
  assert.equal(await dao.history(other, thread.id), null);
  process.env.DAILY_LIMIT = '1';
  const attempts = await Promise.allSettled([
    account.reserve(userId, 'chat', 'mock'),
    account.reserve(userId, 'chat', 'mock'),
  ]);
  assert.equal(attempts.filter((x) => x.status === 'fulfilled').length, 1);
  assert.equal(attempts.find((x) => x.status === 'rejected').reason.statusCode, 429);
  await billing.subscribe(userId, 'monthly', async () => 'sub_test');
  const event = {
    providerId: 'sub_test',
    eventTime: 1,
    status: 'active',
    currentPeriodEnd: new Date(Date.now() + 60000),
  };
  await billing.recordEvent('evt', event);
  assert.equal((await billing.recordEvent('evt', event)).duplicate, true);
  process.env.MONTHLY_DAILY_LIMIT = '2';
  assert.equal((await account.usage(userId)).limits.daily, 2);
  await billing.recordEvent('halt', { ...event, eventTime: 2, status: 'halted' });
  assert.equal((await account.usage(userId)).limits.daily, 1);
  const exported = JSON.stringify(await account.exportAccount(userId));
  assert.doesNotMatch(exported, /password|tokenHash|encryptedRefreshToken|testpass123/i);
  assert.match(exported, /Revision 22/);
  await models.ChatThread.create({ userId: other, title: 'Other' });
  await account.erase(userId, await account.confirm(userId, 'testpass123'));
  for (const model of Object.values(models))
    if (model.schema.path('userId')) assert.equal(await model.countDocuments({ userId }), 0, model.modelName);
  assert.equal((await dao.threads(other)).length, 1);
});
