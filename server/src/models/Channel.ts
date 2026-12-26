import { Schema, model } from 'mongoose';
import type {
  ChannelRecord,
  ChannelSnippet,
  ChannelStatistics,
  Thumbnail,
  Thumbnails,
} from '../types/channel.types.js';

const thumbnailSchema = new Schema<Thumbnail>(
  {
    url: { type: String, required: true },
    width: { type: Number, min: 0 },
    height: { type: Number, min: 0 },
  },
  { _id: false },
);

const thumbnailsSchema = new Schema<Thumbnails>(
  {
    default: { type: thumbnailSchema },
    medium: { type: thumbnailSchema },
    high: { type: thumbnailSchema },
    standard: { type: thumbnailSchema },
    maxres: { type: thumbnailSchema },
  },
  { _id: false },
);

const channelSnippetSchema = new Schema<ChannelSnippet>(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    customUrl: { type: String },
    publishedAt: { type: String, required: true },
    country: { type: String },
    thumbnails: { type: thumbnailsSchema, default: {} },
  },
  { _id: false },
);

const channelStatisticsSchema = new Schema<ChannelStatistics>(
  {
    viewCount: { type: Number, default: null, min: 0 },
    subscriberCount: { type: Number, default: null, min: 0 },
    hiddenSubscriberCount: { type: Boolean, required: true },
    videoCount: { type: Number, default: null, min: 0 },
  },
  { _id: false },
);

const channelSchema = new Schema<ChannelRecord>(
  {
    userId: { type: Schema.Types.ObjectId, required: true, select: false, ref: 'User' },
    channelId: { type: String },
    uploadsPlaylistId: { type: String, select: false },
    snippet: { type: channelSnippetSchema, default: undefined },
    statistics: { type: channelStatisticsSchema, default: undefined },
    fetchedAt: { type: Date },
    refreshLockId: { type: String, select: false },
    refreshLockUntil: { type: Date, select: false },
    refreshCooldownUntil: { type: Date, select: false },
  },
  { timestamps: true },
);

channelSchema.index({ userId: 1 }, { unique: true });
channelSchema.index({ userId: 1, channelId: 1 }, { unique: true });

export const ChannelModel = model<ChannelRecord>('Channel', channelSchema);
