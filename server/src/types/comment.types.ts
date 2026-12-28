import type { HydratedDocument, Types } from 'mongoose';

export interface CommentResource {
  id: string;
  videoId: string;
  text: string;
  authorDisplayName: string;
  publishedAt: string;
  likeCount: number;
  replyCount: number;
  hasOwnerReply: boolean;
}

export interface CommentRecord {
  userId: Types.ObjectId;
  videoId: string;
  commentId: string;
  text: string;
  authorDisplayName: string;
  publishedAt: Date;
  likeCount: number;
  replyCount: number;
  hasOwnerReply: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type CommentDocument = HydratedDocument<CommentRecord>;

export type CommentImportStatusValue =
  | 'queued'
  | 'running'
  | 'importing'
  | 'completed'
  | 'disabled'
  | 'error';
export type CommentImportFailureCode =
  | 'comments-disabled'
  | 'video-unavailable'
  | 'permission-denied'
  | 'quota-exceeded'
  | 'redis-unavailable'
  | 'disconnected'
  | 'upstream-error'
  | 'interrupted';

export interface CommentImportStatusRecord {
  userId: Types.ObjectId;
  videoId: string;
  status: CommentImportStatusValue;
  failureCode?: CommentImportFailureCode;
  fetchedAt?: Date;
  lastAttemptAt: Date;
  totalComments: number;
  jobId?: string;
  progress?: number;
  attempts?: number;
  failureMessage?: string;
  retryable?: boolean;
  lockId?: string;
  lockUntil?: Date;
  cooldownUntil?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type CommentImportStatusDocument = HydratedDocument<CommentImportStatusRecord>;

export interface CommentListOptions {
  page: number;
  limit: number;
  search?: string;
  sortBy: 'time' | 'likes';
  order: 'asc' | 'desc';
}

export interface StoredCommentsPage {
  comments: CommentResource[];
  total: number;
}
