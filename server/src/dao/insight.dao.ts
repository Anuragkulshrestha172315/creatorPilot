import { AppError } from '../utils/AppError.js';
import { Types } from 'mongoose';
import { InsightModel } from '../models/Insight.js';
import type { InsightFailureCode, InsightItem, InsightRecord } from '../types/insight.types.js';

const userObjectId = (userId: string): Types.ObjectId => new Types.ObjectId(userId);

export interface StoredInsight {
  videoId: string;
  sourceVersion: string;
  status: InsightRecord['status'];
  failureCode?: InsightFailureCode;
  failureMessage?: string;
  jobId?: string;
  progress: number;
  attempts: number;
  retryable: boolean;
  items: InsightItem[];
  analyzedAt?: Date;
}

export const findInsightForUser = async (userId: string, videoId: string): Promise<StoredInsight | null> => {
  await InsightModel.updateOne(
    {
      userId,
      videoId,
      status: { $in: ['queued', 'running'] },
      updatedAt: { $lt: new Date(Date.now() - 600000) },
    },
    {
      $set: {
        status: 'error',
        failureCode: 'upstream-error',
        failureMessage: 'Analysis timed out. Please retry.',
        retryable: true,
      },
    },
  );
  const record = await InsightModel.findOne({ userId, videoId, expiresAt: { $gt: new Date() } })
    .select('+jobId')
    .lean()
    .exec();
  if (!record) return null;
  return {
    videoId: record.videoId,
    sourceVersion: record.sourceVersion,
    status: record.status,
    ...(record.failureCode ? { failureCode: record.failureCode } : {}),
    ...(record.failureMessage ? { failureMessage: record.failureMessage } : {}),
    ...(record.jobId ? { jobId: record.jobId } : {}),
    progress: record.progress,
    attempts: record.attempts,
    retryable: record.retryable,
    items: record.items,
    ...(record.analyzedAt ? { analyzedAt: record.analyzedAt } : {}),
  };
};

export const setInsightJob = async (
  userId: string,
  videoId: string,
  sourceVersion: string,
  jobId: string,
  now: Date,
  expiresAt: Date,
): Promise<void> => {
  await InsightModel.findOneAndUpdate(
    { userId, videoId, status: { $nin: ['queued', 'running'] } },
    {
      $set: {
        sourceVersion,
        expiresAt,
        status: 'queued',
        jobId,
        progress: 0,
        attempts: 0,
        retryable: true,
        items: [],
        updatedAt: now,
      },
      $unset: { failureCode: 1, failureMessage: 1, analyzedAt: 1 },
      $setOnInsert: { userId: userObjectId(userId), videoId },
    },
    { upsert: true, runValidators: true },
  )
    .exec()
    .catch((error) => {
      if (error.code === 11000) throw new AppError(429, 'Analysis is already in progress.');
      throw error;
    });
};

export const setInsightProgress = async (
  userId: string,
  videoId: string,
  jobId: string,
  progress: number,
  status: 'running' | 'queued',
  attempts: number,
): Promise<void> => {
  await InsightModel.updateOne({ userId, videoId, jobId }, { $set: { status, progress, attempts } }).exec();
};

export const saveInsightResult = async (
  userId: string,
  videoId: string,
  jobId: string,
  sourceVersion: string,
  items: InsightItem[],
  analyzedAt: Date,
): Promise<void> => {
  await InsightModel.updateOne(
    { userId, videoId, jobId, sourceVersion },
    {
      $set: {
        status: 'completed',
        progress: 100,
        items,
        analyzedAt,
        retryable: false,
      },
      $unset: { failureCode: 1, failureMessage: 1 },
    },
  ).exec();
};

export const failInsightJob = async (
  userId: string,
  videoId: string,
  jobId: string,
  failureCode: InsightFailureCode,
  failureMessage: string,
  retryable: boolean,
  attempts: number,
): Promise<void> => {
  await InsightModel.updateOne(
    { userId, videoId, jobId },
    {
      $set: { status: 'error', failureCode, failureMessage, retryable, attempts, progress: 100 },
    },
  ).exec();
};

export const deleteInsightForVideo = async (userId: string, videoId: string): Promise<void> => {
  await InsightModel.deleteOne({ userId, videoId }).exec();
};

export const deleteInsightsForUser = async (userId: string): Promise<void> => {
  await InsightModel.deleteMany({ userId }).exec();
};

export const listAnalyzedVideosForUser = async (userId: string) => {
  const records = await InsightModel.find({
    userId,
    status: 'completed',
    analyzedAt: { $exists: true },
    expiresAt: { $gt: new Date() },
  })
    .sort({ analyzedAt: -1 })
    .limit(50)
    .exec();
  return records.map((record) => ({
    videoId: record.videoId,
    analyzedAt: record.analyzedAt,
    items: record.items,
  }));
};
