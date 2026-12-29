import { Queue, Worker } from 'bullmq';
import type { CommentResource } from '../types/comment.types.js';
import type * as channelDao from '../dao/channel.dao.js';
import type * as commentDao from '../dao/comment.dao.js';
import type { YouTubeService } from './youtube.service.js';
import { AppError } from '../utils/AppError.js';

export interface CommentImportJobData {
  kind: 'comment-import';
  userId: string;
  videoId: string;
  lockId: string;
}

export interface BackgroundJobManager {
  enqueueCommentImport(data: CommentImportJobData, jobId: string): Promise<void>;
  close(): Promise<void>;
}

const QUEUE_NAME = 'creatorpilot-background';

export const getJobFailure = (error: unknown): {
  code: 'comments-disabled' | 'video-unavailable' | 'permission-denied' | 'quota-exceeded' | 'upstream-error';
  message: string;
  retryable: boolean;
} => {
  if (error instanceof AppError) {
    if (error.statusCode === 409) {
      return { code: 'comments-disabled', message: 'Comments are disabled for this video.', retryable: false };
    }
    if (error.statusCode === 404) {
      return { code: 'video-unavailable', message: 'The video is no longer available on YouTube.', retryable: false };
    }
    if (error.statusCode === 429 || error.message.toLowerCase().includes('quota')) {
      return { code: 'quota-exceeded', message: 'YouTube data quota is currently unavailable. Try again later.', retryable: false };
    }
    if (error.statusCode === 403) {
      return { code: 'permission-denied', message: 'YouTube denied permission to import comments.', retryable: false };
    }
  }
  return { code: 'upstream-error', message: 'Comments could not be imported. Try again later.', retryable: true };
};

export const createBackgroundJobs = ({
  redisUrl,
  dao,
  youtube,
  queueName = QUEUE_NAME,
}: {
  redisUrl: string;
  queueName?: string;
  dao: Pick<
    typeof channelDao,
    'findChannelForUser' | 'findVideoForUser'
  > &
    Pick<
      typeof commentDao,
      'setCommentImportProgress' | 'failCommentImportJob' | 'saveImportedComments'
    >;
  youtube: Pick<YouTubeService, 'fetchVideoComments'>;
}): BackgroundJobManager => {
  const queue = new Queue<CommentImportJobData>(queueName, {
    connection: { url: redisUrl },
  });
  let backgroundErrorLogged = false;
  const logBackgroundErrorOnce = (error: Error) => {
    if (backgroundErrorLogged) return;
    backgroundErrorLogged = true;
    console.error('Background job error:', error);
  };
  queue.on('error', logBackgroundErrorOnce);

  const worker = new Worker<CommentImportJobData>(
    queueName,
    async (job) => {
      const data = job.data;
      if (data.kind !== 'comment-import') {
        throw new AppError(400, 'Unsupported background job.');
      }

      await dao.setCommentImportProgress(
        data.userId,
        data.videoId,
        job.id ?? '',
        10,
        'running',
        job.attemptsStarted,
      );

      const channel = await dao.findChannelForUser(data.userId);
      const video = await dao.findVideoForUser(data.userId, data.videoId);
      if (!channel || !video || video.snippet.channelId !== channel.channel.id) {
        await dao.failCommentImportJob(
          data.userId,
          data.videoId,
          job.id ?? '',
          'disconnected',
          'The channel was disconnected or this video is no longer available.',
          false,
          new Date(Date.now()),
          job.attemptsStarted,
        );
        throw new AppError(409, 'The channel was disconnected or this video is no longer available.');
      }

      await dao.setCommentImportProgress(data.userId, data.videoId, job.id ?? '', 35, 'running', job.attemptsStarted);
      let comments: CommentResource[];
      try {
        comments = await youtube.fetchVideoComments(data.videoId, channel.channel.id);
      } catch (error: unknown) {
        const failure = getJobFailure(error);
        if (!failure.retryable) {
          await dao.failCommentImportJob(
            data.userId,
            data.videoId,
            job.id ?? '',
            failure.code,
            failure.message,
            false,
            new Date(Date.now() + 60_000),
            job.attemptsStarted,
          );
          throw new AppError(409, failure.message);
        }
        throw error;
      }

      await dao.setCommentImportProgress(data.userId, data.videoId, job.id ?? '', 85, 'running', job.attemptsStarted);
      await dao.saveImportedComments(
        data.userId,
        data.videoId,
        data.lockId,
        comments,
        new Date(),
        new Date(Date.now() + 60_000),
      );
      return { imported: comments.length };
    },
    {
      connection: { url: redisUrl, maxRetriesPerRequest: null },
      concurrency: 3,
      lockDuration: 120_000,
    },
  );

  worker.on('error', logBackgroundErrorOnce);
  worker.on('ready', () => {
    backgroundErrorLogged = false;
  });
  worker.on('failed', async (job, error) => {
    if (!job) return;
    const data = job.data;
    const canRetry = job.attemptsMade < (job.opts.attempts ?? 1);
    if (canRetry) return;
    if (error.message.includes('disconnected') || error.message.includes('no longer available')) {
      return;
    }
    const failure = getJobFailure(error);
    await dao.failCommentImportJob(
      data.userId,
      data.videoId,
      job.id ?? '',
      failure.code,
      failure.message,
      failure.retryable,
      new Date(Date.now() + 60_000),
      job.attemptsMade,
    );
  });

  return {
    async enqueueCommentImport(data, jobId) {
      try {
        await queue.add('comment-import', data, {
          jobId,
          attempts: 3,
          backoff: { type: 'exponential', delay: 30_000 },
          removeOnComplete: { count: 1000, age: 24 * 60 * 60 },
          removeOnFail: { count: 1000, age: 7 * 24 * 60 * 60 },
        });
      } catch (error: unknown) {
        logBackgroundErrorOnce(error instanceof Error ? error : new Error(String(error)));
        throw new AppError(503, 'Background processing is unavailable. Please try again.');
      }
    },
    async close() {
      await worker.close();
      await queue.close();
    },
  };
};
