import { PublicSnapshot } from '../models/PublicSnapshot.js';
import type { ChannelResource } from '../types/channel.types.js';
export async function observe({ id: channelId, statistics: s }: ChannelResource) {
  const day = new Date();
  day.setUTCHours(0, 0, 0, 0);
  await PublicSnapshot.updateOne(
    { channelId, day },
    { $set: { subscribers: s.subscriberCount, views: s.viewCount, uploads: s.videoCount } },
    { upsert: true },
  );
  return PublicSnapshot.find(
    { channelId, day: { $gt: new Date(Date.now() - 30 * 86400000) } },
    '-_id day subscribers views uploads',
  )
    .sort({ day: 1 })
    .lean();
}
