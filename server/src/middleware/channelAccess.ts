import { rateLimit } from 'express-rate-limit';
import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError.js';

export const requireYouTubeApiKey = (apiKey: string | null): RequestHandler =>
  (_req, _res, next) => {
    if (!apiKey) {
      next(new AppError(503, 'YouTube data is not configured.'));
      return;
    }
    next();
  };

export const createUserRateLimiter = (limit: number) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.authUser?.id ?? 'unauthenticated',
    handler: (_req, _res, next) => {
      next(new AppError(429, 'Too many channel requests. Please try again later.'));
    },
  });

export const channelRequestLimiter = createUserRateLimiter(120);
export const channelMutationLimiter = createUserRateLimiter(20);
export const channelRefreshLimiter = createUserRateLimiter(6);
export const youtubeOAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.authUser?.id ?? 'unauthenticated',
  handler: (_req, _res, next) => {
    next(new AppError(429, 'Too many YouTube authorization requests. Please try again later.'));
  },
});
export const youtubeOAuthCallbackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new AppError(429, 'Too many YouTube authorization callbacks. Please try again later.'));
  },
});

export const transcriptLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) =>
    `${req.authUser?.id ?? 'unauthenticated'}:${req.params.videoId ?? 'unknown'}`,
  handler: (_req, _res, next) => {
    next(new AppError(429, 'Too many transcript requests for this video. Please try again later.'));
  },
});

export const commentImportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 6,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.authUser?.id ?? 'unauthenticated'}:${req.params.videoId ?? 'unknown'}`,
  handler: (_req, _res, next) => {
    next(new AppError(429, 'Too many comment imports for this video. Please try again later.'));
  },
});

export const captionImportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.authUser?.id ?? 'unauthenticated'}:${req.params.videoId ?? 'unknown'}`,
  handler: (_req, _res, next) => {
    next(new AppError(429, 'Too many caption imports for this video. Please try again later.'));
  },
});

export const insightAnalysisLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 6,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.authUser?.id ?? 'unauthenticated'}:${req.params.videoId ?? 'insights'}`,
  handler: (_req, _res, next) => {
    next(new AppError(429, 'Too many audience insight analyses for this video. Please try again later.'));
  },
});
