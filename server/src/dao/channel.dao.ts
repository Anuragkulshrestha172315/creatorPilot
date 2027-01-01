import {Idea,Style,Script,Task,Revision,Thread,Message} from '../models/Studio.js';
import mongoose, { Types } from 'mongoose';
import { ChannelModel } from '../models/Channel.js';
import { VideoModel } from '../models/Video.js';
import { CommentModel } from '../models/Comment.js';
import { CommentImportModel } from '../models/CommentImport.js';
import { YouTubeOAuthCredentialModel } from '../models/YouTubeOAuthCredential.js';
import { InsightModel } from '../models/Insight.js';
import { AppError } from '../utils/AppError.js';
import type {
  ChannelDocument,
  ChannelResource,
  FetchedChannelData,
  VideoListOptions,
  VideoRecord,
  VideoResource,
  VideoSortBy,
  VideoTranscript,
} from '../types/channel.types.js';
import type { YouTubeOAuthCredentialResource } from '../types/youtubeOAuth.types.js';

export type ChannelLockResult =
  | { status: 'acquired' }
  | { status: 'already-connected' }
  | { status: 'not-connected' }
  | { status: 'busy' | 'cooldown'; retryAfterSeconds: number };

export interface StoredChannel {
  channel: ChannelResource;
  uploadsPlaylistId: string;
  fetchedAt: Date;
}

export interface StoredVideosPage {
  videos: VideoResource[];
  total: number;
}

const userObjectId = (userId: string): Types.ObjectId => new Types.ObjectId(userId);

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === 11000;

const safeRetrySeconds = (until: Date | undefined, now: Date): number =>
  Math.max(1, Math.ceil(((until?.getTime() ?? now.getTime() + 1_000) - now.getTime()) / 1_000));

const findLockState = (userId: string) =>
  ChannelModel.findOne({ userId })
    .select('+refreshLockId +refreshLockUntil +refreshCooldownUntil')
    .exec();

const toChannelResource = (record: ChannelDocument): StoredChannel | null => {
  if (
    !record.channelId ||
    !record.uploadsPlaylistId ||
    !record.snippet ||
    !record.statistics ||
    !record.fetchedAt
  ) {
    return null;
  }

  return {
    channel: {
      kind: 'youtube#channel',
      id: record.channelId,
      snippet: record.snippet,
      statistics: record.statistics,
    },
    uploadsPlaylistId: record.uploadsPlaylistId,
    fetchedAt: record.fetchedAt,
  };
};

const toVideoResource = (record: VideoRecord): VideoResource => ({
  kind: 'youtube#video',
  id: record.videoId,
  snippet: record.snippet,
  statistics: record.statistics,
  contentDetails: record.contentDetails,
  hasTranscript: record.transcript?.source==='youtube' ?
    +record.transcript.updatedAt>Date.now()-30*86400000 : record.hasTranscript ?? Boolean(record.transcript?.text),
});

const connectLockFilter = (userId: string, now: Date) => ({
  userId,
  channelId: { $exists: false },
  $or: [
    { refreshLockUntil: { $exists: false } },
    { refreshLockUntil: { $lte: now } },
  ],
});

export const acquireConnectLock = async (
  userId: string,
  lockId: string,
  lockUntil: Date,
  now: Date,
): Promise<ChannelLockResult> => {
  const existing = await findLockState(userId);
  if (existing?.channelId) return { status: 'already-connected' };

  if (existing) {
    const claimed = await ChannelModel.findOneAndUpdate(
      connectLockFilter(userId, now),
      { $set: { refreshLockId: lockId, refreshLockUntil: lockUntil } },
      { returnDocument: 'after' },
    ).exec();
    if (claimed) return { status: 'acquired' };

    const latest = await findLockState(userId);
    if (latest?.channelId) return { status: 'already-connected' };
    return {
      status: 'busy',
      retryAfterSeconds: safeRetrySeconds(latest?.refreshLockUntil, now),
    };
  }

  try {
    await ChannelModel.create({
      userId: userObjectId(userId),
      refreshLockId: lockId,
      refreshLockUntil: lockUntil,
    });
    return { status: 'acquired' };
  } catch (error: unknown) {
    if (!isDuplicateKeyError(error)) throw error;

    const latest = await findLockState(userId);
    if (latest?.channelId) return { status: 'already-connected' };
    if (!latest) return { status: 'busy', retryAfterSeconds: 1 };

    const claimed = await ChannelModel.findOneAndUpdate(
      connectLockFilter(userId, now),
      { $set: { refreshLockId: lockId, refreshLockUntil: lockUntil } },
      { returnDocument: 'after' },
    ).exec();
    if (claimed) return { status: 'acquired' };

    const current = await findLockState(userId);
    if (current?.channelId) return { status: 'already-connected' };
    return {
      status: 'busy',
      retryAfterSeconds: safeRetrySeconds(current?.refreshLockUntil, now),
    };
  }
};

export const acquireRefreshLock = async (
  userId: string,
  lockId: string,
  lockUntil: Date,
  now: Date,
): Promise<ChannelLockResult> => {
  const claimed = await ChannelModel.findOneAndUpdate(
    {
      userId,
      channelId: { $exists: true },
      $and: [
        {
          $or: [
            { refreshLockUntil: { $exists: false } },
            { refreshLockUntil: { $lte: now } },
          ],
        },
        {
          $or: [
            { refreshCooldownUntil: { $exists: false } },
            { refreshCooldownUntil: { $lte: now } },
          ],
        },
      ],
    },
    { $set: { refreshLockId: lockId, refreshLockUntil: lockUntil } },
    { returnDocument: 'after' },
  ).exec();
  if (claimed) return { status: 'acquired' };

  const current = await findLockState(userId);
  if (!current?.channelId) return { status: 'not-connected' };
  if (current.refreshLockUntil && current.refreshLockUntil > now) {
    return {
      status: 'busy',
      retryAfterSeconds: safeRetrySeconds(current.refreshLockUntil, now),
    };
  }
  if (current.refreshCooldownUntil && current.refreshCooldownUntil > now) {
    return {
      status: 'cooldown',
      retryAfterSeconds: safeRetrySeconds(current.refreshCooldownUntil, now),
    };
  }

  return { status: 'busy', retryAfterSeconds: 1 };
};

export const releaseChannelLock = async (userId: string, lockId: string): Promise<void> => {
  await ChannelModel.deleteOne({
    userId,
    channelId: { $exists: false },
    refreshLockId: lockId,
  }).exec();
  await ChannelModel.updateOne(
    { userId, refreshLockId: lockId },
    { $unset: { refreshLockId: 1, refreshLockUntil: 1 } },
  ).exec();
};

export const saveFetchedChannelData = async (
  userId: string,
  lockId: string,
  fetched: FetchedChannelData,
  fetchedAt: Date,
  cooldownUntil: Date,
): Promise<void> => {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const channelResult = await ChannelModel.updateOne(
        { userId, refreshLockId: lockId },
        {
          $set: {
            channelId: fetched.channel.id,
            uploadsPlaylistId: fetched.uploadsPlaylistId,
            // YouTube permits blank descriptions. Required string fields reject an empty string.
            snippet: {
              ...fetched.channel.snippet,
              description: fetched.channel.snippet.description || 'No description provided.',
            },
            statistics: fetched.channel.statistics,
            fetchedAt,
            refreshCooldownUntil: cooldownUntil,
          },
          $unset: { refreshLockId: 1, refreshLockUntil: 1 },
        },
        { session, runValidators: true },
      ).exec();

      if (channelResult.modifiedCount !== 1) {
        throw new AppError(409, 'The channel operation was cancelled.');
      }

      const user = userObjectId(userId);
      await VideoModel.updateMany({ userId: user }, { $set: { isLatest: false } }, { session }).exec();
      if (fetched.videos.length > 0) {
        await VideoModel.bulkWrite(
          fetched.videos.map((video) => ({
            updateOne: {
              filter: { userId: user, videoId: video.id },
              update: {
                $set: {
                  channelId: video.snippet.channelId,
                  snippet: {
                    ...video.snippet,
                    description: video.snippet.description || 'No description provided.',
                  },
                  statistics: video.statistics,
                  contentDetails: video.contentDetails,
                  isLatest: true,
                },
                $setOnInsert: { userId: user, videoId: video.id },
              },
              upsert: true,
            },
          })),
          { session, ordered: true },
        );
      }

      const currentVideoIds = fetched.videos.map((video) => video.id);
      await VideoModel.deleteMany(
        { userId: user, videoId: { $nin: currentVideoIds }, hasTranscript: { $ne: true } },
        { session },
      ).exec();
      await CommentModel.deleteMany(
        { userId: user, videoId: { $nin: currentVideoIds } },
        { session },
      ).exec();
      await CommentImportModel.deleteMany(
        { userId: user, videoId: { $nin: currentVideoIds } },
        { session },
      ).exec();
      await InsightModel.deleteMany(
        { userId: user, videoId: { $nin: currentVideoIds } },
        { session },
      ).exec();
    });
  } finally {
    await session.endSession();
  }
};

export const findChannelForUser = async (userId: string): Promise<StoredChannel | null> => {
  const record = await ChannelModel.findOne({ userId })
    .select('+uploadsPlaylistId')
    .exec();
  return record ? toChannelResource(record) : null;
};

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const sortFields: Record<VideoSortBy, string> = {
  publishedAt: 'snippet.publishedAt',
  views: 'statistics.viewCount',
  likes: 'statistics.likeCount',
  comments: 'statistics.commentCount',
  title: 'snippet.title',
};

export const listVideosForUser = async (
  userId: string,
  options: VideoListOptions,
): Promise<StoredVideosPage> => {
  const filter: Record<string, unknown> = { userId };
  if (options.search) {
    const pattern = new RegExp(escapeRegex(options.search), 'i');
    filter.$or = [{ 'snippet.title': pattern }, { 'snippet.description': pattern }];
  }

  filter.isLatest = { $ne: false };
  const total = await VideoModel.countDocuments(filter).exec();
  const videos = await VideoModel.find(filter)
    .select('-transcript.text')
    .sort({
      [sortFields[options.sortBy]]: options.order === 'asc' ? 1 : -1,
      videoId: 1,
    })
    .skip((options.page - 1) * options.limit)
    .limit(options.limit)
    .exec();

  return { videos: videos.map(toVideoResource), total };
};

export const findVideoForUser = async (
  userId: string,
  videoId: string,
): Promise<VideoResource | null> => {
  const video = await VideoModel.findOne({ userId, videoId }).select('-transcript.text').exec();
  return video ? toVideoResource(video) : null;
};

export const findTranscriptForVideo = async (
  userId: string,
  videoId: string,
): Promise<VideoRecord['transcript'] | null> => {
  const video = await VideoModel.findOne({ userId, videoId }).select('transcript').exec();
  if(video?.transcript?.source==='youtube' && +video.transcript.updatedAt<=Date.now()-30*86400000)return null;
  return video?.transcript ?? null;
};

export const findYouTubeOAuthCredentialForUser = async (
  userId: string,
): Promise<YouTubeOAuthCredentialResource | null> => {
  const record = await YouTubeOAuthCredentialModel.findOne({ userId })
    .select('+encryptedRefreshToken')
    .exec();
  return record
    ? { channelId: record.channelId, encryptedRefreshToken: record.encryptedRefreshToken }
    : null;
};

export const saveYouTubeOAuthCredentialForUser = async (
  userId: string,
  channelId: string,
  encryptedRefreshToken: string,
): Promise<void> => {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const ownsChannel = await ChannelModel.exists({
        userId: userObjectId(userId),
        channelId,
      }).session(session).exec();
      if (!ownsChannel) {
        throw new AppError(409, 'The connected channel changed before YouTube authorization completed.');
      }

      await YouTubeOAuthCredentialModel.updateOne(
        { userId },
        { $set: { channelId, encryptedRefreshToken } },
        { upsert: true, runValidators: true, session },
      ).exec();
    });
  } finally {
    await session.endSession();
  }
};

export const deleteYouTubeOAuthCredentialForUser = async (userId: string): Promise<void> => {
  await YouTubeOAuthCredentialModel.deleteOne({ userId }).exec();
};

export const saveTranscriptForVideo = async (
  userId: string,
  videoId: string,
  text: string,
  updatedAt: Date,
  source: VideoTranscript['source'] = 'manual',
): Promise<void> => {
  const result = await VideoModel.updateOne(
    { userId, videoId },
    { $set: { transcript: { text, source, updatedAt }, hasTranscript: true } },
    { runValidators: true },
  ).exec();
  if (result.matchedCount !== 1) throw new AppError(404, 'Video was not found.');
  await InsightModel.deleteOne({ userId, videoId }).exec();
};

export const deleteTranscriptForVideo = async (userId: string, videoId: string): Promise<void> => {
  await VideoModel.updateOne(
    { userId, videoId },
    { $unset: { transcript: 1 }, $set: { hasTranscript: false } },
  ).exec();
  await InsightModel.deleteOne({ userId, videoId }).exec();
};

export const deleteChannelForUser = async (userId: string): Promise<void> => {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await Style.deleteOne({userId,'sourceVideoIds.0':{$exists:true}},{session});
      for(const model of [Idea,Script,Task,Revision,Thread,Message]) await model.collection.deleteMany({userId:new Types.ObjectId(userId)},{session});
      await ChannelModel.deleteOne({ userId }, { session }).exec();
      await VideoModel.deleteMany({ userId }, { session }).exec();
      await CommentModel.deleteMany({ userId }, { session }).exec();
      await CommentImportModel.deleteMany({ userId }, { session }).exec();
      await InsightModel.deleteMany({ userId }, { session }).exec();
      await YouTubeOAuthCredentialModel.deleteOne({ userId }, { session }).exec();
    });
  } finally {
    await session.endSession();
  }
};
