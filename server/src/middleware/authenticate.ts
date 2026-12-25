import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/authTokens.js';
import { env } from '../config/env.js';
import { findByIdForAuthentication } from '../dao/user.dao.js';

/** Validates the bearer token and loads the caller's current account. */
export const authenticate: RequestHandler = asyncHandler(async (req, _res, next) => {
  const authorization = req.get('authorization');
  const match = authorization?.match(/^Bearer ([^\s]+)$/i);

  if (!match) {
    throw new AppError(401, 'Authentication is required.');
  }

  const identity = verifyAccessToken(match[1], env.ACCESS_TOKEN_SECRET);
  const user = await findByIdForAuthentication(identity.id);

  if (!user) {
    throw new AppError(401, 'Authentication is required.');
  }

  if (identity.sessionVersion !== user.sessionVersion) {
    throw new AppError(401, 'This session is no longer valid.');
  }

  if (!user.emailVerified) {
    throw new AppError(403, 'Verify your email address to continue.');
  }

  req.authUser = { id: user.id, email: user.email };
  next();
});
