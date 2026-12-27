import { Schema, model } from 'mongoose';
import type { YouTubeOAuthCredentialRecord } from '../types/youtubeOAuth.types.js';

const youtubeOAuthCredentialSchema = new Schema<YouTubeOAuthCredentialRecord>(
  {
    userId: { type: Schema.Types.ObjectId, required: true, select: false, ref: 'User' },
    channelId: { type: String, required: true },
    encryptedRefreshToken: { type: String, required: true, select: false },
  },
  { timestamps: true },
);

youtubeOAuthCredentialSchema.index({ userId: 1 }, { unique: true });

export const YouTubeOAuthCredentialModel = model<YouTubeOAuthCredentialRecord>(
  'YouTubeOAuthCredential',
  youtubeOAuthCredentialSchema,
);
