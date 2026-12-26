import { Schema, model } from 'mongoose';
import type { CommentImportStatusRecord } from '../types/comment.types.js';

const commentImportSchema = new Schema<CommentImportStatusRecord>(
  {
    userId: { type: Schema.Types.ObjectId, required: true, select: false, ref: 'User' },
    videoId: { type: String, required: true },
    status: {
      type: String,
      enum: ['importing', 'completed', 'disabled', 'error'],
      required: true,
    },
    failureCode: {
      type: String,
      enum: ['comments-disabled', 'video-unavailable', 'upstream-error', 'interrupted'],
    },
    fetchedAt: { type: Date },
    lastAttemptAt: { type: Date, required: true },
    totalComments: { type: Number, min: 0, default: 0 },
    lockId: { type: String, select: false },
    lockUntil: { type: Date, select: false },
    cooldownUntil: { type: Date, select: false },
  },
  { timestamps: true },
);

commentImportSchema.index({ userId: 1, videoId: 1 }, { unique: true });

export const CommentImportModel = model<CommentImportStatusRecord>(
  'CommentImport',
  commentImportSchema,
);
