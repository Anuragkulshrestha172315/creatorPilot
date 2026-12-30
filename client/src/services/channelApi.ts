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

export interface VideoDetailData {
  connected: boolean;
  stale: boolean;
  video: Video;
  fetchedAt: string;
}

export interface VideoTranscript {
  text: string;
  source: 'manual' | 'youtube';
  updatedAt: string;
}

export interface VideoTranscriptData {
  videoId: string;
  transcript: VideoTranscript | null;
}

export interface YouTubeOAuthStatusData {
  configured: boolean;
  connected: boolean;
}

export interface YouTubeCaptionImportData {
  videoId: string;
  transcript: VideoTranscript;
}

export interface VideoComment {
  id: string;
  videoId: string;
  text: string;
  authorDisplayName: string;
  publishedAt: string;
  likeCount: number;
  replyCount: number;
  hasOwnerReply: boolean;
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

export interface VideoCommentsData {
  videoId: string;
  status: CommentImportStatus;
  stale: boolean;
  fetchedAt: string | null;
  comments: VideoComment[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface VideoCommentsArgs {
  userId: string;
  videoId: string;
  page: number;
  limit: number;
  search?: string;
  sortBy: 'time' | 'likes';
  order: ChannelSortOrder;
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
const videoTranscriptTag = (userId: string, videoId: string) => ({
  type: 'VideoTranscript' as const,
  id: `${userId}:${videoId}`,
});
const youtubeOAuthTag = (userId: string) => ({
  type: 'YouTubeOAuth' as const,
  id: userId,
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
  tagTypes: ['Channel', 'VideoComments', 'VideoTranscript', 'YouTubeOAuth', 'VideoInsight'],
  endpoints: (builder) => ({
    getChannel: builder.query<ApiResponse<ChannelState>, string>({
      query: () => 'channel',
      providesTags: (_result, _error, userId) => userChannelTag(userId),
    }),
    getChannelVideos: builder.query<ApiResponse<VideoListData>, VideoListArgs>({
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
    getChannelVideo: builder.query<
      ApiResponse<VideoDetailData>,
      { userId: string; videoId: string }
    >({
      query: ({ userId: _userId, videoId }) => `channel/videos/${encodeURIComponent(videoId)}`,
      providesTags: (_result, _error, { userId }) => userChannelTag(userId),
    }),
    getVideoTranscript: builder.query<
      ApiResponse<VideoTranscriptData>,
      { userId: string; videoId: string }
    >({
      query: ({ userId: _userId, videoId }) =>
        `channel/videos/${encodeURIComponent(videoId)}/transcript`,
      providesTags: (_result, _error, { userId, videoId }) => [
        videoTranscriptTag(userId, videoId),
      ],
    }),
    saveVideoTranscript: builder.mutation<
      ApiResponse<VideoTranscriptData>,
      { userId: string; videoId: string; text: string; format: 'text' | 'srt' }
    >({
      query: ({ userId: _userId, videoId, text, format }) => ({
        url: `channel/videos/${encodeURIComponent(videoId)}/transcript`,
        method: 'PUT',
        body: { text, format },
      }),
      invalidatesTags: (_result, _error, { userId, videoId }) => [
        videoTranscriptTag(userId, videoId),
        ...userChannelTag(userId),
      ],
    }),
    deleteVideoTranscript: builder.mutation<
      ApiResponse<VideoTranscriptData>,
      { userId: string; videoId: string }
    >({
      query: ({ userId: _userId, videoId }) => ({
        url: `channel/videos/${encodeURIComponent(videoId)}/transcript`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, { userId, videoId }) => [
        videoTranscriptTag(userId, videoId),
        ...userChannelTag(userId),
      ],
    }),
    getYouTubeOAuthStatus: builder.query<
      ApiResponse<YouTubeOAuthStatusData>,
      string
    >({
      query: () => 'channel/youtube/oauth/status',
      providesTags: (_result, _error, userId) => [youtubeOAuthTag(userId)],
    }),
    startYouTubeOAuth: builder.mutation<
      ApiResponse<{ authorizationUrl: string }>,
      { userId: string }
    >({
      query: () => ({ url: 'channel/youtube/oauth/start', method: 'GET' }),
    }),
    disconnectYouTubeOAuth: builder.mutation<
      ApiResponse<{ connected: false; revoked: boolean }>,
      { userId: string }
    >({
      query: () => ({ url: 'channel/youtube/oauth', method: 'DELETE' }),
      invalidatesTags: (_result, _error, { userId }) => [youtubeOAuthTag(userId)],
    }),
    importVideoCaptions: builder.mutation<
      ApiResponse<YouTubeCaptionImportData>,
      { userId: string; videoId: string }
    >({
      query: ({ userId: _userId, videoId }) => ({
        url: `channel/videos/${encodeURIComponent(videoId)}/captions/import`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, { userId, videoId }) => [
        videoTranscriptTag(userId, videoId),
        youtubeOAuthTag(userId),
        ...userChannelTag(userId),
      ],
    }),
    getVideoCommentStatus: builder.query<
      ApiResponse<VideoCommentStatusData>,
      { userId: string; videoId: string }
    >({
      query: ({ userId: _userId, videoId }) =>
        `channel/videos/${encodeURIComponent(videoId)}/comments/status`,
      providesTags: (_result, _error, { userId, videoId }) => [
        videoCommentsTag(userId, videoId),
      ],
    }),
    getVideoComments: builder.query<ApiResponse<VideoCommentsData>, VideoCommentsArgs>({
      query: ({ userId: _userId, videoId, page, limit, search, sortBy, order }) => {
        const searchParams = new URLSearchParams({
          page: String(page),
          limit: String(limit),
          sortBy,
          order,
        });
        if (search) searchParams.set('search', search);
        return `channel/videos/${encodeURIComponent(videoId)}/comments?${searchParams.toString()}`;
      },
      providesTags: (_result, _error, { userId, videoId }) => [
        videoCommentsTag(userId, videoId),
      ],
    }),
    importVideoComments: builder.mutation<
      ApiResponse<VideoCommentStatusData>,
      { userId: string; videoId: string }
    >({
      query: ({ userId: _userId, videoId }) => ({
        url: `channel/videos/${encodeURIComponent(videoId)}/comments/import`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, { userId, videoId }) => [
        videoCommentsTag(userId, videoId),
      ],
    }),
    getVideoInsightStatus: builder.query<
      ApiResponse<VideoInsightData>,
      { userId: string; videoId: string }
    >({
      query: ({ userId: _userId, videoId }) =>
        `channel/videos/${encodeURIComponent(videoId)}/insights`,
      providesTags: (_result, _error, { userId, videoId }) => [
        videoInsightTag(userId, videoId),
      ],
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
    getAnalyzedVideos: builder.query<
      ApiResponse<InsightsListData>,
      string
    >({
      query: () => 'channel/insights',
      providesTags: (_result, _error, userId) => [userInsightsTag(userId)],
    }),
    connectChannel: builder.mutation<
      ApiResponse<ChannelState>,
      { userId: string; url: string }
    >({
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
    disconnectChannel: builder.mutation<
      ApiResponse<{ connected: false; youtubeAccessRevoked: boolean }>,
      { userId: string }
    >({
      query: () => ({ url: 'channel', method: 'DELETE' }),
      invalidatesTags: (_result, _error, { userId }) => [
        ...userChannelTag(userId),
        youtubeOAuthTag(userId),
      ],
    }),
  }),
});

export const {
  useConnectChannelMutation,
  useDisconnectChannelMutation,
  useGetVideoCommentStatusQuery,
  useGetVideoCommentsQuery,
  useGetChannelQuery,
  useGetChannelVideoQuery,
  useGetVideoTranscriptQuery,
  useGetChannelVideosQuery,
  useGetYouTubeOAuthStatusQuery,
  useImportVideoCommentsMutation,
  useImportVideoCaptionsMutation,
  useStartYouTubeOAuthMutation,
  useDisconnectYouTubeOAuthMutation,
  useSaveVideoTranscriptMutation,
  useDeleteVideoTranscriptMutation,
  useRefreshChannelMutation,
  useGetVideoInsightStatusQuery,
  useAnalyzeVideoCommentsMutation,
  useGetAnalyzedVideosQuery,
} = channelApi;
