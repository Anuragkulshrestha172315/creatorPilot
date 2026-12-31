import { Schema, model } from 'mongoose';
const schema = new Schema({
  channelId: { type: String, required: true },
  day: { type: Date, required: true },
  subscribers: Number,
  views: Number,
  uploads: Number,
});
schema.index({ channelId: 1, day: 1 }, { unique: true });
schema.index({ day: 1 }, { expireAfterSeconds: 30 * 86400 });
export const PublicSnapshot = model('PublicSnapshot', schema);
