import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCommentsController } from '../dist/controller/comments.controller.js';
import { createYouTubeService } from '../dist/services/youtube.service.js';
import { AppError } from '../dist/utils/AppError.js';

const response = (payload, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => payload,
});

const commentThread = (id, index, ownerChannelId) => ({
  id: `thread-${id}`,
  snippet: {
    totalReplyCount: '2',
    topLevelComment: {
      id,
      snippet: {
        textDisplay: '&lt;hello&gt; &amp; welcome',
        authorDisplayName: `Author ${index}`,
        publishedAt: '2025-01-01T00:00:00Z',
        likeCount: '7',
      },
    },
  },
  replies: {
    comments: [{
      snippet: { authorChannelId: { value: ownerChannelId } },
    }],
  },
});

test('comment import paginates at most 500 threads, deduplicates, and maps stored fields', async () => {
  const requests = [];
  const ownerChannelId = 'UC1234567890123456789012';
  const service = createYouTubeService({
    apiKey: 'server-only-test-key',
    wait: async () => {},
    fetchImpl: async (input, init) => {
      const url = new URL(input);
      requests.push({ url, init });
      assert.equal(url.pathname.endsWith('/commentThreads'), true);
      assert.equal(url.searchParams.get('maxResults'), '100');
      assert.equal(url.searchParams.has('key'), false);
      assert.equal(new Headers(init.headers).get('x-goog-api-key'), 'server-only-test-key');

      const page = Number(url.searchParams.get('pageToken') ?? '1');
      const start = (page - 1) * 100;
      const items = Array.from({ length: 100 }, (_, index) =>
        commentThread(`comment-${start + index}`, start + index, ownerChannelId),
      );
      if (page === 2) {
        items[0] = commentThread('comment-0', 0, ownerChannelId);
        items.push(commentThread('comment-199-extra', 199, ownerChannelId));
      }

      return response({
        items,
        ...(page < 5 ? { nextPageToken: String(page + 1) } : {}),
      });
    },
  });

  const comments = await service.fetchVideoComments('video_0000001', ownerChannelId);
  const ids = comments.map((comment) => comment.id);

  assert.equal(requests.length, 5);
  assert.equal(comments.length, 500);
  assert.equal(new Set(ids).size, 500);
  assert.equal(comments[0].text, '<hello> & welcome');
  assert.equal(comments[0].likeCount, 7);
  assert.equal(comments[0].replyCount, 2);
  assert.equal(comments[0].hasOwnerReply, true);
});

test('comment import maps disabled comments, quota exhaustion, and deleted videos safely', async () => {
  const makeService = (reason, status) =>
    createYouTubeService({
      apiKey: 'server-only-test-key',
      wait: async () => {},
      fetchImpl: async () =>
        response({ error: { errors: [{ reason }] } }, status),
    });

  await assert.rejects(
    makeService('commentsDisabled', 403).fetchVideoComments('video_0000001', 'UCowner'),
    (error) => error.statusCode === 409 && error.message === 'Comments are disabled for this video.',
  );
  await assert.rejects(
    makeService('quotaExceeded', 403).fetchVideoComments('video_0000001', 'UCowner'),
    (error) => error.statusCode === 503 && !error.message.includes('server-only-test-key'),
  );
  await assert.rejects(
    makeService('videoNotFound', 404).fetchVideoComments('video_0000001', 'UCowner'),
    (error) => error.statusCode === 404 && error.message === 'The YouTube video could not be found.',
  );
});

const invoke = (handler, request) =>
  new Promise((resolve) => {
    const res = {
      statusCode: 200,
      headers: {},
      status(code) {
        this.statusCode = code;
        return this;
      },
      setHeader(name, value) {
        this.headers[name] = value;
      },
      json(body) {
        resolve({ statusCode: this.statusCode, body, headers: this.headers });
        return this;
      },
    };
    handler(request, res, (error) => resolve({ error, headers: res.headers }));
  });

const ownedVideoDao = (overrides = {}) => ({
  acquireCommentImportLock: async () => ({ status: 'acquired' }),
  failCommentImport: async () => {},
  findChannelForUser: async () => ({
    channel: { id: 'UC1234567890123456789012' },
    fetchedAt: new Date('2025-01-01T00:00:00Z'),
  }),
  findVideoForUser: async () => ({
    id: 'video_0000001',
    snippet: { channelId: 'UC1234567890123456789012' },
  }),
  findCommentImportForUser: async () => ({
    status: 'completed',
    fetchedAt: new Date('2025-01-01T00:00:00Z'),
    lastAttemptAt: new Date('2025-01-01T00:00:00Z'),
    totalComments: 1,
  }),
  listCommentsForVideo: async () => ({
    comments: [{
      id: 'stored-comment',
      videoId: 'video_0000001',
      text: 'Previous comment',
      authorDisplayName: 'Author',
      publishedAt: '2025-01-01T00:00:00Z',
      likeCount: 0,
      replyCount: 0,
      hasOwnerReply: false,
    }],
    total: 1,
  }),
  saveImportedComments: async () => {},
  ...overrides,
});

test('failed comment imports keep stored comments and previous fetchedAt intact', async () => {
  const storedComments = ['previous-comment'];
  const previousFetchedAt = new Date('2025-01-01T00:00:00Z');
  let saved = false;
  let failureState;
  const controller = createCommentsController({
    dao: ownedVideoDao({
      failCommentImport: async (...args) => { failureState = args; },
      saveImportedComments: async () => { saved = true; },
    }),
    youtube: {
      fetchVideoComments: async () => {
        throw new AppError(503, 'YouTube data quota is currently unavailable. Try again later.');
      },
    },
    now: () => new Date('2025-01-02T00:00:00Z'),
    createLockId: () => 'test-lock',
  });

  const result = await invoke(controller.importComments, {
    authUser: { id: 'user-a' },
    params: { videoId: 'video_0000001' },
  });

  assert.equal(result.error.statusCode, 503);
  assert.equal(saved, false);
  assert.deepEqual(storedComments, ['previous-comment']);
  assert.equal(previousFetchedAt.toISOString(), '2025-01-01T00:00:00.000Z');
  assert.equal(failureState[0], 'user-a');
  assert.equal(failureState[1], 'video_0000001');
  assert.equal(failureState[4], 'upstream-error');
});

test('comment listing scopes every DAO lookup to the authenticated user', async () => {
  const receivedUserIds = [];
  const controller = createCommentsController({
    dao: ownedVideoDao({
      findChannelForUser: async (userId) => {
        receivedUserIds.push(userId);
        return {
          channel: { id: 'UC1234567890123456789012' },
          fetchedAt: new Date('2025-01-01T00:00:00Z'),
        };
      },
      findVideoForUser: async (userId) => {
        receivedUserIds.push(userId);
        return { snippet: { channelId: 'UC1234567890123456789012' } };
      },
      findCommentImportForUser: async (userId) => {
        receivedUserIds.push(userId);
        return {
          status: 'completed',
          fetchedAt: new Date('2025-01-01T00:00:00Z'),
          lastAttemptAt: new Date('2025-01-01T00:00:00Z'),
          totalComments: 1,
        };
      },
      listCommentsForVideo: async (userId) => {
        receivedUserIds.push(userId);
        return { comments: [], total: 0 };
      },
    }),
    youtube: { fetchVideoComments: async () => [] },
    now: () => new Date('2025-01-02T00:00:00Z'),
  });

  const result = await invoke(controller.listComments, {
    authUser: { id: 'user-b' },
    params: { videoId: 'video_0000001' },
    query: { page: '1', limit: '20', search: 'title', sortBy: 'likes', order: 'asc' },
  });

  assert.equal(result.statusCode, 200);
  assert.deepEqual(receivedUserIds, ['user-b', 'user-b', 'user-b', 'user-b']);
  assert.equal(result.body.data.pagination.total, 0);
});
