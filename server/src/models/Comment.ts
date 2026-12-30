import { Schema, model } from 'mongoose';
import type { CommentRecord } from '../types/comment.types.js';

const commentSchema = new Schema<CommentRecord>(
  {
    userId: { type: Schema.Types.ObjectId, required: true, select: false, ref: 'User' },
    videoId: { type: String, required: true },
    commentId: { type: String, required: true },
    text: { type: String, required: true },
    authorDisplayName: { type: String, required: true },
    publishedAt: { type: Date, required: true },
    likeCount: { type: Number, required: true, min: 0, default: 0 },
    replyCount: { type: Number, required: true, min: 0, default: 0 },
    hasOwnerReply: { type: Boolean, required: true, default: false },
  },
  { timestamps: true },
);

commentSchema.index({ userId: 1, videoId: 1, commentId: 1 }, { unique: true });
commentSchema.index({ userId: 1, videoId: 1, publishedAt: -1 });
commentSchema.index({ userId: 1, videoId: 1, likeCount: -1 });

commentSchema.index({userId:1,'text':'text'});
export const CommentModel = model<CommentRecord>('Comment', commentSchema);
