import { Schema, model } from 'mongoose';
import { owner } from './Studio.js';
const subscription = new Schema(
  {
    userId: owner,
    plan: String,
    providerId: String,
    status: String,
    currentPeriodEnd: Date,
    eventTime: Number,
  },
  { timestamps: true },
);
subscription.index({ userId: 1 }, { unique: true });
subscription.index(
  { providerId: 1 },
  { unique: true, partialFilterExpression: { providerId: { $type: 'string' } } },
);
export const Subscription = model('Subscription', subscription);
const webhook = new Schema({ userId: owner, providerEventId: String, processedAt: Date });
webhook.index({ userId: 1, processedAt: -1 });
webhook.index({ providerEventId: 1 }, { unique: true });
export const Webhook = model('WebhookEvent', webhook);
