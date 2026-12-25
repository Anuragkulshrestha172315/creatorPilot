import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { AccessTokenIdentity } from '../types/auth.types.js';
import { AppError } from './AppError.js';

const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL = '7d';
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Creates the short-lived bearer token returned to the client. */
export const createAccessToken = (
  user: AccessTokenIdentity,
  secret: string,
): string =>
  jwt.sign({ email: user.email, sessionVersion: user.sessionVersion }, secret, {
    subject: user.id,
    expiresIn: ACCESS_TOKEN_TTL,
    algorithm: 'HS256',
  });

/** Verifies an access token and returns its authenticated identity. */
export const verifyAccessToken = (token: string, secret: string): AccessTokenIdentity => {
  let payload: string | jwt.JwtPayload;

  try {
    payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      throw new AppError(401, 'Invalid or expired access token.');
    }
    throw error;
  }

  if (
    typeof payload === 'string' ||
    typeof payload.sub !== 'string' ||
    typeof payload.email !== 'string' ||
    typeof payload.sessionVersion !== 'number' ||
    !Number.isInteger(payload.sessionVersion)
  ) {
    throw new AppError(401, 'Invalid access token.');
  }

  return {
    id: payload.sub,
    email: payload.email,
    sessionVersion: payload.sessionVersion,
  };
};

/** Creates a refresh JWT with a unique identifier and its database expiry. */
export const createRefreshToken = (
  userId: string,
  secret: string,
): { token: string; jti: string; issuedAt: number; expiresAt: Date } => {
  const jti = randomUUID();
  const issuedAt = Math.floor(Date.now() / 1000);
  const token = jwt.sign({ jti, iat: issuedAt }, secret, {
    subject: userId,
    expiresIn: REFRESH_TOKEN_TTL,
    algorithm: 'HS256',
  });

  return {
    token,
    jti,
    issuedAt,
    expiresAt: new Date((issuedAt * 1000) + REFRESH_TOKEN_TTL_MS),
  };
};

/** Recreates the current refresh JWT during the previous-token grace window. */
export const recreateRefreshToken = (
  userId: string,
  jti: string,
  issuedAt: number,
  expiresAt: Date,
  secret: string,
): { token: string; expiresAt: Date } => ({
  token: jwt.sign({ jti, iat: issuedAt }, secret, {
    subject: userId,
    expiresIn: REFRESH_TOKEN_TTL,
    algorithm: 'HS256',
  }),
  expiresAt,
});

/** Verifies a refresh JWT and returns its subject and unique token identifier. */
export const verifyRefreshToken = (
  token: string,
  secret: string,
): { userId: string; jti: string } => {
  let payload: string | jwt.JwtPayload;

  try {
    payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      throw new AppError(401, 'Invalid or expired refresh token.');
    }
    throw error;
  }

  if (
    typeof payload === 'string' ||
    typeof payload.sub !== 'string' ||
    typeof payload.jti !== 'string'
  ) {
    throw new AppError(401, 'Invalid refresh token.');
  }

  return { userId: payload.sub, jti: payload.jti };
};

/** Generates a 32-byte single-use token and its SHA-256 database value. */
export const createSingleUseToken = (): { token: string; hash: string } => {
  const token = randomBytes(32).toString('hex');
  return { token, hash: hashToken(token) };
};

/** Hashes a token before it is stored in the database. */
export const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

/** Compares token hashes without leaking their contents through timing. */
export const tokenHashesMatch = (left: string, right: string): boolean => {
  const leftBuffer = Buffer.from(left, 'hex');
  const rightBuffer = Buffer.from(right, 'hex');

  return (
    leftBuffer.length === 32 &&
    rightBuffer.length === 32 &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
};
