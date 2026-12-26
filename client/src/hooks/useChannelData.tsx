import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Channel, Video } from '../types/youtube';

interface ChannelData {
  status: 'loading' | 'error' | 'ready';
  error: string | null;
  isConnected: boolean;
  isSampleData: boolean;
  setPreviewEnabled: (enabled: boolean) => void;
  channel: Channel | null;
  videos: Video[];
}

const sampleThumbnail =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 180'%3E%3Crect width='320' height='180' fill='%23354a3c'/%3E%3Ccircle cx='245' cy='46' r='28' fill='%23c47b58'/%3E%3Cpath d='M0 128 Q80 78 160 128 T320 110 V180 H0Z' fill='%23687762'/%3E%3Cpath d='M0 153 Q90 112 170 150 T320 137 V180 H0Z' fill='%23252a25'/%3E%3C/svg%3E";

const sampleChannel: Channel = {
  kind: 'youtube#channel',
  id: 'sample-channel',
  snippet: {
    title: 'Field Notes Studio',
    description: 'Sample channel for the CreatorPilot dashboard preview.',
    customUrl: '@fieldnotesstudio',
    publishedAt: '2021-06-12T10:00:00Z',
    country: 'US',
    thumbnails: { default: { url: sampleThumbnail, width: 88, height: 88 } },
  },
  statistics: {
    viewCount: '1284500',
    subscriberCount: '28400',
    hiddenSubscriberCount: false,
    videoCount: '86',
  },
};

const sampleVideos: Video[] = [
  {
    kind: 'youtube#video',
    id: 'sample-video-01',
    snippet: {
      publishedAt: '2026-12-08T15:00:00Z',
      channelId: sampleChannel.id,
      title: 'A slower morning in the mountains',
      description: 'Sample video data for the CreatorPilot dashboard preview.',
      thumbnails: { high: { url: sampleThumbnail, width: 480, height: 360 } },
      channelTitle: sampleChannel.snippet.title,
      tags: ['sample'],
      categoryId: '22',
      liveBroadcastContent: 'none',
    },
    statistics: { viewCount: '18420', likeCount: '1320', commentCount: '94' },
  },
  {
    kind: 'youtube#video',
    id: 'sample-video-02',
    snippet: {
      publishedAt: '2026-11-24T15:00:00Z',
      channelId: sampleChannel.id,
      title: 'How I plan a month of thoughtful videos',
      description: 'Sample video data for the CreatorPilot dashboard preview.',
      thumbnails: { high: { url: sampleThumbnail, width: 480, height: 360 } },
      channelTitle: sampleChannel.snippet.title,
      tags: ['sample'],
      categoryId: '22',
      liveBroadcastContent: 'none',
    },
    statistics: { viewCount: '26781', likeCount: '2108', commentCount: '176' },
  },
  {
    kind: 'youtube#video',
    id: 'sample-video-03',
    snippet: {
      publishedAt: '2026-10-19T15:00:00Z',
      channelId: sampleChannel.id,
      title: 'A small studio refresh, one shelf at a time',
      description: 'Sample video data for the CreatorPilot dashboard preview.',
      thumbnails: { high: { url: sampleThumbnail, width: 480, height: 360 } },
      channelTitle: sampleChannel.snippet.title,
      tags: ['sample'],
      categoryId: '22',
      liveBroadcastContent: 'none',
    },
    statistics: { viewCount: '9126', likeCount: null, commentCount: null },
  },
];

const ChannelDataContext = createContext<ChannelData | null>(null);

export function ChannelDataProvider({ children }: { children: ReactNode }) {
  const [previewEnabled, setPreviewEnabledState] = useState(false);
  const canPreview = import.meta.env.DEV;
  const isSampleData = canPreview && previewEnabled;

  const value: ChannelData = {
    status: 'ready',
    error: null,
    isConnected: isSampleData,
    isSampleData,
    setPreviewEnabled: (enabled) => setPreviewEnabledState(canPreview && enabled),
    channel: isSampleData ? sampleChannel : null,
    videos: isSampleData ? sampleVideos : [],
  };

  return <ChannelDataContext.Provider value={value}>{children}</ChannelDataContext.Provider>;
}

export function useChannelData(): ChannelData {
  const data = useContext(ChannelDataContext);

  if (!data) {
    throw new Error('useChannelData must be used within a ChannelDataProvider.');
  }

  return data;
}
