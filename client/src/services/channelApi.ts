import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth } from './authApi';
import type { ApiResponse } from '../types/auth';
import type { Channel, Video } from '../types/youtube';

export type ChannelSortBy = 'publishedAt' | 'views' | 'likes' | 'comments' | 'title';
export type ChannelSortOrder = 'asc' | 'desc';

export interface ChannelState {
  connected: boolean;
  stale: boolean;
  channel: Channel | null;
  fetchedAt: string | null;
}

export interface VideoListArgs {
  userId: string;
  page: number;
  limit: number;
  search?: string;
  sortBy: ChannelSortBy;
  order: ChannelSortOrder;
}

export interface VideoListData {
  connected: boolean;
  stale: boolean;
  videos: Video[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  fetchedAt: string | null;
}

export type CommentImportStatus =
  | 'not-imported'
  | 'queued'
  | 'running'
  | 'importing'
  | 'completed'
  | 'disabled'
  | 'error';

export interface VideoCommentStatusData {
  videoId: string;
  status: CommentImportStatus;
  stale: boolean;
  fetchedAt: string | null;
  totalComments: number;
  cooldownUntil: string | null;
  isImporting: boolean;
  message: string | null;
  jobId: string | null;
  progress: number;
  attempts: number;
  retryable: boolean;
}

export type InsightStatus = 'not-analyzed' | 'queued' | 'running' | 'completed' | 'error';

export interface InsightItem {
  kind: 'question' | 'topic';
  title: string;
  count: number;
  supportingCommentIds: string[];
  answeredInTranscript: boolean;
  inference: boolean;
  summary?: string;
  supportingComments?: Array<{ id: string; text: string }>;
}

export interface VideoInsightData {
  videoId: string;
  sourceVersion?: string | null;
  status: InsightStatus;
  progress: number;
  attempts: number;
  retryable: boolean;
  failureCode?: string;
  failureMessage?: string;
  analyzedAt: string | null;
  items: InsightItem[];
  jobId?: string;
}

export interface AnalyzedVideo {
  videoId: string;
  title: string;
  publishedAt: string | null;
  analyzedAt: string | null;
  topItems: InsightItem[];
}

export interface InsightsListData {
  connected: boolean;
  stale: boolean;
  videos: AnalyzedVideo[];
}

const userChannelTag = (userId: string) => [{ type: 'Channel' as const, id: userId }];
const videoCommentsTag = (userId: string, videoId: string) => ({
  type: 'VideoComments' as const,
  id: `${userId}:${videoId}`,
});
const videoInsightTag = (userId: string, videoId: string) => ({
  type: 'VideoInsight' as const,
  id: `${userId}:${videoId}`,
});
const userInsightsTag = (userId: string) => ({
  type: 'VideoInsight' as const,
  id: `list:${userId}`,
});

export const channelApi = createApi({
  reducerPath: 'channelApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Channel', 'VideoComments', 'VideoInsight'],
  endpoints: (builder) => ({
    getChannel: builder.query<ApiResponse<ChannelState>, string>({
      keepUnusedDataFor: 0,
      query: () => 'channel',
      providesTags: (_result, _error, userId) => userChannelTag(userId),
    }),
    getChannelVideos: builder.query<ApiResponse<VideoListData>, VideoListArgs>({
      keepUnusedDataFor: 0,
      query: ({ userId: _userId, ...args }) => {
        const searchParams = new URLSearchParams({
          page: String(args.page),
          limit: String(args.limit),
          sortBy: args.sortBy,
          order: args.order,
        });
        if (args.search) searchParams.set('search', args.search);
        return `channel/videos?${searchParams.toString()}`;
      },
      providesTags: (_result, _error, { userId }) => userChannelTag(userId),
    }),
    getVideoCommentStatus: builder.query<
      ApiResponse<VideoCommentStatusData>,
      { userId: string; videoId: string }
    >({
      keepUnusedDataFor: 0,
      query: ({ userId: _userId, videoId }) =>
        `channel/videos/${encodeURIComponent(videoId)}/comments/status`,
      providesTags: (_result, _error, { userId, videoId }) => [videoCommentsTag(userId, videoId)],
    }),
    importVideoComments: builder.mutation<
      ApiResponse<VideoCommentStatusData>,
      { userId: string; videoId: string }
    >({
      query: ({ userId: _userId, videoId }) => ({
        url: `channel/videos/${encodeURIComponent(videoId)}/comments/import`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, { userId, videoId }) => [videoCommentsTag(userId, videoId)],
    }),
    getVideoInsightStatus: builder.query<ApiResponse<VideoInsightData>, { userId: string; videoId: string }>({
      keepUnusedDataFor: 0,
      query: ({ userId: _userId, videoId }) => `channel/videos/${encodeURIComponent(videoId)}/insights`,
      providesTags: (_result, _error, { userId, videoId }) => [videoInsightTag(userId, videoId)],
    }),
    analyzeVideoComments: builder.mutation<
      ApiResponse<VideoInsightData>,
      { userId: string; videoId: string }
    >({
      query: ({ userId: _userId, videoId }) => ({
        url: `channel/videos/${encodeURIComponent(videoId)}/insights/analyze`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, { userId, videoId }) => [
        videoInsightTag(userId, videoId),
        userInsightsTag(userId),
      ],
    }),
    getAnalyzedVideos: builder.query<ApiResponse<InsightsListData>, string>({
      keepUnusedDataFor: 0,
      query: () => 'channel/insights',
      providesTags: (_result, _error, userId) => [userInsightsTag(userId)],
    }),
    connectChannel: builder.mutation<ApiResponse<ChannelState>, { userId: string; url: string }>({
      query: ({ userId: _userId, url }) => ({
        url: 'channel',
        method: 'POST',
        body: { url },
      }),
      invalidatesTags: (_result, _error, { userId }) => userChannelTag(userId),
    }),
    refreshChannel: builder.mutation<ApiResponse<ChannelState>, { userId: string }>({
      query: () => ({ url: 'channel/refresh', method: 'POST' }),
      invalidatesTags: (_result, _error, { userId }) => userChannelTag(userId),
    }),
    videoIdeas: builder.query<ApiResponse<{ ideas: AudienceIdea[]; generated: boolean }>, Key>({
      keepUnusedDataFor: 0,
      query: ({ videoId }) => 'ideas?videoId=' + encodeURIComponent(videoId),
      providesTags: (_, __, { userId, videoId }) => [videoInsightTag(userId, videoId)],
    }),
    generateIdeas: builder.mutation<unknown, Key>({
      query: ({ videoId }) => ({
        url: 'ideas/generate?videoId=' + encodeURIComponent(videoId),
        method: 'POST',
      }),
      invalidatesTags: (_, __, { userId, videoId }) => [videoInsightTag(userId, videoId)],
    }),
    markIdea: builder.mutation<unknown, Key & { id: string; state: 'saved' | 'dismissed' }>({
      query: ({ id, state }) => ({ url: 'ideas/' + id, method: 'PATCH', body: { state } }),
      invalidatesTags: (_, __, { userId, videoId }) => [videoInsightTag(userId, videoId)],
    }),
  }),
});
type Key = { userId: string; videoId: string };
export type AudienceIdea = {
  _id: string;
  title: string;
  need: string;
  angle: string;
  hypothesis: boolean;
  state: string;
  count: number;
  coverage: string;
  evidence: { type: string; text: string; id: string }[];
};
