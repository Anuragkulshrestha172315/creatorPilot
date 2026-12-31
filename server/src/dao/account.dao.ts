import type { Preferences } from '../services/preferences.service.js';
import { Subscription } from '../models/Billing.js';
import mongoose, { Types } from 'mongoose';
import { UserModel } from '../models/User.js';
import { Usage } from '../models/Usage.js';
import { hashPassword, comparePassword } from '../utils/password.js';
import { AppError } from '../utils/AppError.js';
import { fresh, visible } from './studio.dao.js';
import { CommentImportModel } from '../models/CommentImport.js';
import { ChannelModel } from '../models/Channel.js';

export function limits(prefix = '') {
  const read = (key: string) => {
    const raw = process.env[prefix + key];
    if (!raw && process.env.NODE_ENV !== 'production') return null;
    if (!raw || !/^\d+$/.test(raw) || !Number.isSafeInteger(+raw))
      throw new AppError(503, 'Usage limits require configuration.');
    return +raw;
  };
  return { daily: read('DAILY_LIMIT'), monthly: read('MONTHLY_LIMIT'), chat: read('DAILY_CHAT_LIMIT') };
}
export function checkLimits(
  counts: { daily: number; monthly: number; chat: number },
  caps: ReturnType<typeof limits>,
  feature: string,
) {
  if (
    (caps.daily !== null && counts.daily >= caps.daily) ||
    (caps.monthly !== null && counts.monthly >= caps.monthly) ||
    (feature === 'chat' && caps.chat !== null && counts.chat >= caps.chat)
  )
    throw new AppError(429, 'Usage limit reached. Check Profile for your allowance.');
}
export async function usage(userId: string, session: mongoose.ClientSession | null = null) {
  const now = new Date();
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const filter = { userId, createdAt: { $gte: day } };
  const daily = await Usage.countDocuments(filter).session(session);
  const monthly = await Usage.countDocuments({ userId, createdAt: { $gte: start } }).session(session);
  const chat = await Usage.countDocuments({ ...filter, feature: 'chat' }).session(session);
  const active = await Subscription.findOne({ userId, status: 'active', currentPeriodEnd: { $gt: now } })
    .session(session)
    .lean();
  const plan = active?.plan;
  return {
    daily,
    monthly,
    chat,
    limits: limits(plan === 'monthly' || plan === 'yearly' ? plan.toUpperCase() + '_' : ''),
  };
}
export const reserve = (userId: string, feature: string, model: string) =>
  mongoose.connection.transaction(async (session) => {
    // Serialize reservations for this account, including concurrent API and worker calls.
    const account = await UserModel.updateOne({ _id: userId }, { $inc: { __v: 1 } }, { session });
    if (!account.matchedCount) throw new AppError(404, 'Account unavailable.');
    const counts = await usage(userId, session);
    checkLimits(counts, counts.limits, feature);
    const [event] = await Usage.create([{ userId, feature, model, ok: false, tokensIn: 0, tokensOut: 0 }], {
      session,
    });
    return async (ok: boolean, tokensIn = 0, tokensOut = 0) =>
      Usage.updateOne({ userId, _id: event._id }, { ok, tokensIn, tokensOut });
  });
const fields = 'name bio niche saved preferences';
export const updatePreferences = (userId: string, updates: Preferences) => {
  const changes = Object.fromEntries(
    Object.entries(updates).map(([group, value]) => ['preferences.' + group, value]),
  );
  return UserModel.findByIdAndUpdate(
    userId,
    { $set: changes },
    { returnDocument: 'after', runValidators: true },
  )
    .select(fields)
    .lean();
};
export const profile = (userId: string) => UserModel.findById(userId, fields).lean();
export const rename = (userId: string, name: string, bio?: string, niche?: string) =>
  UserModel.findByIdAndUpdate(userId, { name, bio, niche }, { returnDocument: 'after', runValidators: true })
    .select(fields)
    .lean();
export async function bookmark(userId: string, id: string, save: boolean) {
  const result = await UserModel.findOneAndUpdate(
    save ? { _id: userId, $or: [{ saved: id }, { 'saved.99': { $exists: false } }] } : { _id: userId },
    save ? { $addToSet: { saved: id } } : { $pull: { saved: id } },
    { returnDocument: 'after' },
  )
    .select('saved')
    .lean();
  if (!result) throw new AppError(409, 'Your library holds 100 items. Remove one before saving another.');
  return result;
}
export async function confirm(userId: string, password: unknown) {
  const user = await UserModel.findById(userId).select('+password').lean();
  if (
    !user?.password ||
    typeof password !== 'string' ||
    Buffer.byteLength(password) > 72 ||
    !(await comparePassword(password, user.password))
  )
    throw new AppError(403, 'Confirm your current password. Google users can set one with Forgot password.');
  return user.password;
}
export const changePassword = async (userId: string, current: string, password: string) => {
  const updated = await UserModel.updateOne(
    { _id: userId, password: current },
    {
      $set: { password: await hashPassword(password) },
      $inc: { sessionVersion: 1 },
      $unset: {
        passwordResetTokenHash: 1,
        passwordResetTokenExpiresAt: 1,
        refreshTokenHash: 1,
        previousRefreshTokenHash: 1,
      },
    },
  );
  return updated.matchedCount ? { changed: true } : null;
};
const owned = () => Object.values(mongoose.models).filter((m) => m.schema.path('userId'));
export const erase = (userId: string, password: string) =>
  mongoose.connection.transaction(async (session) => {
    const deleted = await UserModel.deleteOne({ _id: userId, password }, { session });
    if (!deleted.deletedCount) throw new AppError(409, 'Account changed. Retry.');
    for (const m of owned()) await m.deleteMany({ userId }, { session });
  });
export async function exportAccount(userId: string) {
  const result: Record<string, unknown> = {
    user: await UserModel.findById(
      userId,
      'name bio niche saved preferences email emailVerified createdAt',
    ).lean(),
  };
  const current = await ChannelModel.exists({ userId, fetchedAt: fresh() });
  const videos = await CommentImportModel.distinct('videoId', { userId, fetchedAt: fresh() });
  for (const model of owned()) {
    const name = model.modelName;
    const query: Record<string, unknown> = { userId: new Types.ObjectId(userId) };
    if (model.schema.path('expiresAt')) Object.assign(query, visible());
    if (['Channel', 'Video', 'Insight', 'Comment', 'CommentImport'].includes(name) && !current) continue;
    if (['Insight', 'Comment', 'CommentImport'].includes(name)) query.videoId = { $in: videos };
    const rows = await model
      .find(query)
      .select('-input -result -jobId -lockId -encryptedRefreshToken')
      .lean();
    if (name === 'Video')
      for (const row of rows)
        if (row.transcript?.source === 'youtube' && row.transcript.updatedAt <= fresh().$gt)
          delete row.transcript;
    result[name] = rows;
  }
  return result;
}
