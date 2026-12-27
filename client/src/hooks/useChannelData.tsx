import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  useConnectChannelMutation,
  useDisconnectChannelMutation,
  useGetChannelQuery,
  useGetChannelVideoQuery,
  useGetChannelVideosQuery,
  useRefreshChannelMutation,
  type ChannelSortBy,
  type ChannelSortOrder,
  type VideoListArgs,
} from '../services/channelApi';
import { useAppSelector } from '../store/hooks';
import { getApiErrorDetails } from '../utils/apiErrors';
import type { Channel, Video } from '../types/youtube';
import type { ApiResponse } from '../types/auth';

interface PreviewState {
  previewEnabled: boolean;
  isSampleData: boolean;
  sampleData: { channel: Channel; videos: Video[] } | null;
  sampleDataError: boolean;
  setPreviewEnabled: (enabled: boolean) => void;
}

interface ChannelDataOptions {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: ChannelSortBy;
  order?: ChannelSortOrder;
  videoId?: string;
  loadVideos?: boolean;
}

export interface ChannelData {
  status: 'loading' | 'error' | 'ready';
  error: string | null;
  isConnected: boolean;
  isSampleData: boolean;
  stale: boolean;
  fetchedAt: string | null;
  setPreviewEnabled: (enabled: boolean) => void;
  channel: Channel | null;
  videos: Video[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  video: Video | null;
  videoLoading: boolean;
  videoError: unknown;
  connectChannel: (url: string) => Promise<unknown>;
  refreshChannel: () => Promise<unknown>;
  disconnectChannel: () => Promise<ApiResponse<{
    connected: false;
    youtubeAccessRevoked: boolean;
  }>>;
  isConnecting: boolean;
  isRefreshing: boolean;
  isDisconnecting: boolean;
  connectError: unknown;
  refreshError: unknown;
  disconnectError: unknown;
}

const PreviewContext = createContext<PreviewState | null>(null);
const defaultPagination = { page: 1, limit: 50, total: 0, totalPages: 0 };

function getSampleDataPage(sampleVideos: Video[], args: VideoListArgs) {
  const search = args.search?.trim().toLocaleLowerCase() ?? '';
  const filtered = sampleVideos
    .filter((video) =>
      `${video.snippet.title} ${video.snippet.description}`.toLocaleLowerCase().includes(search),
    )
    .slice()
    .sort((a, b) => {
      let difference: number;
      if (args.sortBy === 'title') {
        difference = a.snippet.title.localeCompare(b.snippet.title);
      } else if (args.sortBy === 'publishedAt') {
        difference = a.snippet.publishedAt.localeCompare(b.snippet.publishedAt);
      } else {
        const key =
          args.sortBy === 'views'
            ? 'viewCount'
            : args.sortBy === 'likes'
              ? 'likeCount'
              : 'commentCount';
        difference = (a.statistics[key] ?? -1) - (b.statistics[key] ?? -1);
      }
      return (args.order === 'asc' ? difference : -difference) ||
        a.snippet.title.localeCompare(b.snippet.title);
    });
  const start = (args.page - 1) * args.limit;

  return {
    videos: filtered.slice(start, start + args.limit),
    pagination: {
      page: args.page,
      limit: args.limit,
      total: filtered.length,
      totalPages: Math.ceil(filtered.length / args.limit),
    },
  };
}

export function ChannelDataProvider({ children }: { children: ReactNode }) {
  const [previewEnabled, setPreviewEnabledState] = useState(false);
  const [sampleData, setSampleData] = useState<{ channel: Channel; videos: Video[] } | null>(null);
  const [sampleDataError, setSampleDataError] = useState(false);
  const canPreview = import.meta.env.DEV;

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let active = true;
    void import('./sampleChannelData')
      .then(({ sampleChannel, sampleVideos }) => {
        if (active) setSampleData({ channel: sampleChannel, videos: sampleVideos });
      })
      .catch(() => {
        if (active) setSampleDataError(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const setPreviewEnabled = useCallback(
    (enabled: boolean) => setPreviewEnabledState(canPreview && enabled),
    [canPreview],
  );
  const isSampleData = canPreview && previewEnabled;
  const value = useMemo(
    () => ({
      previewEnabled: isSampleData,
      isSampleData,
      sampleData,
      sampleDataError,
      setPreviewEnabled,
    }),
    [isSampleData, sampleData, sampleDataError, setPreviewEnabled],
  );

  return <PreviewContext.Provider value={value}>{children}</PreviewContext.Provider>;
}

export function useChannelData(options: ChannelDataOptions = {}): ChannelData {
  const preview = useContext(PreviewContext);
  if (!preview) {
    throw new Error('useChannelData must be used within a ChannelDataProvider.');
  }

  const userId = useAppSelector((state) => state.auth.user?.id ?? '');
  const isSampleData = preview.isSampleData;
  const page = options.page ?? 1;
  const limit = options.limit ?? 50;
  const sortBy = options.sortBy ?? 'publishedAt';
  const order = options.order ?? 'desc';
  const queryArgs: VideoListArgs = {
    userId,
    page,
    limit,
    sortBy,
    order,
    ...(options.search?.trim() ? { search: options.search.trim() } : {}),
  };
  const shouldLoadVideos = options.loadVideos !== false && !options.videoId;
  const channelQuery = useGetChannelQuery(userId, { skip: !userId || isSampleData });
  const channelState = channelQuery.currentData?.data;
  const connected = isSampleData || Boolean(channelState?.connected);
  const stale = !isSampleData && Boolean(channelState?.stale);
  const canLoadRealData =
    Boolean(userId) && Boolean(channelState?.connected) && !channelState?.stale && !isSampleData;
  const videosQuery = useGetChannelVideosQuery(queryArgs, {
    skip: !canLoadRealData || !shouldLoadVideos,
  });
  const videoQuery = useGetChannelVideoQuery(
    { userId, videoId: options.videoId ?? '' },
    { skip: !canLoadRealData || !options.videoId },
  );
  const [connectMutation, connectResult] = useConnectChannelMutation();
  const [refreshMutation, refreshResult] = useRefreshChannelMutation();
  const [disconnectMutation, disconnectResult] = useDisconnectChannelMutation();

  const samplePage = useMemo(
    () => preview.sampleData
      ? getSampleDataPage(preview.sampleData.videos, queryArgs)
      : { videos: [], pagination: { ...defaultPagination, page, limit } },
    [limit, page, preview.sampleData, queryArgs],
  );
  const channel = isSampleData
    ? preview.sampleData?.channel ?? null
    : channelState?.channel ?? null;
  const videos = isSampleData ? samplePage.videos : videosQuery.currentData?.data.videos ?? [];
  const video = isSampleData
    ? preview.sampleData?.videos.find((entry) => entry.id === options.videoId) ?? null
    : videoQuery.currentData?.data.video ?? null;
  const previewLoading = isSampleData && !preview.sampleData && !preview.sampleDataError;
  const isLoading =
    channelQuery.isLoading ||
    (channelQuery.isFetching && !channelQuery.currentData) ||
    (canLoadRealData &&
      ((shouldLoadVideos &&
        (videosQuery.isLoading || (videosQuery.isFetching && !videosQuery.currentData))) ||
        (Boolean(options.videoId) &&
          (videoQuery.isLoading || (videoQuery.isFetching && !videoQuery.currentData)))));
  const queryError = channelQuery.error ?? (shouldLoadVideos ? videosQuery.error : undefined);
  const status = preview.sampleDataError && isSampleData
    ? 'error'
    : previewLoading
      ? 'loading'
      : isSampleData
        ? 'ready'
        : queryError
          ? 'error'
          : isLoading
            ? 'loading'
            : 'ready';
  const error = preview.sampleDataError && isSampleData
    ? 'Preview data could not be loaded.'
    : queryError
      ? getApiErrorDetails(queryError, 'Channel data could not be loaded.').message
      : null;
  const pagination = isSampleData
    ? samplePage.pagination
    : videosQuery.currentData?.data.pagination ?? { ...defaultPagination, page, limit };
  const fetchedAt = isSampleData ? null : channelState?.fetchedAt ?? null;

  const connectChannel = useCallback(
    (url: string) => {
      if (!userId) return Promise.reject(new Error('Authentication is required.'));
      return connectMutation({ userId, url }).unwrap();
    },
    [connectMutation, userId],
  );
  const refreshChannel = useCallback(() => {
    if (!userId) return Promise.reject(new Error('Authentication is required.'));
    return refreshMutation({ userId }).unwrap();
  }, [refreshMutation, userId]);
  const disconnectChannel = useCallback(() => {
    if (!userId) return Promise.reject(new Error('Authentication is required.'));
    return disconnectMutation({ userId }).unwrap();
  }, [disconnectMutation, userId]);

  return {
    status,
    error,
    isConnected: connected,
    isSampleData,
    stale,
    fetchedAt,
    setPreviewEnabled: preview.setPreviewEnabled,
    channel,
    videos,
    pagination,
    video,
    videoLoading:
      !isSampleData &&
      (videoQuery.isLoading || (videoQuery.isFetching && !videoQuery.currentData)),
    videoError: isSampleData ? null : videoQuery.error,
    connectChannel,
    refreshChannel,
    disconnectChannel,
    isConnecting: connectResult.isLoading,
    isRefreshing: refreshResult.isLoading,
    isDisconnecting: disconnectResult.isLoading,
    connectError: connectResult.error,
    refreshError: refreshResult.error,
    disconnectError: disconnectResult.error,
  };
}
