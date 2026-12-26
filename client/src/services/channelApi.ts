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

const userChannelTag = (userId: string) => [{ type: 'Channel' as const, id: userId }];

export const channelApi = createApi({
  reducerPath: 'channelApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Channel'],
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
      ApiResponse<{ connected: false }>,
      { userId: string }
    >({
      query: () => ({ url: 'channel', method: 'DELETE' }),
      invalidatesTags: (_result, _error, { userId }) => userChannelTag(userId),
    }),
  }),
});

export const {
  useConnectChannelMutation,
  useDisconnectChannelMutation,
  useGetChannelQuery,
  useGetChannelVideoQuery,
  useGetChannelVideosQuery,
  useRefreshChannelMutation,
} = channelApi;
