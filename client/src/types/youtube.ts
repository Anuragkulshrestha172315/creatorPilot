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
    viewCount: string | null;
    subscriberCount: string | null;
    hiddenSubscriberCount: boolean;
    videoCount: string | null;
  };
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
    viewCount: string | null;
    likeCount: string | null;
    commentCount: string | null;
    favoriteCount?: string;
  };
}
