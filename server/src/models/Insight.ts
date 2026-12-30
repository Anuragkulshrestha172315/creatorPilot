import { Schema, model } from 'mongoose';
import type { InsightRecord } from '../types/insight.types.js';

const insightItemSchema = new Schema(
  {
    kind: { type: String, enum: ['question', 'topic'], required: true },
    title: { type: String, required: true, maxlength: 200 },
    count: { type: Number, required: true, min: 0 },
    supportingCommentIds: [{ type: String, required: true }],
    answeredInTranscript: { type: Boolean, required: true, default: false },
    inference: { type: Boolean, required: true, default: false },
    summary: { type: String, maxlength: 1000 },
  },
  { _id: false },
);

const insightSchema = new Schema<InsightRecord>(
  {
    userId: { type: Schema.Types.ObjectId, required: true, select: false, ref: 'User' },
    videoId: { type: String, required: true },
    sourceVersion: { type: String, required: true },
    status: {
      type: String,
      enum: ['queued', 'running', 'completed', 'error'],
      required: true,
    },
    failureCode: {
      type: String,
      enum: [
        'missing-key',
        'no-comments',
        'too-few-comments',
        'quota-exceeded',
        'rate-limited',
        'invalid-response',
        'redis-unavailable',
        'disconnected',
        'upstream-error',
      ],
    },
    failureMessage: { type: String },
    jobId: { type: String, select: false },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    attempts: { type: Number, min: 0, default: 0 },
    retryable: { type: Boolean, default: true },
    items: { type: [insightItemSchema], default: [] },
    analyzedAt: { type: Date },
    expiresAt: { type: Date },
  },
  { timestamps: true },
);

insightSchema.index({ userId: 1, videoId: 1 }, { unique: true });
insightSchema.index({ userId: 1, analyzedAt: -1 });
insightSchema.index({ userId: 1, jobId: 1 });

export const InsightModel = model<InsightRecord>('Insight', insightSchema);
