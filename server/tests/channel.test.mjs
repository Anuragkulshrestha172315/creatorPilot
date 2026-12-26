import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createChannelController } from '../dist/controller/channel.controller.js';
import { createYouTubeService, parseIsoDurationSeconds, parseYouTubeChannelLink } from '../dist/services/youtube.service.js';
import { requireYouTubeApiKey } from '../dist/middleware/channelAccess.js';
import { AppError } from '../dist/utils/AppError.js';

const response = (payload, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => payload,
});

const channelItem = {
  id: 'UC1234567890123456789012',
  snippet: {
    title: 'Test channel',
    description: 'Public channel data',
    publishedAt: '2020-01-01T00:00:00Z',
  },
  contentDetails: { relatedPlaylists: { uploads: 'uploads-playlist' } },
  statistics: {
    viewCount: '12345',
    subscriberCount: '0',
    videoCount: '12',
    hiddenSubscriberCount: true,
  },
};

const playlistItem = (id) => ({
  snippet: { resourceId: { videoId: id } },
});

const videoItem = (id, index) => ({
  id,
  snippet: {
    publishedAt: '2024-01-01T00:00:00Z',
    title: `Video ${index}`,
    description: '',
    channelId: channelItem.id,
    channelTitle: 'Test channel',
  },
  statistics: index === 1 ? { viewCount: '7' } : {},
  contentDetails: { duration: 'PT1M2S' },
});

test('YouTube channel links are parsed strictly and durations are normalized', () => {
  assert.deepEqual(parseYouTubeChannelLink('youtube.com/@creator.name'), {
    kind: 'handle',
    value: 'creator.name',
  });
  assert.deepEqual(parseYouTubeChannelLink('https://www.youtube.com/channel/UC1234567890123456789012'), {
    kind: 'id',
    value: 'UC1234567890123456789012',
  });
  for (const invalid of [
    'https://youtube.com/watch?v=abc',
    'youtube.com/channel/too-short',
    'https://youtube.com.evil.example/@creator',
    'https://youtube.com/@creator?redirect=example',
    'https://user:pass@youtube.com/@creator',
  ]) {
    assert.equal(parseYouTubeChannelLink(invalid), null, invalid);
  }
  assert.equal(parseIsoDurationSeconds('P1DT2H3M4S'), 93_784);
  assert.equal(parseIsoDurationSeconds('not-a-duration'), null);
});

test('channel API reports a safe unavailable response when the server key is absent', () => {
  let error;
  requireYouTubeApiKey(null)({}, {}, (nextError) => { error = nextError; });

  assert.equal(error.statusCode, 503);
  assert.equal(error.message, 'YouTube data is not configured.');
});

test('YouTube service paginates playlist uploads, caps at 50, batches IDs, and maps hidden counts', async () => {
  const requests = [];
  const firstPageIds = Array.from({ length: 30 }, (_, index) => `video_${String(index + 1).padStart(7, '0')}`);
  const secondPageIds = Array.from({ length: 30 }, (_, index) => `video_${String(index + 31).padStart(7, '0')}`);
  const service = createYouTubeService({
    apiKey: 'server-only-test-key',
    wait: async () => {},
    fetchImpl: async (input, init) => {
      const url = new URL(input);
      requests.push({ url, init });
      assert.equal(url.searchParams.has('key'), false);
      assert.equal(new Headers(init.headers).get('x-goog-api-key'), 'server-only-test-key');

      if (url.pathname.endsWith('/channels')) return response({ items: [channelItem] });
      if (url.pathname.endsWith('/playlistItems')) {
        return url.searchParams.get('pageToken')
          ? response({ items: secondPageIds.map(playlistItem) })
          : response({ items: firstPageIds.map(playlistItem), nextPageToken: 'next-page' });
      }
      if (url.pathname.endsWith('/videos')) {
        return response({
          items: url.searchParams.get('id').split(',').map((id, index) => videoItem(id, index)),
        });
      }
      throw new Error(`Unexpected YouTube endpoint: ${url.pathname}`);
    },
  });

  const data = await service.fetchChannelData({ kind: 'handle', value: 'creator' });
  const playlistRequests = requests.filter(({ url }) => url.pathname.endsWith('/playlistItems'));
  const videoRequests = requests.filter(({ url }) => url.pathname.endsWith('/videos'));

  assert.equal(playlistRequests.length, 2);
  assert.equal(videoRequests.length, 1);
  assert.equal(videoRequests[0].url.searchParams.get('id').split(',').length, 50);
  assert.equal(data.videos.length, 50);
  assert.deepEqual(data.videos.map((video) => video.id), firstPageIds.concat(secondPageIds).slice(0, 50));
  assert.equal(data.channel.statistics.subscriberCount, null);
  assert.equal(data.channel.statistics.hiddenSubscriberCount, true);
  assert.equal(data.channel.statistics.viewCount, 12_345);
  assert.equal(data.videos[1].statistics.likeCount, null);
  assert.equal(data.videos[1].statistics.commentCount, null);
  assert.equal(data.videos[1].contentDetails.durationSeconds, 62);
});

test('YouTube quota and not-found failures map to safe API errors; network retries once', async () => {
  const quotaService = createYouTubeService({
    apiKey: 'secret-key',
    wait: async () => {},
    fetchImpl: async () => response({
      error: { errors: [{ reason: 'quotaExceeded' }] },
    }, 403),
  });
  await assert.rejects(
    quotaService.fetchChannelData({ kind: 'handle', value: 'creator' }),
    (error) => error.statusCode === 503 && !error.message.includes('secret-key'),
  );

  const badKeyService = createYouTubeService({
    apiKey: 'secret-key',
    wait: async () => {},
    fetchImpl: async () => response({
      error: { errors: [{ reason: 'keyInvalid' }] },
    }, 400),
  });
  await assert.rejects(
    badKeyService.fetchChannelData({ kind: 'handle', value: 'creator' }),
    (error) => error.statusCode === 503 && !error.message.includes('secret-key'),
  );

  const missingService = createYouTubeService({
    apiKey: 'secret-key',
    wait: async () => {},
    fetchImpl: async () => response({ items: [] }),
  });
  await assert.rejects(
    missingService.fetchChannelData({ kind: 'id', value: channelItem.id }),
    (error) => error.statusCode === 404,
  );

  let attempts = 0;
  const retryService = createYouTubeService({
    apiKey: 'secret-key',
    wait: async () => {},
    fetchImpl: async () => {
      attempts += 1;
      if (attempts === 1) throw new TypeError('network failure');
      return response({ items: [] });
    },
  });
  await assert.rejects(
    retryService.fetchChannelData({ kind: 'handle', value: 'creator' }),
    (error) => error.statusCode === 404,
  );
  assert.equal(attempts, 2);

  attempts = 0;
  const serverErrorRetryService = createYouTubeService({
    apiKey: 'secret-key',
    wait: async () => {},
    fetchImpl: async () => {
      attempts += 1;
      return attempts === 1 ? response({}, 503) : response({ items: [] });
    },
  });
  await assert.rejects(
    serverErrorRetryService.fetchChannelData({ kind: 'handle', value: 'creator' }),
    (error) => error.statusCode === 404,
  );
  assert.equal(attempts, 2);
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

test('controller preserves prior data on failed refresh and scopes lookup to the authenticated user', async () => {
  const current = {
    channel: { ...channelItem, kind: 'youtube#channel' },
    uploadsPlaylistId: 'uploads-playlist',
    fetchedAt: new Date(),
  };
  let saved = false;
  let released = false;
  let lookedUpUserId;
  const controller = createChannelController({
    dao: {
      acquireConnectLock: async () => ({ status: 'acquired' }),
      acquireRefreshLock: async () => ({ status: 'acquired' }),
      deleteChannelForUser: async () => {},
      findChannelForUser: async (userId) => {
        lookedUpUserId = userId;
        return current;
      },
      findVideoForUser: async () => null,
      listVideosForUser: async () => ({ videos: [], total: 0 }),
      releaseChannelLock: async () => { released = true; },
      saveFetchedChannelData: async () => { saved = true; },
    },
    youtube: {
      fetchChannelData: async () => { throw new AppError(502, 'Safe upstream error.'); },
    },
    createLockId: () => 'test-lock',
  });

  const failedRefresh = await invoke(controller.refresh, {
    authUser: { id: 'user-a' },
  });
  assert.equal(failedRefresh.error.statusCode, 502);
  assert.equal(saved, false);
  assert.equal(released, true);

  const channelResponse = await invoke(controller.getChannel, {
    authUser: { id: 'user-b' },
  });
  assert.equal(channelResponse.statusCode, 200);
  assert.equal(lookedUpUserId, 'user-b');
});

test('controller rejects refresh cooldowns with Retry-After', async () => {
  const controller = createChannelController({
    dao: {
      acquireConnectLock: async () => ({ status: 'acquired' }),
      acquireRefreshLock: async () => ({ status: 'cooldown', retryAfterSeconds: 30 }),
      deleteChannelForUser: async () => {},
      findChannelForUser: async () => null,
      findVideoForUser: async () => null,
      listVideosForUser: async () => ({ videos: [], total: 0 }),
      releaseChannelLock: async () => {},
      saveFetchedChannelData: async () => {},
    },
    youtube: { fetchChannelData: async () => { throw new Error('Should not fetch'); } },
  });
  const result = await invoke(controller.refresh, { authUser: { id: 'user-a' } });

  assert.equal(result.error.statusCode, 429);
  assert.equal(result.headers['Retry-After'], '30');
});

test('controller passes pagination and user scope to video queries', async () => {
  let receivedUserId;
  let receivedOptions;
  const controller = createChannelController({
    dao: {
      acquireConnectLock: async () => ({ status: 'acquired' }),
      acquireRefreshLock: async () => ({ status: 'acquired' }),
      deleteChannelForUser: async () => {},
      findChannelForUser: async (userId) => {
        receivedUserId = userId;
        return { ...currentChannel(), fetchedAt: new Date() };
      },
      findVideoForUser: async () => null,
      listVideosForUser: async (userId, options) => {
        receivedUserId = userId;
        receivedOptions = options;
        return { videos: [], total: 0 };
      },
      releaseChannelLock: async () => {},
      saveFetchedChannelData: async () => {},
    },
    youtube: { fetchChannelData: async () => { throw new Error('Should not fetch'); } },
  });
  const result = await invoke(controller.listVideos, {
    authUser: { id: 'user-c' },
    query: { page: 2, limit: 10, sortBy: 'views', order: 'asc', search: '  title  ' },
  });

  assert.equal(result.statusCode, 200);
  assert.equal(receivedUserId, 'user-c');
  assert.deepEqual(receivedOptions, {
    page: 2,
    limit: 10,
    sortBy: 'views',
    order: 'asc',
    search: 'title',
  });
});

function currentChannel() {
  return {
    channel: { ...channelItem, kind: 'youtube#channel' },
    uploadsPlaylistId: 'uploads-playlist',
    fetchedAt: new Date(),
  };
}
