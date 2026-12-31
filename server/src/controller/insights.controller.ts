import { createHash, randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import type * as channelDao from '../dao/channel.dao.js';
import type * as commentDao from '../dao/comment.dao.js';
import type * as insightDao from '../dao/insight.dao.js';
import type { BackgroundJobManager } from '../services/backgroundJobs.service.js';
import { AppError } from '../utils/AppError.js';
import { apiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const CHANNEL_DATA_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

type InsightsDao = Pick<
  typeof channelDao,
  'findChannelForUser' | 'findVideoForUser' | 'findTranscriptForVideo'
> &
  Pick<typeof commentDao, 'findCommentsForAnalysis' | 'findCommentImportForUser'> &
  Pick<
    typeof insightDao,
    | 'findInsightForUser'
    | 'setInsightJob'
    | 'failInsightJob'
    | 'listAnalyzedVideosForUser'
  >;

interface InsightsControllerDependencies {
  dao: InsightsDao;
  jobs: BackgroundJobManager;
  geminiConfigured: boolean;
  model?: string;
  now?: () => Date;
  createLockId?: () => string;
}

const getUserId = (request: Parameters<RequestHandler>[0]): string => {
  if (!request.authUser?.id) throw new AppError(401, 'Authentication is required.');
  return request.authUser.id;
};

const getVideoId = (request: Parameters<RequestHandler>[0]): string => {
  const videoId = request.params.videoId;
  if (typeof videoId !== 'string') throw new AppError(400, 'Video ID is invalid.');
  return videoId;
};

export const createInsightsController = ({
  dao,
  jobs,
  geminiConfigured,
  model = 'gemini-3.1-flash-lite',
  now = () => new Date(),
  createLockId = randomUUID,
}: InsightsControllerDependencies) => {
  const getOwnedVideo = async (userId: string, videoId: string) => {
    const channel = await dao.findChannelForUser(userId);
    if (!channel) throw new AppError(404, 'No YouTube channel is connected.');
    if (channel.fetchedAt.getTime() <= now().getTime() - CHANNEL_DATA_MAX_AGE_MS) {
      throw new AppError(409, 'Channel data is older than 30 days. Refresh the channel before analysis.');
    }
    const video = await dao.findVideoForUser(userId, videoId);
    if (!video || video.snippet.channelId !== channel.channel.id) {
      throw new AppError(404, 'Video was not found.');
    }
    return video;
  };

  const analyze: RequestHandler = asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    const videoId = getVideoId(req);
    const video = await getOwnedVideo(userId, videoId);
    const importState = await dao.findCommentImportForUser(userId, videoId);
    if (!importState?.fetchedAt) throw new AppError(409, 'Import comments before analyzing this video.');
    if (importState.fetchedAt.getTime() <= now().getTime() - CHANNEL_DATA_MAX_AGE_MS) {
      throw new AppError(409, 'Imported comments are older than 30 days. Re-import comments before analysis.');
    }

    const stored = await dao.findCommentsForAnalysis(userId, videoId);
    const transcript = await dao.findTranscriptForVideo(userId, videoId);
    const seen = new Set<string>();
    const cleaned = stored.filter((comment) => {
      const text = comment.text.trim().replace(/\s+/g, ' ');
      const lower = text.toLocaleLowerCase();
      if (
        !text ||
        text.length < 3 ||
        /(?:https?:\/\/|www\.)/i.test(text) ||
        /^(?:subscribe|subscribed|first|nice|cool|great|thanks|thank you)[!. ]*$|👍+|😂+/iu.test(text) ||
        seen.has(lower)
      ) return false;
      seen.add(lower);
      return true;
    }).slice(0, 150);

    const sourceVersion = createHash('sha256').update(JSON.stringify({
      comments: cleaned.map((comment) => [comment.id, comment.text]),
      transcript: transcript?.text ?? null,
      modelVersion: 'gemini-audience-v2', model, title: video.snippet.title,
    })).digest('hex');

    const existing = await dao.findInsightForUser(userId, videoId);
    if (
      existing?.status === 'completed' &&
      existing.sourceVersion === sourceVersion
    ) {
      res.status(200).json(apiResponse({
        message: 'Cached audience insights loaded.',
        data: {
          videoId,
          status: 'completed',
          progress: 100,
          attempts: existing.attempts,
          retryable: false,
          sourceVersion,
          analyzedAt: existing.analyzedAt?.toISOString() ?? null,
          items: existing.items,
        },
      }));
      return;
    }

    if (existing?.status === 'queued' || existing?.status === 'running') {
      res.setHeader('Retry-After', '30');
      throw new AppError(429, 'Audience insight analysis is already in progress.');
    }

    const lockId = createLockId();
    const jobId = `insight-analysis-${lockId}`;
    const expiresAt = new Date(CHANNEL_DATA_MAX_AGE_MS + Math.min(
      +importState.fetchedAt,
      transcript?.source === 'youtube' ? +transcript.updatedAt : +importState.fetchedAt,
    ));
    await dao.setInsightJob(userId, videoId, sourceVersion, jobId, now(), expiresAt);

    if (cleaned.length === 0) {
      await dao.failInsightJob(userId, videoId, jobId, 'no-comments', 'No usable comments are available for analysis.', false, 0);
      throw new AppError(409, 'No usable comments are available for analysis.');
    }
    if (cleaned.length < 5) {
      await dao.failInsightJob(userId, videoId, jobId, 'too-few-comments', 'At least 5 usable comments are needed for audience analysis.', false, 0);
      throw new AppError(409, 'At least 5 usable comments are needed for audience analysis.');
    }
    if (!geminiConfigured) {
      await dao.failInsightJob(userId, videoId, jobId, 'missing-key', 'Gemini analysis is not configured.', false, 0);
      throw new AppError(503, 'Gemini analysis is not configured.');
    }

    try {
      await jobs.enqueueInsightAnalysis(
        { kind: 'insight-analysis', userId, videoId, sourceVersion },
        jobId,
      );
    } catch (error: unknown) {
      await dao.failInsightJob(
        userId,
        videoId,
        jobId,
        'redis-unavailable',
        'Background processing is unavailable. Please try again.',
        true,
        0,
      );
      throw error;
    }

    res.status(202).json(apiResponse({
      message: 'Audience insight analysis queued.',
      data: {
        videoId,
        jobId,
        status: 'queued',
        progress: 0,
        attempts: 0,
        retryable: true,
        sourceVersion,
        analyzedAt: null,
        items: [],
      },
    }));
  });

  const getStatus: RequestHandler = asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    const videoId = getVideoId(req);
    await getOwnedVideo(userId, videoId);
    const imported = await dao.findCommentImportForUser(userId, videoId);
    const insight = imported?.fetchedAt && imported.fetchedAt.getTime() > now().getTime() - CHANNEL_DATA_MAX_AGE_MS
      ? await dao.findInsightForUser(userId, videoId) : null;
    let items = insight?.items ?? [];
    if (insight?.status === 'completed') {
      const comments = await dao.findCommentsForAnalysis(userId, videoId);
      const byId = new Map(comments.map((comment) => [comment.id, comment]));
      items = items.map((item) => ({
        ...item,
        ...(item.supportingCommentIds.length > 0
          ? {
              supportingComments: item.supportingCommentIds
                .map((id) => byId.get(id))
                .filter((comment): comment is typeof comments[number] => Boolean(comment))
                .map((comment) => ({ id: comment.id, text: comment.text })),
            }
          : { supportingComments: [] }),
      }));
    }
    res.status(200).json(apiResponse({
      message: insight ? 'Audience insights loaded.' : 'Audience insights have not been generated.',
      data: insight ? { ...insight, items } : {
        videoId,
        sourceVersion: null,
        status: 'not-analyzed',
        progress: 0,
        attempts: 0,
        retryable: false,
        analyzedAt: null,
        items: [],
      },
    }));
  });

  const list: RequestHandler = asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    const channel = await dao.findChannelForUser(userId);
    if (!channel) {
      res.status(200).json(apiResponse({
        message: 'No channel is connected.',
        data: { connected: false, stale: false, videos: [] },
      }));
      return;
    }
    if (channel.fetchedAt.getTime() <= now().getTime() - CHANNEL_DATA_MAX_AGE_MS) {
      res.status(200).json(apiResponse({
        message: 'Channel data must be refreshed.',
        data: { connected: true, stale: true, videos: [] },
      }));
      return;
    }
    const videos = await dao.listAnalyzedVideosForUser(userId);
    const ownedVideos = await Promise.all(videos.map(async (item) => ({
      ...item,
      video: await dao.findVideoForUser(userId, item.videoId),
      imported: await dao.findCommentImportForUser(userId, item.videoId),
    })));
    res.status(200).json(apiResponse({
      message: 'Analyzed videos loaded.',
      data: {
        connected: true,
        stale: false,
        videos: ownedVideos
          .filter((item) => item.video && item.imported?.fetchedAt && item.imported.fetchedAt.getTime() > now().getTime() - CHANNEL_DATA_MAX_AGE_MS)
          .map((item) => ({
            videoId: item.videoId,
            title: item.video?.snippet.title ?? 'Untitled video',
            publishedAt: item.video?.snippet.publishedAt ?? null,
            analyzedAt: item.analyzedAt?.toISOString() ?? null,
            topItems: item.items.slice(0, 3),
          })),
      },
    }));
  });

  return { analyze, getStatus, list };
};
