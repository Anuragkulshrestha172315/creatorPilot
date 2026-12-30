import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import type * as channelDao from '../dao/channel.dao.js';
import type { FetchedChannelData, SortOrder, VideoSortBy } from '../types/channel.types.js';
import type { YouTubeService } from '../services/youtube.service.js';
import { AppError } from '../utils/AppError.js';
import { apiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { parseYouTubeChannelLink } from '../services/youtube.service.js';

const CHANNEL_DATA_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const REFRESH_LOCK_MS = 3 * 60 * 1000;
const REFRESH_COOLDOWN_MS = 60 * 1000;

type ChannelDao = Pick<
  typeof channelDao,
  | 'acquireConnectLock'
  | 'acquireRefreshLock'
  | 'deleteChannelForUser'
  | 'findChannelForUser'
  | 'findVideoForUser'
  | 'listVideosForUser'
  | 'releaseChannelLock'
  | 'saveFetchedChannelData'
>;

interface ChannelControllerDependencies {
  dao: ChannelDao;
  meter?:<T>(u:string,run:()=>Promise<T>)=>Promise<T>;
  youtube: YouTubeService;
  revokeYouTubeAuthorization?: (userId: string) => Promise<boolean>;
  now?: () => Date;
  createLockId?: () => string;
}

interface ChannelConnectBody {
  url: string;
}

const videoSortValues: VideoSortBy[] = ['publishedAt', 'views', 'likes', 'comments', 'title'];
const isVideoSortBy = (value: string): value is VideoSortBy =>
  videoSortValues.some((sortBy) => sortBy === value);

const getUserId = (request: Parameters<RequestHandler>[0]): string => {
  if (!request.authUser?.id) {
    throw new AppError(401, 'Authentication is required.');
  }
  return request.authUser.id;
};

const queryString = (value: unknown): string | undefined =>
  typeof value === 'string' ? value : undefined;

const toPositiveInteger = (value: unknown, fallback: number): number => {
  const parsed = typeof value === 'string' || typeof value === 'number' ? Number(value) : Number.NaN;
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const ensureFresh = (fetchedAt: Date, now: Date): void => {
  if (fetchedAt.getTime() <= now.getTime() - CHANNEL_DATA_MAX_AGE_MS) {
    throw new AppError(409, 'Channel data is older than 30 days. Refresh the channel before viewing it.');
  }
};

const rejectBusyLock = (
  response: Parameters<RequestHandler>[1],
  retryAfterSeconds: number,
  message: string,
): never => {
  response.setHeader('Retry-After', String(retryAfterSeconds));
  throw new AppError(429, message);
};

const channelStateResponse = (
  channel: Awaited<ReturnType<ChannelDao['findChannelForUser']>>,
  now: Date,
) => {
  if (!channel) {
    return { connected: false, stale: false, channel: null, fetchedAt: null };
  }

  if (channel.fetchedAt.getTime() <= now.getTime() - CHANNEL_DATA_MAX_AGE_MS) {
    return {
      connected: true,
      stale: true,
      channel: null,
      fetchedAt: channel.fetchedAt.toISOString(),
    };
  }

  return {
    connected: true,
    stale: false,
    channel: channel.channel,
    fetchedAt: channel.fetchedAt.toISOString(),
  };
};

export const createChannelController = ({
  meter=(_,run)=>run(),
  dao,
  youtube,
  revokeYouTubeAuthorization = async () => true,
  now = () => new Date(),
  createLockId = randomUUID,
}: ChannelControllerDependencies) => {
  const connect: RequestHandler<ParamsDictionary, unknown, ChannelConnectBody> = asyncHandler(
    async (req, res) => {
      const userId = getUserId(req);
      const reference = parseYouTubeChannelLink(req.body.url);
      if (!reference) {
        throw new AppError(400, 'Enter a YouTube channel link using youtube.com/@handle or youtube.com/channel/UC…', [
          { field: 'url', message: 'Enter a valid YouTube channel link.' },
        ]);
      }

      const startedAt = now();
      const lockId = createLockId();
      const lock = await dao.acquireConnectLock(
        userId,
        lockId,
        new Date(startedAt.getTime() + REFRESH_LOCK_MS),
        startedAt,
      );

      if (lock.status === 'already-connected') {
        throw new AppError(409, 'A channel is already connected. Disconnect it before connecting another.');
      }
      if (lock.status === 'busy' || lock.status === 'cooldown') {
        rejectBusyLock(res, lock.retryAfterSeconds, 'A channel operation is already in progress.');
      }
      if (lock.status !== 'acquired') throw new AppError(409, 'A channel operation could not be started.');

      let fetched;
      try {
        fetched = await meter(userId,()=>youtube.fetchChannelData(reference));
        const fetchedAt = now();
        await dao.saveFetchedChannelData(
          userId,
          lockId,
          fetched,
          fetchedAt,
          new Date(fetchedAt.getTime() + REFRESH_COOLDOWN_MS),
        );
      } catch (error: unknown) {
        await dao.releaseChannelLock(userId, lockId);
        throw error;
      }

      res.status(201).json(
        apiResponse({
          message: 'YouTube channel connected.',
          data: {
            connected: true,
            stale: false,
            channel: fetched.channel,
            fetchedAt: now().toISOString(),
          },
        }),
      );
    },
  );

  const getChannel: RequestHandler = asyncHandler(async (req, res) => {
    const channel = await dao.findChannelForUser(getUserId(req));
    res.status(200).json(
      apiResponse({
        message: channel ? 'Channel loaded.' : 'No channel is connected.',
        data: channelStateResponse(channel, now()),
      }),
    );
  });

  const refresh: RequestHandler = asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    const startedAt = now();
    const lockId = createLockId();
    const lock = await dao.acquireRefreshLock(
      userId,
      lockId,
      new Date(startedAt.getTime() + REFRESH_LOCK_MS),
      startedAt,
    );

    if (lock.status === 'not-connected') {
      throw new AppError(404, 'No YouTube channel is connected.');
    }
    if (lock.status === 'busy' || lock.status === 'cooldown') {
      rejectBusyLock(
        res,
        lock.retryAfterSeconds,
        lock.status === 'cooldown'
          ? 'Please wait before refreshing this channel again.'
          : 'A channel refresh is already in progress.',
      );
    }

    let fetched;
    try {
      const current = await dao.findChannelForUser(userId);
      if (!current) {
        throw new AppError(404, 'No YouTube channel is connected.');
      }
      fetched = await meter(userId,()=>youtube.fetchChannelData({ kind: 'id', value: current.channel.id }));
      const fetchedAt = now();
      await dao.saveFetchedChannelData(
        userId,
        lockId,
        fetched,
        fetchedAt,
        new Date(fetchedAt.getTime() + REFRESH_COOLDOWN_MS),
      );
    } catch (error: unknown) {
      await dao.releaseChannelLock(userId, lockId);
      throw error;
    }

    res.status(200).json(
      apiResponse({
        message: 'YouTube channel refreshed.',
        data: {
          connected: true,
          stale: false,
          channel: fetched.channel,
          fetchedAt: now().toISOString(),
        },
      }),
    );
  });

  const disconnect: RequestHandler = asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    const youtubeAccessRevoked = await revokeYouTubeAuthorization(userId);
    await dao.deleteChannelForUser(userId);
    res.status(200).json(
      apiResponse({
        message: youtubeAccessRevoked
          ? 'YouTube channel disconnected.'
          : 'Channel data was deleted, but Google revocation could not be confirmed. Remove CreatorPilot from your Google Account third-party connections.',
        data: { connected: false, youtubeAccessRevoked },
      }),
    );
  });

  const listVideos: RequestHandler = asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    const page = toPositiveInteger(req.query.page, 1);
    const limit = Math.min(50, toPositiveInteger(req.query.limit, 20));
    const rawSort = queryString(req.query.sortBy);
    const sortBy = rawSort && isVideoSortBy(rawSort) ? rawSort : 'publishedAt';
    const rawOrder = queryString(req.query.order);
    const order: SortOrder = rawOrder === 'asc' ? 'asc' : 'desc';
    const search = queryString(req.query.search)?.trim();
    const options = { page, limit, sortBy, order, ...(search ? { search } : {}) };
    const channel = await dao.findChannelForUser(userId);

    if (!channel) {
      res.status(200).json(
        apiResponse({
          message: 'No channel is connected.',
          data: {
            connected: false,
            stale: false,
            videos: [],
            pagination: { page, limit, total: 0, totalPages: 0 },
            fetchedAt: null,
          },
        }),
      );
      return;
    }

    if (channel.fetchedAt.getTime() <= now().getTime() - CHANNEL_DATA_MAX_AGE_MS) {
      res.status(200).json(
        apiResponse({
          message: 'Channel data must be refreshed.',
          data: {
            connected: true,
            stale: true,
            videos: [],
            pagination: { page, limit, total: 0, totalPages: 0 },
            fetchedAt: channel.fetchedAt.toISOString(),
          },
        }),
      );
      return;
    }

    const result = await dao.listVideosForUser(userId, options);
    res.status(200).json(
      apiResponse({
        message: 'Videos loaded.',
        data: {
          connected: true,
          stale: false,
          videos: result.videos,
          pagination: {
            page,
            limit,
            total: result.total,
            totalPages: Math.ceil(result.total / limit),
          },
          fetchedAt: channel.fetchedAt.toISOString(),
        },
      }),
    );
  });

  const getVideo: RequestHandler = asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    const videoId = queryString(req.params.videoId);
    if (!videoId) throw new AppError(400, 'Video ID is invalid.');
    const channel = await dao.findChannelForUser(userId);
    if (!channel) {
      throw new AppError(404, 'No YouTube channel is connected.');
    }
    ensureFresh(channel.fetchedAt, now());

    const video = await dao.findVideoForUser(userId, videoId);
    if (!video) {
      throw new AppError(404, 'Video was not found.');
    }
    res.status(200).json(
      apiResponse({
        message: 'Video loaded.',
        data: { connected: true, stale: false, video, fetchedAt: channel.fetchedAt.toISOString() },
      }),
    );
  });

  return { connect, getChannel, refresh, disconnect, listVideos, getVideo };
};
