import { measure } from './usage.service.js';
import { Queue, Worker, UnrecoverableError } from 'bullmq';
import type { CommentResource } from '../types/comment.types.js';
import type * as channelDao from '../dao/channel.dao.js';
import type * as commentDao from '../dao/comment.dao.js';
import type { YouTubeService } from './youtube.service.js';
import type { GeminiService } from './gemini.service.js';
import type { AnalysisComment, InsightFailureCode, InsightItem } from '../types/insight.types.js';
import type * as insightDao from '../dao/insight.dao.js';
import { AppError } from '../utils/AppError.js';

export interface CommentImportJobData {
  kind: 'comment-import';
  userId: string;
  videoId: string;
  lockId: string;
}

export interface InsightAnalysisJobData {
  kind: 'insight-analysis';
  userId: string;
  videoId: string;
  sourceVersion: string;
}

export type BackgroundJobData = CommentImportJobData | InsightAnalysisJobData;

export interface BackgroundJobManager {
  enqueueCommentImport(data: CommentImportJobData, jobId: string): Promise<void>;
  enqueueInsightAnalysis(data: InsightAnalysisJobData, jobId: string): Promise<void>;
  close(): Promise<void>;
}

const QUEUE_NAME = 'creatorpilot-background';

export const getJobFailure = (
  error: unknown,
): {
  code: 'comments-disabled' | 'video-unavailable' | 'permission-denied' | 'quota-exceeded' | 'upstream-error';
  message: string;
  retryable: boolean;
} => {
  if (error instanceof AppError) {
    if (error.statusCode === 409) {
      return {
        code: 'comments-disabled',
        message: 'Comments are disabled for this video.',
        retryable: false,
      };
    }
    if (error.statusCode === 404) {
      return {
        code: 'video-unavailable',
        message: 'The video is no longer available on YouTube.',
        retryable: false,
      };
    }
    if (error.statusCode === 429 || error.message.toLowerCase().includes('quota')) {
      return {
        code: 'quota-exceeded',
        message: 'YouTube data quota is currently unavailable. Try again later.',
        retryable: false,
      };
    }
    if (error.statusCode === 403) {
      return {
        code: 'permission-denied',
        message: 'YouTube denied permission to import comments.',
        retryable: false,
      };
    }
  }
  return {
    code: 'upstream-error',
    message: 'Comments could not be imported. Try again later.',
    retryable: true,
  };
};

export const createBackgroundJobs = ({
  redisUrl,
  dao,
  youtube,
  gemini,
  usageModel,
  geminiConfigured = Boolean(gemini),
  queueName = QUEUE_NAME,
}: {
  redisUrl: string;
  queueName?: string;
  dao: Pick<typeof channelDao, 'findChannelForUser' | 'findVideoForUser' | 'findTranscriptForVideo'> &
    Pick<
      typeof commentDao,
      'setCommentImportProgress' | 'failCommentImportJob' | 'saveImportedComments' | 'findCommentsForAnalysis'
    > &
    Pick<
      typeof insightDao,
      'findInsightForUser' | 'setInsightProgress' | 'saveInsightResult' | 'failInsightJob'
    >;
  youtube: Pick<YouTubeService, 'fetchVideoComments'>;
  gemini?: GeminiService;
  usageModel?: string;
  geminiConfigured?: boolean;
}): BackgroundJobManager => {
  const queue = new Queue<BackgroundJobData>(queueName, {
    connection: { url: redisUrl },
  });
  let backgroundErrorLogged = false;
  const logBackgroundErrorOnce = (error: Error) => {
    if (backgroundErrorLogged) return;
    backgroundErrorLogged = true;
    console.error(
      'Background job error:',
      process.env.NODE_ENV === 'production' ? 'Queue operation failed' : error,
    );
  };
  queue.on('error', logBackgroundErrorOnce);

  const worker = new Worker<BackgroundJobData>(
    queueName,
    async (job) => {
      const data = job.data;
      if (data.kind === 'insight-analysis') {
        if (dao.findInsightForUser) {
          const active = await dao.findInsightForUser(data.userId, data.videoId);
          if (
            !active ||
            active.jobId !== job.id ||
            active.sourceVersion !== data.sourceVersion ||
            !['queued', 'running'].includes(active.status)
          )
            return { analyzed: 0 };
        }
        await dao.setInsightProgress(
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
          await dao.failInsightJob(
            data.userId,
            data.videoId,
            job.id ?? '',
            'disconnected',
            'The channel was disconnected or this video is no longer available.',
            false,
            job.attemptsStarted,
          );
          throw new AppError(409, 'The channel was disconnected or this video is no longer available.');
        }
        if (!geminiConfigured || !gemini) {
          await dao.failInsightJob(
            data.userId,
            data.videoId,
            job.id ?? '',
            'missing-key',
            'Gemini analysis is not configured.',
            false,
            job.attemptsStarted,
          );
          throw new AppError(503, 'Gemini analysis is not configured.');
        }

        const stored = await dao.findCommentsForAnalysis(data.userId, data.videoId);
        const seen = new Set<string>();
        const cleaned: AnalysisComment[] = [];
        for (const comment of stored) {
          const text = comment.text.trim().replace(/\s+/g, ' ');
          const lower = text.toLocaleLowerCase();
          const spam =
            !text ||
            text.length < 3 ||
            /(?:https?:\/\/|www\.)/i.test(text) ||
            /^(?:subscribe|subscribed|first|nice|cool|great|thanks|thank you)[!. ]*$|👍+|😂+/iu.test(text);
          const key = lower;
          if (spam || seen.has(key)) continue;
          seen.add(key);
          cleaned.push({
            id: comment.id,
            text: text.slice(0, 500),
            likeCount: comment.likeCount,
            replyCount: comment.replyCount,
          });
          if (cleaned.length >= 150) break;
        }
        if (cleaned.length === 0) {
          await dao.failInsightJob(
            data.userId,
            data.videoId,
            job.id ?? '',
            'no-comments',
            'No usable comments are available for analysis.',
            false,
            job.attemptsStarted,
          );
          throw new AppError(409, 'No usable comments are available for analysis.');
        }
        if (cleaned.length < 5) {
          await dao.failInsightJob(
            data.userId,
            data.videoId,
            job.id ?? '',
            'too-few-comments',
            'At least 5 usable comments are needed for audience analysis.',
            false,
            job.attemptsStarted,
          );
          throw new AppError(409, 'At least 5 usable comments are needed for audience analysis.');
        }

        await dao.setInsightProgress(
          data.userId,
          data.videoId,
          job.id ?? '',
          35,
          'running',
          job.attemptsStarted,
        );
        const transcript = await dao.findTranscriptForVideo(data.userId, data.videoId);
        let generated;
        try {
          const analyze = (report?: (i: number, o: number) => void) =>
            gemini.analyzeComments({
              report,
              comments: cleaned,
              transcript: transcript?.text ?? null,
              videoTitle: video.snippet.title,
            });
          generated = usageModel
            ? await measure(data.userId, 'insights', usageModel, analyze)
            : await analyze();
        } catch (error: unknown) {
          let code: InsightFailureCode = 'upstream-error';
          let message = 'Audience insights could not be generated. Try again later.';
          let retryable = true;
          if (error instanceof AppError) {
            if (error.statusCode === 429) {
              code = 'rate-limited';
              message = 'Gemini quota or rate limit was reached. Try again later.';
              retryable = false;
            } else if (error.statusCode === 502) {
              code = 'invalid-response';
              message = 'Gemini returned an invalid or incomplete response.';
            } else if (error.statusCode === 503) {
              code = 'missing-key';
              message = 'Gemini analysis is not configured.';
              retryable = false;
            }
          }
          if (retryable && job.attemptsStarted < (job.opts.attempts ?? 1)) {
            await dao.setInsightProgress(
              data.userId,
              data.videoId,
              job.id ?? '',
              10,
              'queued',
              job.attemptsStarted,
            );
            throw error;
          }
          await dao.failInsightJob(
            data.userId,
            data.videoId,
            job.id ?? '',
            code,
            message,
            retryable,
            job.attemptsStarted,
          );
          if (!retryable) throw new UnrecoverableError(message);
          throw error;
        }

        await dao.setInsightProgress(
          data.userId,
          data.videoId,
          job.id ?? '',
          85,
          'running',
          job.attemptsStarted,
        );
        const existingIds = new Set(cleaned.map((comment) => comment.id));
        const merged = new Map<string, InsightItem>();
        for (const raw of generated.items.slice(0, 8)) {
          if ((raw.kind !== 'question' && raw.kind !== 'topic') || typeof raw.title !== 'string') continue;
          const title = raw.title.trim().slice(0, 200);
          if (!title) continue;
          const ids = Array.isArray(raw.supportingCommentIds)
            ? [
                ...new Set(
                  raw.supportingCommentIds.filter((id) => typeof id === 'string' && existingIds.has(id)),
                ),
              ]
            : [];
          const key = `${raw.kind}:${title.toLocaleLowerCase()}`;
          const previous = merged.get(key);
          const supportingCommentIds = previous
            ? [...new Set([...previous.supportingCommentIds, ...ids])]
            : ids;
          merged.set(key, {
            kind: raw.kind,
            title,
            count: supportingCommentIds.length,
            supportingCommentIds,
            answeredInTranscript: Boolean(raw.answeredInTranscript),
            inference: Boolean(raw.inference) || supportingCommentIds.length === 0,
            ...(typeof raw.summary === 'string' ? { summary: raw.summary.slice(0, 1000) } : {}),
          });
        }
        const items = [...merged.values()];
        await dao.saveInsightResult(
          data.userId,
          data.videoId,
          job.id ?? '',
          data.sourceVersion,
          items,
          new Date(),
        );
        return { analyzed: items.length };
      }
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

      await dao.setCommentImportProgress(
        data.userId,
        data.videoId,
        job.id ?? '',
        35,
        'running',
        job.attemptsStarted,
      );
      let comments: CommentResource[];
      try {
        const fetchComments = () => youtube.fetchVideoComments(data.videoId, channel.channel.id);
        comments = usageModel
          ? await measure(data.userId, 'comments', 'youtube', fetchComments)
          : await fetchComments();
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

      await dao.setCommentImportProgress(
        data.userId,
        data.videoId,
        job.id ?? '',
        85,
        'running',
        job.attemptsStarted,
      );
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
    if (
      canRetry ||
      error instanceof UnrecoverableError ||
      (error instanceof AppError && error.statusCode < 500)
    )
      return;
    if (data.kind === 'insight-analysis') {
      if (error.message.includes('disconnected') || error.message.includes('no longer available')) return;
      await dao.failInsightJob(
        data.userId,
        data.videoId,
        job.id ?? '',
        'upstream-error',
        'Audience insights could not be generated. Try again later.',
        true,
        job.attemptsMade,
      );
      return;
    }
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
    async enqueueInsightAnalysis(data, jobId) {
      try {
        await queue.add('insight-analysis', data, {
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
  };
};
