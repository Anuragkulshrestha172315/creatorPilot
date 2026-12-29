import { Schema, model } from 'mongoose';
import type { CommentImportStatusRecord } from '../types/comment.types.js';

const commentImportSchema = new Schema<CommentImportStatusRecord>(
  {
    userId: { type: Schema.Types.ObjectId, required: true, select: false, ref: 'User' },
    videoId: { type: String, required: true },
    status: {
      type: String,
      enum: ['queued', 'running', 'importing', 'completed', 'disabled', 'error'],
      required: true,
    },
    failureCode: {
      type: String,
      enum: [
        'comments-disabled',
        'video-unavailable',
        'permission-denied',
        'quota-exceeded',
        'redis-unavailable',
        'disconnected',
        'upstream-error',
        'interrupted',
      ],
    },
    fetchedAt: { type: Date },
    lastAttemptAt: { type: Date, required: true },
    totalComments: { type: Number, min: 0, default: 0 },
    lockId: { type: String, select: false },
    lockUntil: { type: Date, select: false },
    cooldownUntil: { type: Date, select: false },
    jobId: { type: String, select: false },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    attempts: { type: Number, min: 0, default: 0 },
    failureMessage: { type: String, select: false },
    retryable: { type: Boolean, default: true, select: false },
  },
  { timestamps: true, autoIndex: false },
);

commentImportSchema.index({ userId: 1, videoId: 1 }, { unique: true });
commentImportSchema.index(
  { userId: 1, jobId: 1 },
  {
    name: 'userId_jobId_partial',
    unique: true,
    partialFilterExpression: { jobId: { $type: 'string' } },
  },
);
commentImportSchema.index({ updatedAt: 1 });

export const CommentImportModel = model<CommentImportStatusRecord>(
  'CommentImport',
  commentImportSchema,
);
