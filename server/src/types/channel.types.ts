import type { HydratedDocument, Types } from 'mongoose';

export interface Thumbnail {
  url: string;
  width?: number;
  height?: number;
}

export interface Thumbnails {
  default?: Thumbnail;
  medium?: Thumbnail;
  high?: Thumbnail;
  standard?: Thumbnail;
  maxres?: Thumbnail;
}

export interface ChannelSnippet {
  title: string;
  description: string;
  customUrl?: string;
  publishedAt: string;
  country?: string;
  thumbnails: Thumbnails;
}

export interface ChannelStatistics {
  viewCount: number | null;
  subscriberCount: number | null;
  hiddenSubscriberCount: boolean;
  videoCount: number | null;
}

export interface ChannelResource {
  kind: 'youtube#channel';
  id: string;
  snippet: ChannelSnippet;
  statistics: ChannelStatistics;
}

export interface VideoSnippet {
  publishedAt: string;
  channelId: string;
  title: string;
  description: string;
  thumbnails: Thumbnails;
  channelTitle: string;
  tags?: string[];
  categoryId?: string;
  liveBroadcastContent?: 'none' | 'upcoming' | 'live';
}

export interface VideoStatistics {
  viewCount: number | null;
  likeCount: number | null;
  commentCount: number | null;
}

export interface VideoContentDetails {
  duration: string;
  durationSeconds: number | null;
}

export interface VideoResource {
  kind: 'youtube#video';
  id: string;
  snippet: VideoSnippet;
  statistics: VideoStatistics;
  contentDetails: VideoContentDetails;
  hasTranscript?: boolean;
}

export interface VideoTranscript {
  text: string;
  source: 'manual' | 'youtube';
  updatedAt: Date;
}

export interface ChannelRecord {
  userId: Types.ObjectId;
  channelId?: string;
  uploadsPlaylistId?: string;
  snippet?: ChannelSnippet;
  statistics?: ChannelStatistics;
  fetchedAt?: Date;
  refreshLockId?: string;
  refreshLockUntil?: Date;
  refreshCooldownUntil?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type ChannelDocument = HydratedDocument<ChannelRecord>;

export interface VideoRecord {
  userId: Types.ObjectId;
  videoId: string;
  channelId: string;
  snippet: VideoSnippet;
  statistics: VideoStatistics;
  contentDetails: VideoContentDetails;
  transcript?: VideoTranscript;
  hasTranscript?: boolean;
  isLatest?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type VideoDocument = HydratedDocument<VideoRecord>;

export interface FetchedChannelData {
  channel: ChannelResource;
  uploadsPlaylistId: string;
  videos: VideoResource[];
}

export type VideoSortBy = 'publishedAt' | 'views' | 'likes' | 'comments' | 'title';
export type SortOrder = 'asc' | 'desc';

export interface VideoListOptions {
  page: number;
  limit: number;
  search?: string;
  sortBy: VideoSortBy;
  order: SortOrder;
}
