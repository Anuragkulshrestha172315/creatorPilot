import { Schema, model } from 'mongoose';
import type {
  Thumbnails,
  VideoContentDetails,
  VideoRecord,
  VideoSnippet,
  VideoStatistics,
} from '../types/channel.types.js';

const thumbnailsSchema = new Schema<Thumbnails>(
  {
    default: { type: new Schema({ url: String, width: Number, height: Number }, { _id: false }) },
    medium: { type: new Schema({ url: String, width: Number, height: Number }, { _id: false }) },
    high: { type: new Schema({ url: String, width: Number, height: Number }, { _id: false }) },
    standard: { type: new Schema({ url: String, width: Number, height: Number }, { _id: false }) },
    maxres: { type: new Schema({ url: String, width: Number, height: Number }, { _id: false }) },
  },
  { _id: false },
);

const videoSnippetSchema = new Schema<VideoSnippet>(
  {
    publishedAt: { type: String, required: true },
    channelId: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    thumbnails: { type: thumbnailsSchema, default: {} },
    channelTitle: { type: String, required: true },
    tags: [{ type: String }],
    categoryId: { type: String },
    liveBroadcastContent: { type: String, enum: ['none', 'upcoming', 'live'] },
  },
  { _id: false },
);

const videoStatisticsSchema = new Schema<VideoStatistics>(
  {
    viewCount: { type: Number, default: null, min: 0 },
    likeCount: { type: Number, default: null, min: 0 },
    commentCount: { type: Number, default: null, min: 0 },
  },
  { _id: false },
);

const videoContentDetailsSchema = new Schema<VideoContentDetails>(
  {
    duration: { type: String, required: true },
    durationSeconds: { type: Number, min: 0, default: null },
  },
  { _id: false },
);

const videoTranscriptSchema = new Schema(
  {
    text: { type: String, required: true },
    source: { type: String, enum: ['manual', 'youtube'], required: true, default: 'manual' },
    updatedAt: { type: Date, required: true },
  },
  { _id: false },
);

const videoSchema = new Schema<VideoRecord>(
  {
    userId: { type: Schema.Types.ObjectId, required: true, select: false, ref: 'User' },
    videoId: { type: String, required: true },
    channelId: { type: String, required: true },
    snippet: { type: videoSnippetSchema, required: true },
    statistics: { type: videoStatisticsSchema, required: true },
    contentDetails: { type: videoContentDetailsSchema, required: true },
    transcript: { type: videoTranscriptSchema, default: undefined },
    hasTranscript: { type: Boolean, default: false },
    isLatest: { type: Boolean, default: true, select: false },
  },
  { timestamps: true },
);

videoSchema.index({ userId: 1, videoId: 1 }, { unique: true });
videoSchema.index({ userId: 1, 'snippet.publishedAt': -1 });

videoSchema.index({userId:1,'transcript.text':'text'});
export const VideoModel = model<VideoRecord>('Video', videoSchema);
