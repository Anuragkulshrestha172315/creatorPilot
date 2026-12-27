import type { Types } from 'mongoose';

export interface YouTubeOAuthCredentialRecord {
  userId: Types.ObjectId;
  channelId: string;
  encryptedRefreshToken: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface YouTubeOAuthCredentialResource {
  channelId: string;
  encryptedRefreshToken: string;
}

export interface YouTubeCaptionTrack {
  id: string;
  trackKind: string;
  isDraft: boolean;
}
