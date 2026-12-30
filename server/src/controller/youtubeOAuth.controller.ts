import type { RequestHandler } from 'express';
import type * as channelDao from '../dao/channel.dao.js';
import type { YouTubeOAuthService } from '../services/youtubeOAuth.service.js';
import { AppError } from '../utils/AppError.js';
import { apiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { prepareTranscriptText } from '../utils/transcript.js';
import {
  createYouTubeOAuthState,
  decryptYouTubeRefreshToken,
  encryptYouTubeRefreshToken,
  verifyYouTubeOAuthState,
} from '../utils/youtubeOAuthTokens.js';

type YouTubeOAuthDao = Pick<
  typeof channelDao,
  | 'deleteYouTubeOAuthCredentialForUser'
  | 'findChannelForUser'
  | 'findTranscriptForVideo'
  | 'findVideoForUser'
  | 'findYouTubeOAuthCredentialForUser'
  | 'saveTranscriptForVideo'
  | 'saveYouTubeOAuthCredentialForUser'
>;

interface YouTubeOAuthControllerDependencies {
  dao: YouTubeOAuthDao;
  meter?:<T>(u:string,run:()=>Promise<T>)=>Promise<T>;
  google: YouTubeOAuthService;
  clientId: string | null;
  clientSecret: string | null;
  redirectUri: string | null;
  encryptionKey: string | null;
  stateSecret: string;
  clientUrl: string;
  now?: () => Date;
}

const userIdFromRequest = (request: Parameters<RequestHandler>[0]): string => {
  if (!request.authUser?.id) throw new AppError(401, 'Authentication is required.');
  return request.authUser.id;
};

const paramString = (value: unknown): string | undefined =>
  typeof value === 'string' ? value : undefined;

const oauthOutcomeForError = (error: unknown): string => {
  const message = error instanceof AppError ? error.message.toLowerCase() : '';
  if (message.includes('quota')) return 'quota-exceeded';
  if (message.includes('expired') || message.includes('revoked')) return 'access-expired';
  if (message.includes('permission') || message.includes('does not have access')) return 'permission-denied';
  if (message.includes('configured')) return 'configuration-missing';
  return 'authorization-error';
};

export const createYouTubeOAuthController = ({
  meter=(_,run)=>run(),
  dao,
  google,
  clientId,
  clientSecret,
  redirectUri,
  encryptionKey,
  stateSecret,
  clientUrl,
  now = () => new Date(),
}: YouTubeOAuthControllerDependencies) => {
  const isConfigured = (): boolean =>
    Boolean(clientId && clientSecret && redirectUri && encryptionKey);

  const requireConfigured = (): void => {
    if (!isConfigured()) {
      throw new AppError(
        503,
        'YouTube authorization is not configured. Configure the four GOOGLE/TOKEN_ENCRYPTION_KEY settings.',
      );
    }
  };

  const settingsRedirect = (outcome: string): string => {
    const url = new URL('/dashboard/settings', clientUrl);
    url.searchParams.set('youtubeOAuth', outcome);
    return url.toString();
  };

  const getOwnedVideo = async (userId: string, videoId: string) => {
    const channel = await dao.findChannelForUser(userId);
    if (!channel) throw new AppError(404, 'Connect a YouTube channel before importing captions.');
    const video = await dao.findVideoForUser(userId, videoId);
    if (!video || video.snippet.channelId !== channel.channel.id) {
      throw new AppError(404, 'Video was not found.');
    }
    return { channel, video };
  };

  const start: RequestHandler = asyncHandler(async (req, res) => {
    requireConfigured();
    const userId = userIdFromRequest(req);
    const channel = await dao.findChannelForUser(userId);
    if (!channel) throw new AppError(409, 'Connect your public YouTube channel before authorizing captions.');
    const state = createYouTubeOAuthState(userId, stateSecret, now());
    res.status(200).json(
      apiResponse({
        message: 'Continue to Google to authorize YouTube caption access.',
        data: { authorizationUrl: google.authorizationUrl(state) },
      }),
    );
  });

  const callback: RequestHandler = asyncHandler(async (req, res) => {
    const state = paramString(req.query.state);
    let userId: string;
    try {
      if (!state) throw new AppError(400, 'YouTube authorization state is invalid or expired.');
      userId = verifyYouTubeOAuthState(state, stateSecret, now());
    } catch (error: unknown) {
      if (error instanceof AppError && error.statusCode === 400) {
        res.redirect(303, settingsRedirect('state-invalid'));
        return;
      }
      throw error;
    }

    const providerError = paramString(req.query.error);
    if (providerError === 'access_denied') {
      res.redirect(303, settingsRedirect('permission-denied'));
      return;
    }
    if (providerError) {
      res.redirect(303, settingsRedirect('authorization-error'));
      return;
    }
    const code = paramString(req.query.code);
    if (!code) {
      res.redirect(303, settingsRedirect('authorization-error'));
      return;
    }

    try {
      requireConfigured();
      const channel = await dao.findChannelForUser(userId);
      if (!channel) {
        res.redirect(303, settingsRedirect('channel-missing'));
        return;
      }

      const tokens = await google.exchangeAuthorizationCode(code);
      const ownedChannelIds = await google.listAuthorizedChannels(tokens.accessToken);
      if (!ownedChannelIds.includes(channel.channel.id)) {
        try {
          await google.revokeRefreshToken(tokens.refreshToken);
        } catch {
          // The token is not persisted for a channel the authorized account does not own.
        }
        res.redirect(303, settingsRedirect('channel-mismatch'));
        return;
      }

      const encryptedRefreshToken = encryptYouTubeRefreshToken(tokens.refreshToken, encryptionKey!);
      await dao.saveYouTubeOAuthCredentialForUser(
        userId,
        channel.channel.id,
        encryptedRefreshToken,
      );
      res.redirect(303, settingsRedirect('connected'));
    } catch (error: unknown) {
      res.redirect(303, settingsRedirect(oauthOutcomeForError(error)));
    }
  });

  const status: RequestHandler = asyncHandler(async (req, res) => {
    const userId = userIdFromRequest(req);
    const [channel, credential] = await Promise.all([
      dao.findChannelForUser(userId),
      dao.findYouTubeOAuthCredentialForUser(userId),
    ]);
    const connected = Boolean(
      channel &&
      credential &&
      channel.channel.id === credential.channelId,
    );
    res.status(200).json(
      apiResponse({
        message: connected ? 'YouTube access is connected.' : 'YouTube access is not connected.',
        data: { configured: isConfigured(), connected },
      }),
    );
  });

  const revokeForUser = async (userId: string): Promise<boolean> => {
    const credential = await dao.findYouTubeOAuthCredentialForUser(userId);
    if (!credential) return true;

    let revoked = false;
    if (encryptionKey) {
      try {
        const refreshToken = decryptYouTubeRefreshToken(
          credential.encryptedRefreshToken,
          encryptionKey,
        );
        await google.revokeRefreshToken(refreshToken);
        revoked = true;
      } catch {
        revoked = false;
      }
    }
    await dao.deleteYouTubeOAuthCredentialForUser(userId);
    return revoked;
  };

  const disconnect: RequestHandler = asyncHandler(async (req, res) => {
    const revoked = await revokeForUser(userIdFromRequest(req));
    res.status(200).json(
      apiResponse({
        message: revoked
          ? 'YouTube access was disconnected and revoked.'
          : 'Saved YouTube access was deleted, but Google revocation could not be confirmed. Remove CreatorPilot from your Google Account third-party connections.',
        data: { connected: false, revoked },
      }),
    );
  });

  const importCaptions: RequestHandler = asyncHandler(async (req, res) => {
    const userId = userIdFromRequest(req);
    const videoId = paramString(req.params.videoId);
    if (!videoId) throw new AppError(400, 'Video ID is invalid.');
    const { channel } = await getOwnedVideo(userId, videoId);
    const credential = await dao.findYouTubeOAuthCredentialForUser(userId);
    if (!credential || credential.channelId !== channel.channel.id) {
      throw new AppError(409, 'Connect with YouTube in Settings using the account that owns this channel.');
    }
    requireConfigured();

    const refreshToken = decryptYouTubeRefreshToken(credential.encryptedRefreshToken, encryptionKey!);
    const text=await meter(userId,async()=>{
    let text: string;
    try {
      const access = await google.refreshAccessToken(refreshToken);
      if (access.refreshToken) {
        await dao.saveYouTubeOAuthCredentialForUser(
          userId,
          channel.channel.id,
          encryptYouTubeRefreshToken(access.refreshToken, encryptionKey!),
        );
      }

      const tracks = await google.listCaptions(videoId, access.accessToken);
      if (tracks.length === 0) {
        throw new AppError(404, 'No captions are available for this video.');
      }
      const selectedTrack = tracks.find((track) => track.trackKind !== 'ASR') ?? tracks[0];
      const captionText = await google.downloadCaption(selectedTrack.id, access.accessToken);
      try {
        text = prepareTranscriptText(captionText, 'srt');
      } catch (error: unknown) {
        if (error instanceof AppError && error.statusCode === 400) {
          throw new AppError(422, 'Downloaded captions are empty or invalid. Paste or upload a transcript instead.');
        }
        throw error;
      }
    } catch (error: unknown) {
      if (error instanceof AppError && error.statusCode === 401) {
        await dao.deleteYouTubeOAuthCredentialForUser(userId);
      }
      throw error;
    }

    return text;
    });
    const existing = await dao.findTranscriptForVideo(userId, videoId);
    const updatedAt = now();
    await dao.saveTranscriptForVideo(userId, videoId, text, updatedAt, 'youtube');
    res.status(200).json(
      apiResponse({
        message: existing ? 'YouTube captions replaced the transcript.' : 'YouTube captions imported.',
        data: {
          videoId,
          transcript: { text, source: 'youtube', updatedAt: updatedAt.toISOString() },
        },
      }),
    );
  });

  return { start, callback, status, disconnect, importCaptions, revokeForUser };
};
