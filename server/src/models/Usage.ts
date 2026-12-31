import { Schema, model } from 'mongoose';
import { owner } from './Studio.js';
const usage = new Schema(
  { userId: owner, feature: String, model: String, tokensIn: Number, tokensOut: Number, ok: Boolean },
  { timestamps: true },
);
usage.index({ userId: 1, createdAt: -1 });
export const Usage = model('UsageEvent', usage);
