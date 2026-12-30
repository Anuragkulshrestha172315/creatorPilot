import mongoose from 'mongoose';
import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { apiResponse } from '../utils/apiResponse.js';
const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: 1,
  commandTimeout: 2000,
  enableOfflineQueue: false,
});
redis.on('error', () => {});
export const ready = asyncHandler(async (_req, res) => {
  try {
    if (!mongoose.connection.db || mongoose.connection.readyState !== 1) throw new Error();
    await Promise.all([mongoose.connection.db.command({ ping: 1 }, { timeoutMS: 2000 }), redis.ping()]);
    res.json(apiResponse({ message: 'Ready.', data: { db: 'connected', redis: 'connected' } }));
  } catch {
    throw new AppError(503, 'Storage or queue unavailable.');
  }
});
