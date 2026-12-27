import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createChannelController } from '../dist/controller/channel.controller.js';
import { createTranscriptsController } from '../dist/controller/transcripts.controller.js';
import {
  normalizeTranscriptText,
  prepareTranscriptText,
  validateTranscriptText,
} from '../dist/utils/transcript.js';

const invoke = (handler, request) =>
  new Promise((resolve) => {
    const res = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(body) {
        resolve({ statusCode: this.statusCode, body });
        return this;
      },
    };
    handler(request, res, (error) => resolve({ error }));
  });

const channelId = 'UC1234567890123456789012';
const transcriptDao = (overrides = {}) => ({
  deleteTranscriptForVideo: async () => {},
  findChannelForUser: async () => ({
    channel: { id: channelId },
    fetchedAt: new Date('2026-01-01T00:00:00Z'),
  }),
  findTranscriptForVideo: async () => null,
  findVideoForUser: async () => ({ snippet: { channelId } }),
  saveTranscriptForVideo: async () => {},
  ...overrides,
});

test('transcript validation enforces non-empty plain text and the character limit', () => {
  assert.throws(() => validateTranscriptText(' \n\t'), /cannot be empty/);
  assert.throws(() => validateTranscriptText('a'.repeat(200_001)), /200,000/);
  assert.throws(() => validateTranscriptText('text\u0000binary'), /plain text/);
  assert.doesNotThrow(() => validateTranscriptText('a'.repeat(200_000)));
});

test('transcript format accepts only text and srt and cleans cue metadata', () => {
  assert.throws(() => prepareTranscriptText('Transcript', 'vtt'), /format must be text or srt/);
  assert.equal(
    prepareTranscriptText(
      '1\r\n00:00:01,000 --> 00:00:02,000\r\nHello there.\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\nWelcome.',
      'srt',
    ),
    'Hello there.\n\nWelcome.',
  );
  assert.equal(
    normalizeTranscriptText(
      '00:01:02\nFirst line\n01:02,500\n00:00:03,000 --> 00:00:04,000\nSecond line',
      'text',
    ),
    'First line\nSecond line',
  );
});

test('transcript replacement is normalized and saved as manual with an update time', async () => {
  const saved = [];
  const updatedAt = new Date('2026-12-28T00:00:00Z');
  const controller = createTranscriptsController({
    dao: transcriptDao({
      findTranscriptForVideo: async () => ({
        text: 'Previous transcript',
        source: 'manual',
        updatedAt: new Date('2026-12-27T00:00:00Z'),
      }),
      saveTranscriptForVideo: async (...args) => saved.push(args),
    }),
    now: () => updatedAt,
  });
  const result = await invoke(controller.saveTranscript, {
    authUser: { id: 'user-a' },
    params: { videoId: 'video_0000001' },
    body: { format: 'text', text: 'New transcript\n00:01:02\ncontent' },
  });

  assert.equal(result.statusCode, 200);
  assert.deepEqual(saved, [['user-a', 'video_0000001', 'New transcript\ncontent', updatedAt]]);
  assert.equal(result.body.data.transcript.source, 'manual');
  assert.equal(result.body.data.transcript.updatedAt, updatedAt.toISOString());
});

test('transcript deletion is scoped to the signed-in user and returns an empty transcript', async () => {
  let deleted;
  const controller = createTranscriptsController({
    dao: transcriptDao({
      deleteTranscriptForVideo: async (...args) => { deleted = args; },
    }),
  });
  const result = await invoke(controller.deleteTranscript, {
    authUser: { id: 'user-a' },
    params: { videoId: 'video_0000001' },
  });

  assert.equal(result.statusCode, 200);
  assert.deepEqual(deleted, ['user-a', 'video_0000001']);
  assert.equal(result.body.data.transcript, null);
});

test('a user cannot read another user’s video transcript', async () => {
  let transcriptRead = false;
  const controller = createTranscriptsController({
    dao: transcriptDao({
      findVideoForUser: async (userId) => userId === 'user-b'
        ? { snippet: { channelId } }
        : null,
      findTranscriptForVideo: async () => {
        transcriptRead = true;
        return { text: 'Private transcript', source: 'manual', updatedAt: new Date() };
      },
    }),
  });
  const result = await invoke(controller.getTranscript, {
    authUser: { id: 'user-a' },
    params: { videoId: 'video_0000001' },
  });

  assert.equal(result.error.statusCode, 404);
  assert.equal(transcriptRead, false);
});

test('channel disconnect delegates a user-scoped cascade that removes its transcripts', async () => {
  const records = [
    { userId: 'user-a', transcript: 'A transcript' },
    { userId: 'user-b', transcript: 'B transcript' },
  ];
  const controller = createChannelController({
    dao: {
      acquireConnectLock: async () => ({ status: 'acquired' }),
      acquireRefreshLock: async () => ({ status: 'acquired' }),
      deleteChannelForUser: async (userId) => {
        for (let index = records.length - 1; index >= 0; index -= 1) {
          if (records[index].userId === userId) records.splice(index, 1);
        }
      },
      findChannelForUser: async () => null,
      findVideoForUser: async () => null,
      listVideosForUser: async () => ({ videos: [], total: 0 }),
      releaseChannelLock: async () => {},
      saveFetchedChannelData: async () => {},
    },
    youtube: { fetchChannelData: async () => ({}) },
  });
  const result = await invoke(controller.disconnect, { authUser: { id: 'user-a' } });

  assert.equal(result.statusCode, 200);
  assert.deepEqual(records, [{ userId: 'user-b', transcript: 'B transcript' }]);
});
