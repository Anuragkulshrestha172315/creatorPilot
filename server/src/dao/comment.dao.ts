import mongoose, { Types } from 'mongoose';
import { CommentImportModel } from '../models/CommentImport.js';
import { InsightModel } from '../models/Insight.js';
import { CommentModel } from '../models/Comment.js';
import { AppError } from '../utils/AppError.js';
import type {
  CommentImportFailureCode,
  CommentImportStatusValue,
  CommentListOptions,
  CommentResource,
  CommentRecord,
  StoredCommentsPage,
} from '../types/comment.types.js';

export type CommentImportLockResult =
  | { status: 'acquired' }
  | { status: 'busy' | 'cooldown'; retryAfterSeconds: number };

export interface StoredCommentImportStatus {
  status: CommentImportStatusValue;
  failureCode?: CommentImportFailureCode;
  fetchedAt: Date | null;
  lastAttemptAt: Date;
  totalComments: number;
  jobId?: string;
  progress?: number;
  attempts?: number;
  failureMessage?: string;
  retryable?: boolean;
  lockUntil?: Date;
  cooldownUntil?: Date;
}

const userObjectId = (userId: string): Types.ObjectId => new Types.ObjectId(userId);

const safeRetrySeconds = (until: Date | undefined, now: Date): number =>
  Math.max(1, Math.ceil(((until?.getTime() ?? now.getTime() + 1_000) - now.getTime()) / 1_000));

const findImportState = (userId: string, videoId: string) =>
  CommentImportModel.findOne({ userId, videoId })
    .select('+lockId +lockUntil +cooldownUntil +jobId +failureMessage +retryable')
    .exec();

const getLockStatus = (
  state: Awaited<ReturnType<typeof findImportState>>,
  now: Date,
): CommentImportLockResult => {
  if (state?.lockUntil && state.lockUntil > now) {
    return { status: 'busy', retryAfterSeconds: safeRetrySeconds(state.lockUntil, now) };
  }
  if (state?.cooldownUntil && state.cooldownUntil > now) {
    return { status: 'cooldown', retryAfterSeconds: safeRetrySeconds(state.cooldownUntil, now) };
  }
  return { status: 'busy', retryAfterSeconds: 1 };
};

const commentImportClaimFilter = (userId: string, videoId: string, now: Date) => ({
  userId,
  videoId,
  $and: [
    { $or: [{ lockUntil: { $exists: false } }, { lockUntil: { $lte: now } }] },
    { $or: [{ cooldownUntil: { $exists: false } }, { cooldownUntil: { $lte: now } }] },
  ],
});

export const recoverStaleCommentImportLock = async (
  userId: string,
  videoId: string,
  now: Date,
): Promise<void> => {
  const staleLease = {
    userId,
    videoId,
    $or: [{ lockUntil: { $exists: false } }, { lockUntil: { $lte: now } }],
  };
  await CommentImportModel.updateOne(
    {
      ...staleLease,
      status: 'running',
      progress: { $gte: 100 },
      fetchedAt: { $exists: true },
    },
    {
      $set: { status: 'completed', progress: 100 },
      $unset: { lockId: 1, lockUntil: 1, failureCode: 1, failureMessage: 1 },
    },
  ).exec();
  await CommentImportModel.updateOne(
    {
      ...staleLease,
      status: { $in: ['queued', 'running', 'importing'] },
    },
    {
      $set: {
        status: 'error',
        failureCode: 'interrupted',
        failureMessage: 'The previous comments import did not finish. Try again.',
        retryable: true,
      },
      $unset: { lockId: 1, lockUntil: 1, cooldownUntil: 1 },
    },
  ).exec();
};

export const acquireCommentImportLock = async (
  userId: string,
  videoId: string,
  lockId: string,
  lockUntil: Date,
  now: Date,
): Promise<CommentImportLockResult> => {
  await recoverStaleCommentImportLock(userId, videoId, now);
  const claim = await CommentImportModel.findOneAndUpdate(
    commentImportClaimFilter(userId, videoId, now),
    {
      $set: { status: 'importing', lockId, lockUntil, lastAttemptAt: now },
      $unset: { failureCode: 1, failureMessage: 1 },
    },
    { returnDocument: 'after', upsert: false },
  )
    .select('+lockUntil +cooldownUntil')
    .exec();
  if (claim) return { status: 'acquired' };

  try {
    await CommentImportModel.create({
      userId: userObjectId(userId),
      videoId,
      status: 'importing',
      lastAttemptAt: now,
      totalComments: 0,
      lockId,
      lockUntil,
    });
    return { status: 'acquired' };
  } catch (error: unknown) {
    if (
      typeof error !== 'object' ||
      error === null ||
      !('code' in error) ||
      error.code !== 11000
    ) {
      throw error;
    }

    const retriedClaim = await CommentImportModel.findOneAndUpdate(
      commentImportClaimFilter(userId, videoId, now),
      {
        $set: { status: 'importing', lockId, lockUntil, lastAttemptAt: now },
        $unset: { failureCode: 1, failureMessage: 1 },
      },
      { returnDocument: 'after' },
    )
      .select('+lockUntil +cooldownUntil')
      .exec();
    if (retriedClaim) return { status: 'acquired' };

    const state = await findImportState(userId, videoId);
    if (!state) throw error;
    return getLockStatus(state, now);
  }
};

export const failCommentImport = async (
  userId: string,
  videoId: string,
  lockId: string,
  status: Extract<CommentImportStatusValue, 'disabled' | 'error'>,
  failureCode: CommentImportFailureCode,
  cooldownUntil: Date,
): Promise<void> => {
  await CommentImportModel.updateOne(
    { userId, videoId, lockId },
    {
      $set: { status, failureCode, cooldownUntil },
      $unset: { lockId: 1, lockUntil: 1 },
    },
  ).exec();
};

  export const setCommentImportJob = async (
    userId: string,
    videoId: string,
    lockId: string,
    jobId: string,
    now: Date,
  ): Promise<void> => {
    await CommentImportModel.updateOne(
      { userId, videoId, lockId },
      { $set: { status: 'queued', jobId, progress: 0, attempts: 0, lastAttemptAt: now } },
    ).exec();
  };

  export const setCommentImportProgress = async (
    userId: string,
    videoId: string,
    jobId: string,
    progress: number,
    status: 'running' | 'queued' = 'running',
    attempts = 0,
  ): Promise<void> => {
    await CommentImportModel.updateOne(
      { userId, videoId, jobId },
      { $set: { status, progress, attempts } },
    ).exec();
  };

  export const failCommentImportJob = async (
    userId: string,
    videoId: string,
    jobId: string,
    failureCode: CommentImportFailureCode,
    message: string,
    retryable: boolean,
    cooldownUntil: Date,
    attempts: number,
  ): Promise<void> => {
    await CommentImportModel.updateOne(
      { userId, videoId, jobId },
      {
        $set: {
          status: 'error',
          failureCode,
          failureMessage: message,
          retryable,
          cooldownUntil,
          attempts,
        },
        $unset: { lockId: 1, lockUntil: 1 },
      },
    ).exec();
  };

  export const findCommentImportJobForUser = async (
    userId: string,
    jobId: string,
  ): Promise<StoredCommentImportStatus & { videoId: string } | null> => {
    const record = await CommentImportModel.findOne({ userId, jobId })
      .select('+lockId +lockUntil +cooldownUntil +jobId +failureMessage +retryable')
      .exec();
    if (!record) return null;
    return {
      videoId: record.videoId,
      status: record.status,
      ...(record.failureCode ? { failureCode: record.failureCode } : {}),
      fetchedAt: record.fetchedAt ?? null,
      lastAttemptAt: record.lastAttemptAt,
      totalComments: record.totalComments,
      jobId: record.jobId,
      progress: record.progress ?? 0,
      attempts: record.attempts ?? 0,
      ...(record.failureMessage ? { failureMessage: record.failureMessage } : {}),
      ...(record.retryable !== undefined ? { retryable: record.retryable } : {}),
      ...(record.lockUntil ? { lockUntil: record.lockUntil } : {}),
      ...(record.cooldownUntil ? { cooldownUntil: record.cooldownUntil } : {}),
    };
  };

export const saveImportedComments = async (
  userId: string,
  videoId: string,
  lockId: string,
  comments: CommentResource[],
  fetchedAt: Date,
  cooldownUntil: Date,
): Promise<void> => {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const statusResult = await CommentImportModel.updateOne(
        { userId, videoId, lockId },
        {
          $set: {
            status: 'completed',
            fetchedAt,
            lastAttemptAt: fetchedAt,
            totalComments: comments.length,
            progress: 100,
            cooldownUntil,
          },
          $unset: { failureCode: 1, lockId: 1, lockUntil: 1 },
        },
        { session, runValidators: true },
      ).exec();

      if (statusResult.modifiedCount !== 1) {
        throw new AppError(409, 'The comments import was cancelled.');
      }

      const user = userObjectId(userId);
      if (comments.length > 0) {
        await CommentModel.bulkWrite(
          comments.map((comment) => ({
            updateOne: {
              filter: { userId: user, videoId, commentId: comment.id },
              update: {
                $set: {
                  text: comment.text,
                  authorDisplayName: comment.authorDisplayName,
                  publishedAt: new Date(comment.publishedAt),
                  likeCount: comment.likeCount,
                  replyCount: comment.replyCount,
                  hasOwnerReply: comment.hasOwnerReply,
                },
                $setOnInsert: { userId: user, videoId, commentId: comment.id },
              },
              upsert: true,
            },
          })),
          { session, ordered: true },
        );
      }

      await CommentModel.deleteMany(
        {
          userId: user,
          videoId,
          commentId: { $nin: comments.map((comment) => comment.id) },
        },
        { session },
      ).exec();
      await InsightModel.deleteOne({ userId: user, videoId }, { session }).exec();
    });
  } finally {
    await session.endSession();
  }
};

export const findCommentImportForUser = async (
  userId: string,
  videoId: string,
): Promise<StoredCommentImportStatus | null> => {
  const record = await findImportState(userId, videoId);
  if (!record) return null;

  return {
    status: record.status,
    ...(record.failureCode ? { failureCode: record.failureCode } : {}),
    fetchedAt: record.fetchedAt ?? null,
    lastAttemptAt: record.lastAttemptAt,
    totalComments: record.totalComments,
    ...(record.jobId ? { jobId: record.jobId } : {}),
    progress: record.progress ?? 0,
    attempts: record.attempts ?? 0,
    ...(record.failureMessage ? { failureMessage: record.failureMessage } : {}),
    ...(record.retryable !== undefined ? { retryable: record.retryable } : {}),
    ...(record.lockUntil ? { lockUntil: record.lockUntil } : {}),
    ...(record.cooldownUntil ? { cooldownUntil: record.cooldownUntil } : {}),
  };
};

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const toCommentResource = (record: CommentRecord): CommentResource => ({
  id: record.commentId,
  videoId: record.videoId,
  text: record.text,
  authorDisplayName: record.authorDisplayName,
  publishedAt: record.publishedAt.toISOString(),
  likeCount: record.likeCount,
  replyCount: record.replyCount,
  hasOwnerReply: record.hasOwnerReply,
});

export const listCommentsForVideo = async (
  userId: string,
  videoId: string,
  options: CommentListOptions,
): Promise<StoredCommentsPage> => {
  const filter: Record<string, unknown> = { userId, videoId };
  if (options.search) {
    const pattern = new RegExp(escapeRegex(options.search), 'i');
    filter.$or = [{ text: pattern }, { authorDisplayName: pattern }];
  }

  const total = await CommentModel.countDocuments(filter).exec();
  const comments = await CommentModel.find(filter)
    .sort({
      [options.sortBy === 'likes' ? 'likeCount' : 'publishedAt']: options.order === 'asc' ? 1 : -1,
      commentId: 1,
    })
    .skip((options.page - 1) * options.limit)
    .limit(options.limit)
    .exec();

  return { comments: comments.map(toCommentResource), total };
};

export const findCommentsForAnalysis = async (
  userId: string,
  videoId: string,
): Promise<CommentResource[]> => {
  const comments = await CommentModel.find({ userId, videoId })
    .sort({ publishedAt: -1, commentId: 1 })
    .limit(500)
    .exec();
  return comments.map(toCommentResource);
};
