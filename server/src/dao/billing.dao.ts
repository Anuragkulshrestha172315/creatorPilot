import mongoose from 'mongoose';
import { Subscription, Webhook } from '../models/Billing.js';
import { AppError } from '../utils/AppError.js';
export const subscription = (userId: string) => Subscription.findOne({ userId }).lean();
export async function subscribe(userId: string, plan: string, create: () => Promise<string>) {
  const existing = await subscription(userId);
  if (existing?.providerId && existing.status === 'created' && existing.plan === plan)
    return existing.providerId;
  if (existing && !['cancelled', 'completed', 'expired', 'failed'].includes(existing.status ?? ''))
    throw new AppError(409, 'A subscription already exists.');
  const locked = await Subscription.findOneAndUpdate(
    { userId, status: { $in: ['cancelled', 'completed', 'expired', 'failed'] } },
    { $set: { plan, status: 'creating' }, $unset: { providerId: 1, eventTime: 1, currentPeriodEnd: 1 } },
    { upsert: true, returnDocument: 'after' },
  );
  try {
    const providerId = await create();
    await Subscription.updateOne({ userId, _id: locked._id }, { providerId, status: 'created' });
    return providerId;
  } catch (error) {
    await Subscription.updateOne({ userId, _id: locked._id }, { status: 'failed' });
    throw error;
  }
}
export async function recordEvent(
  providerEventId: string,
  event: { providerId: string; status: string; eventTime: number; currentPeriodEnd: Date },
) {
  return mongoose.connection.transaction(async (session) => {
    const row = await Subscription.findOne({ providerId: event.providerId }).session(session);
    if (!row) return { ignored: true };
    const userId = row.userId;
    if (await Webhook.exists({ userId, providerEventId }).session(session)) return { duplicate: true };
    await Webhook.create([{ userId, providerEventId, processedAt: new Date() }], { session });
    if (
      (row.eventTime ?? 0) > event.eventTime ||
      ['cancelled', 'expired', 'completed'].includes(row.status ?? '')
    )
      return { ignored: true };
    await Subscription.updateOne({ userId, providerId: event.providerId }, event, { session });
    return { processed: true };
  });
}
