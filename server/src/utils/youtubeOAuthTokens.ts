import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { AppError } from './AppError.js';

const OAUTH_STATE_TTL_SECONDS = 5 * 60;
const OAUTH_STATE_AUDIENCE = 'creatorpilot-youtube-oauth';
const OAUTH_STATE_ISSUER = 'creatorpilot';

const encryptionKeyFromHex = (value: string): Buffer => {
  if (!/^[a-f\d]{64}$/iu.test(value)) {
    throw new AppError(503, 'YouTube token encryption is not configured.');
  }
  return Buffer.from(value, 'hex');
};

export const createYouTubeOAuthState = (
  userId: string,
  secret: string,
  now: Date = new Date(),
): string =>
  jwt.sign(
    { purpose: 'youtube-oauth', nonce: randomUUID(), iat: Math.floor(now.getTime() / 1000) },
    secret,
    {
      subject: userId,
      expiresIn: OAUTH_STATE_TTL_SECONDS,
      audience: OAUTH_STATE_AUDIENCE,
      issuer: OAUTH_STATE_ISSUER,
      algorithm: 'HS256',
    },
  );

export const verifyYouTubeOAuthState = (
  state: string,
  secret: string,
  now: Date = new Date(),
): string => {
  let payload: string | jwt.JwtPayload;
  try {
    payload = jwt.verify(state, secret, {
      algorithms: ['HS256'],
      audience: OAUTH_STATE_AUDIENCE,
      issuer: OAUTH_STATE_ISSUER,
      clockTimestamp: Math.floor(now.getTime() / 1000),
    });
  } catch (error: unknown) {
    if (error instanceof jwt.JsonWebTokenError) {
      throw new AppError(400, 'YouTube authorization state is invalid or expired.');
    }
    throw error;
  }

  if (
    typeof payload === 'string' ||
    typeof payload.sub !== 'string' ||
    payload.purpose !== 'youtube-oauth' ||
    typeof payload.nonce !== 'string'
  ) {
    throw new AppError(400, 'YouTube authorization state is invalid or expired.');
  }
  return payload.sub;
};

export const encryptYouTubeRefreshToken = (token: string, key: string): string => {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKeyFromHex(key), iv);
  const ciphertext = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString('hex')}.${tag.toString('hex')}.${ciphertext.toString('base64url')}`;
};

export const decryptYouTubeRefreshToken = (encrypted: string, key: string): string => {
  const [version, ivHex, tagHex, ciphertext] = encrypted.split('.');
  if (
    version !== 'v1' ||
    !ivHex ||
    !tagHex ||
    !ciphertext ||
    !/^[a-f\d]{24}$/iu.test(ivHex) ||
    !/^[a-f\d]{32}$/iu.test(tagHex)
  ) {
    throw new AppError(500, 'Stored YouTube authorization is invalid. Disconnect and reconnect YouTube.');
  }

  try {
    const decipher = createDecipheriv('aes-256-gcm', encryptionKeyFromHex(key), Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    return Buffer.concat([
      decipher.update(Buffer.from(ciphertext, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  } catch (error: unknown) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Stored YouTube authorization cannot be decrypted. Disconnect and reconnect YouTube.');
  }
};
