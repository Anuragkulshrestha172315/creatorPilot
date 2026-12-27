import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createChannelController } from '../dist/controller/channel.controller.js';
import { createYouTubeOAuthController } from '../dist/controller/youtubeOAuth.controller.js';
import { createYouTubeOAuthService } from '../dist/services/youtubeOAuth.service.js';
import { AppError } from '../dist/utils/AppError.js';
import {
  createYouTubeOAuthState,
  decryptYouTubeRefreshToken,
  encryptYouTubeRefreshToken,
  verifyYouTubeOAuthState,
} from '../dist/utils/youtubeOAuthTokens.js';

const stateSecret = 'oauth-test-signing-secret-with-enough-length';
const encryptionKey = 'a'.repeat(64);
const now = new Date('2026-12-28T00:00:00Z');
const connectedChannel = {
  channel: { id: 'UC1234567890123456789012' },
  fetchedAt: now,
};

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
      redirect(status, location) {
        resolve({ statusCode: status, location });
        return this;
      },
    };
    handler(request, res, (error) => resolve({ error }));
  });

const defaultDao = (overrides = {}) => ({
  deleteYouTubeOAuthCredentialForUser: async () => {},
  findChannelForUser: async () => connectedChannel,
  findTranscriptForVideo: async () => null,
  findVideoForUser: async () => ({ snippet: { channelId: connectedChannel.channel.id } }),
  findYouTubeOAuthCredentialForUser: async () => null,
  saveTranscriptForVideo: async () => {},
  saveYouTubeOAuthCredentialForUser: async () => {},
  ...overrides,
});

const googleService = (overrides = {}) => ({
  authorizationUrl: (state) => `https://accounts.google.com/auth?state=${encodeURIComponent(state)}`,
  exchangeAuthorizationCode: async () => ({
    accessToken: 'access-token',
    refreshToken: 'plain-refresh-token',
  }),
  refreshAccessToken: async () => ({ accessToken: 'access-token' }),
  listAuthorizedChannels: async () => [connectedChannel.channel.id],
  listCaptions: async () => [],
  downloadCaption: async () => '',
  revokeRefreshToken: async () => {},
  ...overrides,
});

const oauthController = (overrides = {}) =>
  createYouTubeOAuthController({
    dao: defaultDao(),
    google: googleService(),
    clientId: 'client-id',
    clientSecret: 'client-secret',
    redirectUri: 'http://localhost:5000/api/v1/channel/youtube/oauth/callback',
    encryptionKey,
    stateSecret,
    clientUrl: 'http://localhost:5173',
    now: () => now,
    ...overrides,
  });

test('OAuth state is signed, expires quickly, and is tied to its subject', () => {
  const state = createYouTubeOAuthState('user-a', stateSecret, now);
  assert.equal(verifyYouTubeOAuthState(state, stateSecret, now), 'user-a');
  assert.throws(() => verifyYouTubeOAuthState(`${state}tampered`, stateSecret, now), /invalid or expired/);
  assert.throws(
    () => verifyYouTubeOAuthState(state, 'different-signing-secret', now),
    /invalid or expired/,
  );
  assert.throws(
    () => verifyYouTubeOAuthState(state, stateSecret, new Date(now.getTime() + 5 * 60 * 1000 + 1_000)),
    /invalid or expired/,
  );
});

test('refresh tokens are encrypted at rest and authenticated during decryption', () => {
  const encrypted = encryptYouTubeRefreshToken('plain-refresh-token', encryptionKey);
  assert.equal(encrypted.includes('plain-refresh-token'), false);
  assert.equal(decryptYouTubeRefreshToken(encrypted, encryptionKey), 'plain-refresh-token');
  const [version, iv, tag, ciphertext] = encrypted.split('.');
  const tampered = [version, iv, tag, `${ciphertext[0] === 'A' ? 'B' : 'A'}${ciphertext.slice(1)}`].join('.');
  assert.throws(() => decryptYouTubeRefreshToken(tampered, encryptionKey), /cannot be decrypted/);
});

test('Google OAuth service requests the YouTube scope and calls mocked token, channel, and caption APIs', async () => {
  const calls = [];
  const service = createYouTubeOAuthService({
    clientId: 'client-id',
    clientSecret: 'client-secret',
    redirectUri: 'http://localhost:5000/api/v1/channel/youtube/oauth/callback',
    fetchImpl: async (input, init = {}) => {
      const url = new URL(input);
      calls.push({ url, init });
      if (url.hostname === 'oauth2.googleapis.com' && url.pathname === '/token') {
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({
            access_token: 'access-token',
            refresh_token: 'refresh-token',
          }),
        };
      }
      if (url.pathname.endsWith('/channels')) {
        assert.equal(url.searchParams.get('mine'), 'true');
        if (!url.searchParams.has('pageToken')) {
          return {
            ok: true,
            status: 200,
            text: async () => JSON.stringify({
              items: [{ id: 'UCotherchannel123456789012' }],
              nextPageToken: 'owned-channels-page-2',
            }),
          };
        }
        assert.equal(url.searchParams.get('pageToken'), 'owned-channels-page-2');
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ items: [{ id: connectedChannel.channel.id }] }),
        };
      }
      if (url.pathname.endsWith('/captions')) {
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ items: [{ id: 'manual-track', snippet: { trackKind: 'standard' } }] }),
        };
      }
      if (url.pathname.endsWith('/captions/manual-track')) {
        assert.equal(url.searchParams.get('tfmt'), 'srt');
        return { ok: true, status: 200, text: async () => '1\n00:00:01,000 --> 00:00:02,000\nHello.' };
      }
      throw new Error(`Unexpected Google URL: ${url.toString()}`);
    },
  });
  const authorizationUrl = new URL(service.authorizationUrl('signed-state'));
  const tokens = await service.exchangeAuthorizationCode('authorization-code');
  const ownedChannels = await service.listAuthorizedChannels(tokens.accessToken);
  const captions = await service.listCaptions('video_0000001', tokens.accessToken);
  const downloaded = await service.downloadCaption(captions[0].id, tokens.accessToken);

  assert.equal(authorizationUrl.searchParams.get('scope'), 'https://www.googleapis.com/auth/youtube.force-ssl');
  assert.equal(authorizationUrl.searchParams.get('access_type'), 'offline');
  assert.equal(authorizationUrl.searchParams.get('state'), 'signed-state');
  assert.equal(tokens.refreshToken, 'refresh-token');
  assert.deepEqual(ownedChannels, ['UCotherchannel123456789012', connectedChannel.channel.id]);
  assert.equal(captions[0].trackKind, 'standard');
  assert.match(downloaded, /Hello\./);
  assert.equal(calls.length, 5);
});

test('Google API errors distinguish permission denial, quota, revoked access, and refused downloads', async () => {
  const serviceFor = (status, payload) => createYouTubeOAuthService({
    clientId: 'client-id',
    clientSecret: 'client-secret',
    redirectUri: 'http://localhost:5000/api/v1/channel/youtube/oauth/callback',
    fetchImpl: async () => ({
      ok: false,
      status,
      text: async () => JSON.stringify(payload),
    }),
  });

  await assert.rejects(
    serviceFor(403, { error: { errors: [{ reason: 'insufficientPermissions' }] } })
      .listAuthorizedChannels('access'),
    (error) => error.statusCode === 403 && /permission/i.test(error.message),
  );
  await assert.rejects(
    serviceFor(403, { error: { errors: [{ reason: 'quotaExceeded' }] } })
      .listCaptions('video_0000001', 'access'),
    (error) => error.statusCode === 503 && /quota/i.test(error.message),
  );
  await assert.rejects(
    serviceFor(400, { error: 'invalid_grant' }).refreshAccessToken('revoked-refresh-token'),
    (error) => error.statusCode === 401 && /expired or was revoked/i.test(error.message),
  );
  await assert.rejects(
    serviceFor(403, { error: { errors: [{ reason: 'forbidden' }] } })
      .downloadCaption('caption-id', 'access'),
    (error) => error.statusCode === 403 && /refused the caption download/i.test(error.message),
  );
});

test('OAuth callback binds the token to its state user and rejects a different owned channel', async () => {
  let savedFor;
  let revoked = false;
  const controller = oauthController({
    dao: defaultDao({
      findChannelForUser: async (userId) => {
        assert.equal(userId, 'user-a');
        return connectedChannel;
      },
      saveYouTubeOAuthCredentialForUser: async (userId, channelId, token) => {
        savedFor = { userId, channelId, token };
      },
    }),
    google: googleService({
      listAuthorizedChannels: async () => ['UCanotherchannel1234567890'],
      revokeRefreshToken: async (token) => {
        assert.equal(token, 'plain-refresh-token');
        revoked = true;
      },
    }),
  });
  const state = createYouTubeOAuthState('user-a', stateSecret, now);
  const result = await invoke(controller.callback, { query: { state, code: 'code' } });

  assert.equal(result.location, 'http://localhost:5173/dashboard/settings?youtubeOAuth=channel-mismatch');
  assert.equal(revoked, true);
  assert.equal(savedFor, undefined);
});

test('OAuth callback saves encrypted credentials for the state user after channel ownership succeeds', async () => {
  let saved;
  const controller = oauthController({
    dao: defaultDao({
      saveYouTubeOAuthCredentialForUser: async (...args) => { saved = args; },
    }),
  });
  const state = createYouTubeOAuthState('user-a', stateSecret, now);
  const result = await invoke(controller.callback, { query: { state, code: 'code' } });

  assert.equal(result.location, 'http://localhost:5173/dashboard/settings?youtubeOAuth=connected');
  assert.equal(saved[0], 'user-a');
  assert.equal(saved[1], connectedChannel.channel.id);
  assert.notEqual(saved[2], 'plain-refresh-token');
  assert.equal(decryptYouTubeRefreshToken(saved[2], encryptionKey), 'plain-refresh-token');
});

test('OAuth callback reports permission denial without calling Google token APIs', async () => {
  let googleCalled = false;
  const controller = oauthController({
    google: googleService({
      exchangeAuthorizationCode: async () => {
        googleCalled = true;
        throw new Error('Should not exchange a denied authorization.');
      },
    }),
  });
  const state = createYouTubeOAuthState('user-a', stateSecret, now);
  const result = await invoke(controller.callback, {
    query: { state, error: 'access_denied' },
  });

  assert.equal(result.location, 'http://localhost:5173/dashboard/settings?youtubeOAuth=permission-denied');
  assert.equal(googleCalled, false);
});

test('caption import prefers a manual track and saves cleaned SRT as a YouTube transcript', async () => {
  const saved = [];
  const controller = oauthController({
    dao: defaultDao({
      findYouTubeOAuthCredentialForUser: async (userId) => {
        assert.equal(userId, 'user-a');
        return {
          channelId: connectedChannel.channel.id,
          encryptedRefreshToken: encryptYouTubeRefreshToken('refresh-token', encryptionKey),
        };
      },
      findTranscriptForVideo: async () => ({
        text: 'Previous manual transcript',
        source: 'manual',
        updatedAt: now,
      }),
      saveTranscriptForVideo: async (...args) => { saved.push(args); },
    }),
    google: googleService({
      refreshAccessToken: async (token) => {
        assert.equal(token, 'refresh-token');
        return { accessToken: 'fresh-access-token' };
      },
      listCaptions: async () => [
        { id: 'auto-track', trackKind: 'ASR', isDraft: false },
        { id: 'manual-track', trackKind: 'standard', isDraft: false },
      ],
      downloadCaption: async (id, token) => {
        assert.equal(id, 'manual-track');
        assert.equal(token, 'fresh-access-token');
        return '1\n00:00:01,000 --> 00:00:02,000\nImported words.';
      },
    }),
  });
  const result = await invoke(controller.importCaptions, {
    authUser: { id: 'user-a' },
    params: { videoId: 'video_0000001' },
  });

  assert.equal(result.statusCode, 200);
  assert.deepEqual(saved[0], [
    'user-a',
    'video_0000001',
    'Imported words.',
    now,
    'youtube',
  ]);
  assert.equal(result.body.data.transcript.source, 'youtube');
});

test('caption import reports no-caption videos without changing the saved transcript', async () => {
  let saved = false;
  const controller = oauthController({
    dao: defaultDao({
      findYouTubeOAuthCredentialForUser: async () => ({
        channelId: connectedChannel.channel.id,
        encryptedRefreshToken: encryptYouTubeRefreshToken('refresh-token', encryptionKey),
      }),
      saveTranscriptForVideo: async () => { saved = true; },
    }),
    google: googleService({
      refreshAccessToken: async () => ({ accessToken: 'access-token' }),
      listCaptions: async () => [],
    }),
  });
  const result = await invoke(controller.importCaptions, {
    authUser: { id: 'user-a' },
    params: { videoId: 'video_0000001' },
  });

  assert.equal(result.error.statusCode, 404);
  assert.match(result.error.message, /No captions/);
  assert.equal(saved, false);
});

test('expired or revoked access removes that user’s stored authorization', async () => {
  let deletedUser;
  const controller = oauthController({
    dao: defaultDao({
      findYouTubeOAuthCredentialForUser: async () => ({
        channelId: connectedChannel.channel.id,
        encryptedRefreshToken: encryptYouTubeRefreshToken('refresh-token', encryptionKey),
      }),
      deleteYouTubeOAuthCredentialForUser: async (userId) => { deletedUser = userId; },
    }),
    google: googleService({
      refreshAccessToken: async () => {
        throw new AppError(401, 'YouTube access expired or was revoked.');
      },
    }),
  });
  const result = await invoke(controller.importCaptions, {
    authUser: { id: 'user-a' },
    params: { videoId: 'video_0000001' },
  });

  assert.equal(result.error.statusCode, 401);
  assert.equal(deletedUser, 'user-a');
});

test('caption import cannot use another user’s authorization', async () => {
  let googleCalled = false;
  const controller = oauthController({
    dao: defaultDao({
      findYouTubeOAuthCredentialForUser: async (userId) =>
        userId === 'user-b'
          ? {
              channelId: connectedChannel.channel.id,
              encryptedRefreshToken: encryptYouTubeRefreshToken('user-b-token', encryptionKey),
            }
          : null,
    }),
    google: googleService({
      refreshAccessToken: async () => {
        googleCalled = true;
        return { accessToken: 'access-token' };
      },
    }),
  });
  const result = await invoke(controller.importCaptions, {
    authUser: { id: 'user-a' },
    params: { videoId: 'video_0000001' },
  });

  assert.equal(result.error.statusCode, 409);
  assert.equal(googleCalled, false);
});

test('disconnect revokes the token and deletes the user-scoped credential even on revoke failure', async () => {
  let deletedUser;
  let revokedToken;
  const controller = oauthController({
    dao: defaultDao({
      findYouTubeOAuthCredentialForUser: async () => ({
        channelId: connectedChannel.channel.id,
        encryptedRefreshToken: encryptYouTubeRefreshToken('user-a-refresh', encryptionKey),
      }),
      deleteYouTubeOAuthCredentialForUser: async (userId) => { deletedUser = userId; },
    }),
    google: googleService({
      revokeRefreshToken: async (token) => {
        revokedToken = token;
        throw new Error('simulated revoke failure');
      },
    }),
  });
  const result = await invoke(controller.disconnect, { authUser: { id: 'user-a' } });

  assert.equal(deletedUser, 'user-a');
  assert.equal(revokedToken, 'user-a-refresh');
  assert.equal(result.body.data.revoked, false);
  assert.match(result.body.message, /could not be confirmed/);
});

test('channel disconnect revokes OAuth access before deleting channel data', async () => {
  let revokedFor;
  let deletedChannelData = false;
  const controller = createChannelController({
    dao: {
      acquireConnectLock: async () => ({ status: 'acquired' }),
      acquireRefreshLock: async () => ({ status: 'acquired' }),
      deleteChannelForUser: async () => { deletedChannelData = true; },
      findChannelForUser: async () => null,
      findVideoForUser: async () => null,
      listVideosForUser: async () => ({ videos: [], total: 0 }),
      releaseChannelLock: async () => {},
      saveFetchedChannelData: async () => {},
    },
    youtube: { fetchChannelData: async () => ({}) },
    revokeYouTubeAuthorization: async (userId) => {
      revokedFor = userId;
      return true;
    },
  });
  const result = await invoke(controller.disconnect, { authUser: { id: 'user-a' } });

  assert.equal(revokedFor, 'user-a');
  assert.equal(deletedChannelData, true);
  assert.equal(result.body.data.youtubeAccessRevoked, true);
});
