export interface YouTubeThumbnail {
  url: string;
  width?: number;
  height?: number;
}

export interface YouTubeThumbnails {
  default?: YouTubeThumbnail;
  medium?: YouTubeThumbnail;
  high?: YouTubeThumbnail;
  standard?: YouTubeThumbnail;
  maxres?: YouTubeThumbnail;
}

export interface Channel {
  kind: 'youtube#channel';
  etag?: string;
  id: string;
  snippet: {
    title: string;
    description: string;
    customUrl?: string;
    publishedAt: string;
    country?: string;
    thumbnails?: YouTubeThumbnails;
  };
  statistics: {
    viewCount: number | null;
    subscriberCount: number | null;
    hiddenSubscriberCount: boolean;
    videoCount: number | null;
  };
  fetchedAt?: string;
}

export interface Video {
  kind: 'youtube#video';
  etag?: string;
  id: string;
  snippet: {
    publishedAt: string;
    channelId: string;
    title: string;
    description: string;
    thumbnails?: YouTubeThumbnails;
    channelTitle: string;
    tags?: string[];
    categoryId?: string;
    liveBroadcastContent?: 'none' | 'upcoming' | 'live';
  };
  statistics: {
    viewCount: number | null;
    likeCount: number | null;
    commentCount: number | null;
  };
  contentDetails: {
    duration: string;
    durationSeconds: number | null;
  };
  hasTranscript?: boolean;
}
