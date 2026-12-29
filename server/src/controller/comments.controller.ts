import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import type * as channelDao from '../dao/channel.dao.js';
import type * as commentDao from '../dao/comment.dao.js';
import type { YouTubeService } from '../services/youtube.service.js';
import type { CommentImportFailureCode } from '../types/comment.types.js';
import type { BackgroundJobManager } from '../services/backgroundJobs.service.js';
import { AppError } from '../utils/AppError.js';
import { apiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const COMMENT_DATA_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const COMMENT_IMPORT_LOCK_MS = 3 * 60 * 1000;
const COMMENT_IMPORT_COOLDOWN_MS = 60 * 1000;

type CommentsDao = Pick<
  typeof channelDao,
  'findChannelForUser' | 'findVideoForUser'
> &
  Pick<
    typeof commentDao,
    | 'acquireCommentImportLock'
    | 'failCommentImport'
    | 'findCommentImportForUser'
    | 'findCommentImportJobForUser'
    | 'listCommentsForVideo'
    | 'recoverStaleCommentImportLock'
    | 'saveImportedComments'
    | 'setCommentImportJob'
  >;

interface CommentsControllerDependencies {
  dao: CommentsDao;
  youtube: Pick<YouTubeService, 'fetchVideoComments'>;
  jobs?: BackgroundJobManager;
  now?: () => Date;
  createLockId?: () => string;
}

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

const assertFreshChannel = (fetchedAt: Date, now: Date): void => {
  if (fetchedAt.getTime() <= now.getTime() - COMMENT_DATA_MAX_AGE_MS) {
    throw new AppError(409, 'Channel data is older than 30 days. Refresh the channel before viewing comments.');
  }
};

const rejectBusyImport = (
  response: Parameters<RequestHandler>[1],
  retryAfterSeconds: number,
  message: string,
): never => {
  response.setHeader('Retry-After', String(retryAfterSeconds));
  throw new AppError(429, message);
};

const isCommentsDisabledError = (error: unknown): boolean =>
  error instanceof AppError &&
  error.statusCode === 409 &&
  error.message === 'Comments are disabled for this video.';

const getFailureCode = (error: unknown): CommentImportFailureCode => {
  if (isCommentsDisabledError(error)) return 'comments-disabled';
  if (error instanceof AppError && error.statusCode === 404) return 'video-unavailable';
  return 'upstream-error';
};

const getFailureMessage = (failureCode: CommentImportFailureCode | undefined): string | null => {
  if (failureCode === 'comments-disabled') return 'Comments are disabled for this video.';
  if (failureCode === 'video-unavailable') return 'The video is no longer available on YouTube.';
  if (failureCode === 'interrupted') return 'The previous comments import did not finish. Try again.';
  if (failureCode === 'permission-denied') return 'YouTube denied permission to import comments.';
  if (failureCode === 'quota-exceeded') return 'YouTube data quota is currently unavailable. Try again later.';
  if (failureCode === 'redis-unavailable') return 'Background processing is unavailable. Please try again.';
  if (failureCode === 'disconnected') return 'The channel was disconnected or this video is no longer available.';
  if (failureCode === 'upstream-error') return 'Comments could not be imported. Try again later.';
  return null;
};

export const createCommentsController = ({
  dao,
  youtube,
  jobs,
  now = () => new Date(),
  createLockId = randomUUID,
}: CommentsControllerDependencies) => {
  const getOwnedVideo = async (userId: string, videoId: string) => {
    const channel = await dao.findChannelForUser(userId);
    if (!channel) throw new AppError(404, 'No YouTube channel is connected.');
    assertFreshChannel(channel.fetchedAt, now());

    const video = await dao.findVideoForUser(userId, videoId);
    if (!video || video.snippet.channelId !== channel.channel.id) {
      throw new AppError(404, 'Video was not found.');
    }

    return { channel, video };
  };

  const getStatus: RequestHandler = asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    const videoId = queryString(req.params.videoId);
    if (!videoId) throw new AppError(400, 'Video ID is invalid.');
    await getOwnedVideo(userId, videoId);

    const currentTime = now();
    let record = await dao.findCommentImportForUser(userId, videoId);
    if (
      record &&
      ['queued', 'running', 'importing'].includes(record.status) &&
      (!record.lockUntil || record.lockUntil.getTime() <= currentTime.getTime())
    ) {
      await dao.recoverStaleCommentImportLock(userId, videoId, currentTime);
      record = await dao.findCommentImportForUser(userId, videoId);
    }
    const status = record?.status ?? 'not-imported';
    const failureCode = record?.failureCode;
    const stale =
      record?.fetchedAt !== null &&
      record?.fetchedAt !== undefined &&
      record.fetchedAt.getTime() <= currentTime.getTime() - COMMENT_DATA_MAX_AGE_MS;
    const freshCommentsAvailable = Boolean(record?.fetchedAt) && !stale;

    res.status(200).json(
      apiResponse({
        message: 'Comment import status loaded.',
        data: {
          videoId,
          status,
          stale,
          fetchedAt: record?.fetchedAt?.toISOString() ?? null,
          totalComments: freshCommentsAvailable ? record?.totalComments ?? 0 : 0,
          cooldownUntil: record?.cooldownUntil?.toISOString() ?? null,
          isImporting: ['queued', 'running', 'importing'].includes(status),
          message: record?.failureMessage ?? getFailureMessage(failureCode),
          jobId: record?.jobId ?? null,
          progress: record?.progress ?? 0,
          attempts: record?.attempts ?? 0,
          retryable: record?.retryable ?? false,
        },
      }),
    );
  });

  const getJob: RequestHandler = asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    const jobId = queryString(req.params.jobId);
    if (!jobId) throw new AppError(400, 'Job ID is invalid.');
    const record = await dao.findCommentImportJobForUser(userId, jobId);
    if (!record) throw new AppError(404, 'Background job was not found.');

    res.status(200).json(
      apiResponse({
        message: 'Background job status loaded.',
        data: {
          videoId: record.videoId,
          jobId,
          status: record.status,
          progress: record.progress ?? 0,
          attempts: record.attempts ?? 0,
          retryable: record.retryable ?? false,
          failureCode: record.failureCode ?? null,
          message: record.failureMessage ?? getFailureMessage(record.failureCode),
        },
      }),
    );
  });

  const listComments: RequestHandler = asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    const videoId = queryString(req.params.videoId);
    if (!videoId) throw new AppError(400, 'Video ID is invalid.');
    await getOwnedVideo(userId, videoId);

    const page = toPositiveInteger(req.query.page, 1);
    const limit = Math.min(50, toPositiveInteger(req.query.limit, 20));
    const rawSort = queryString(req.query.sortBy);
    const sortBy = rawSort === 'likes' ? 'likes' : 'time';
    const rawOrder = queryString(req.query.order);
    const order = rawOrder === 'asc' ? 'asc' : 'desc';
    const search = queryString(req.query.search)?.trim();
    const importStatus = await dao.findCommentImportForUser(userId, videoId);
    const currentTime = now();
    const stale =
      importStatus?.fetchedAt !== null &&
      importStatus?.fetchedAt !== undefined &&
      importStatus.fetchedAt.getTime() <= currentTime.getTime() - COMMENT_DATA_MAX_AGE_MS;
    const freshCommentsAvailable = Boolean(importStatus?.fetchedAt) && !stale;
    const result = freshCommentsAvailable
      ? await dao.listCommentsForVideo(userId, videoId, {
          page,
          limit,
          sortBy,
          order,
          ...(search ? { search } : {}),
        })
      : { comments: [], total: 0 };

    res.status(200).json(
      apiResponse({
        message: 'Comments loaded.',
        data: {
          videoId,
          status: importStatus?.status ?? 'not-imported',
          stale,
          fetchedAt: importStatus?.fetchedAt?.toISOString() ?? null,
          comments: result.comments,
          pagination: {
            page,
            limit,
            total: result.total,
            totalPages: Math.ceil(result.total / limit),
          },
        },
      }),
    );
  });

  const importComments: RequestHandler<ParamsDictionary> = asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    const videoId = queryString(req.params.videoId);
    if (!videoId) throw new AppError(400, 'Video ID is invalid.');
    const { channel } = await getOwnedVideo(userId, videoId);
    const startedAt = now();
    const lockId = createLockId();
    const lock = await dao.acquireCommentImportLock(
      userId,
      videoId,
      lockId,
      new Date(startedAt.getTime() + COMMENT_IMPORT_LOCK_MS),
      startedAt,
    );

    if (lock.status === 'busy' || lock.status === 'cooldown') {
      rejectBusyImport(
        res,
        lock.retryAfterSeconds,
        lock.status === 'cooldown'
          ? 'Please wait before importing comments for this video again.'
          : 'A comments import is already in progress for this video.',
      );
    }

    if (jobs) {
      const jobId = `comment-import-${lockId}`;
      await dao.setCommentImportJob(userId, videoId, lockId, jobId, startedAt);
      try {
        await jobs.enqueueCommentImport(
          { kind: 'comment-import', userId, videoId, lockId },
          jobId,
        );
      } catch (error: unknown) {
        await dao.failCommentImport(
          userId,
          videoId,
          lockId,
          'error',
          'redis-unavailable',
          now(),
        );
        throw error;
      }
      res.status(202).json(
        apiResponse({
          message: 'Comments import queued.',
          data: {
            videoId,
            jobId,
            status: 'queued',
            progress: 0,
            isImporting: true,
            retryable: true,
            message: null,
          },
        }),
      );
      return;
    }

    let comments;
    try {
      comments = await youtube.fetchVideoComments(videoId, channel.channel.id);
    } catch (error: unknown) {
      const failureCode = getFailureCode(error);
      await dao.failCommentImport(
        userId,
        videoId,
        lockId,
        failureCode === 'comments-disabled' ? 'disabled' : 'error',
        failureCode,
        new Date(now().getTime() + COMMENT_IMPORT_COOLDOWN_MS),
      );
      throw error;
    }

    const fetchedAt = now();
    await dao.saveImportedComments(
      userId,
      videoId,
      lockId,
      comments,
      fetchedAt,
      new Date(fetchedAt.getTime() + COMMENT_IMPORT_COOLDOWN_MS),
    );
    res.status(200).json(
      apiResponse({
        message: 'Comments imported.',
        data: {
          videoId,
          status: 'completed',
          stale: false,
          fetchedAt: fetchedAt.toISOString(),
          totalComments: comments.length,
          cooldownUntil: new Date(fetchedAt.getTime() + COMMENT_IMPORT_COOLDOWN_MS).toISOString(),
          isImporting: false,
          message: null,
        },
      }),
    );
  });

  return { getStatus, getJob, listComments, importComments };
};
