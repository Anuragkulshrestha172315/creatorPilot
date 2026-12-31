import type { HydratedDocument, Types } from 'mongoose';

export type InsightStatusValue = 'queued' | 'running' | 'completed' | 'error';
export type InsightFailureCode =
  | 'missing-key'
  | 'no-comments'
  | 'too-few-comments'
  | 'quota-exceeded'
  | 'rate-limited'
  | 'invalid-response'
  | 'redis-unavailable'
  | 'disconnected'
  | 'upstream-error';

export interface InsightItem {
  kind: 'question' | 'topic';
  title: string;
  count: number;
  supportingCommentIds: string[];
  answeredInTranscript: boolean;
  inference: boolean;
  summary?: string;
}

export interface InsightRecord {
  userId: Types.ObjectId;
  videoId: string;
  sourceVersion: string;
  status: InsightStatusValue;
  failureCode?: InsightFailureCode;
  failureMessage?: string;
  jobId?: string;
  progress: number;
  attempts: number;
  retryable: boolean;
  items: InsightItem[];
  analyzedAt?: Date;
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type InsightDocument = HydratedDocument<InsightRecord>;

export interface AnalysisComment {
  id: string;
  text: string;
  likeCount: number;
  replyCount: number;
}
