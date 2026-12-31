import { randomBytes } from 'node:crypto';
import dotenv from 'dotenv';

if (process.env.NODE_ENV !== 'test') dotenv.config();

const mongodbUri = process.env.MONGODB_URI;

if (!mongodbUri) {
  throw new Error('MONGODB_URI is required. Set it in server/.env.');
}

const port = Number(process.env.PORT ?? 5000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

const nodeEnv = process.env.NODE_ENV ?? 'development';

if (!['development', 'production', 'test'].includes(nodeEnv)) {
  throw new Error('NODE_ENV must be development, production, or test.');
}

const isProduction = nodeEnv === 'production';
const configuredClientUrl = process.env.CLIENT_URL ?? (isProduction ? process.env.RENDER_EXTERNAL_URL : 'http://localhost:5173');

if (!configuredClientUrl) {
  throw new Error('CLIENT_URL is required in production.');
}

let clientUrl: string;

try {
  const parsedClientUrl = new URL(configuredClientUrl);
  if (!['http:', 'https:'].includes(parsedClientUrl.protocol)) {
    throw new Error('CLIENT_URL must use HTTP or HTTPS.');
  }
  clientUrl = parsedClientUrl.origin;
} catch {
  throw new Error('CLIENT_URL must be a valid HTTP or HTTPS origin.');
}

if(isProduction&&(!clientUrl.startsWith('https://')||!process.env.REDIS_URL))throw new Error('HTTPS client and Redis URL required.');
if(isProduction&&['DAILY_LIMIT','MONTHLY_LIMIT','DAILY_CHAT_LIMIT'].some(key=>!/^\d+$/.test(process.env[key]??'')))throw new Error('Set production usage limits.');
const accessTokenSecret = process.env.ACCESS_TOKEN_SECRET;
const refreshTokenSecret = process.env.REFRESH_TOKEN_SECRET;
const isProductionSecret = (secret: string | undefined): boolean =>
  Boolean(
    secret &&
      secret === secret.trim() &&
      secret.length >= 32 &&
      !secret.startsWith('replace-with-'),
  );

if (isProduction) {
  if (!isProductionSecret(accessTokenSecret)) {
    throw new Error(
      'ACCESS_TOKEN_SECRET must be a unique random value of at least 32 characters in production.',
    );
  }
  if (!isProductionSecret(refreshTokenSecret)) {
    throw new Error(
      'REFRESH_TOKEN_SECRET must be a unique random value of at least 32 characters in production.',
    );
  }
  if (accessTokenSecret === refreshTokenSecret) {
    throw new Error('ACCESS_TOKEN_SECRET and REFRESH_TOKEN_SECRET must be different.');
  }
}

const smtpValues = {
  host: process.env.SMTP_HOST,
  port: process.env.SMTP_PORT,
  user: process.env.SMTP_USER,
  pass: process.env.SMTP_PASS,
  mailFrom: process.env.MAIL_FROM,
};
const configuredSmtpValues = Object.values(smtpValues).filter(Boolean).length;
const hasSmtp = configuredSmtpValues === Object.values(smtpValues).length;

if (configuredSmtpValues > 0 && !hasSmtp) {
  throw new Error('SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and MAIL_FROM must be configured together.');
}

if (isProduction && !hasSmtp) {
  throw new Error('SMTP settings are required in production.');
}

const smtpPort = smtpValues.port ? Number(smtpValues.port) : undefined;

if (smtpPort !== undefined && (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535)) {
  throw new Error('SMTP_PORT must be an integer between 1 and 65535.');
}

const createDevelopmentSecret = (): string => randomBytes(64).toString('hex');
const resolvedAccessTokenSecret = accessTokenSecret?.trim()
  ? accessTokenSecret
  : createDevelopmentSecret();
const resolvedRefreshTokenSecret = refreshTokenSecret?.trim()
  ? refreshTokenSecret
  : createDevelopmentSecret();

const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim() || null;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() || null;
const googleRedirectUri = process.env.GOOGLE_REDIRECT_URI?.trim() || null;
const tokenEncryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() || null;
const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || null;
const geminiModel = process.env.GEMINI_MODEL?.trim() || 'gemini-3.1-flash-lite';

if (tokenEncryptionKey && !/^[a-f\d]{64}$/iu.test(tokenEncryptionKey)) {
  throw new Error('TOKEN_ENCRYPTION_KEY must be a 32-byte key encoded as 64 hexadecimal characters.');
}

if (googleRedirectUri) {
  try {
    const parsedRedirectUri = new URL(googleRedirectUri);
    if (!['http:', 'https:'].includes(parsedRedirectUri.protocol)||(isProduction&&parsedRedirectUri.protocol!=='https:')) {
      throw new Error();
    }
  } catch {
    throw new Error('GOOGLE_REDIRECT_URI must be a valid HTTP or HTTPS URL.');
  }
}

if (!isProduction && (!accessTokenSecret?.trim() || !refreshTokenSecret?.trim())) {
  console.warn('Auth token secrets are ephemeral in this environment; set ACCESS_TOKEN_SECRET and REFRESH_TOKEN_SECRET to persist sessions across restarts.');
}

export const env = {
  MONGODB_URI: mongodbUri,
  PORT: port,
  NODE_ENV: nodeEnv,
  REDIS_URL: process.env.REDIS_URL?.trim() || 'redis://localhost:6379',
  YOUTUBE_API_KEY: process.env.YOUTUBE_API_KEY?.trim() || null,
  CLIENT_URL: clientUrl,
  ACCESS_TOKEN_SECRET: resolvedAccessTokenSecret,
  REFRESH_TOKEN_SECRET: resolvedRefreshTokenSecret,
  GOOGLE_CLIENT_ID: googleClientId,
  GOOGLE_CLIENT_SECRET: googleClientSecret,
  GOOGLE_REDIRECT_URI: googleRedirectUri,
  TOKEN_ENCRYPTION_KEY: tokenEncryptionKey,
  GEMINI_API_KEY: geminiApiKey,
  GEMINI_MODEL: geminiModel,
  SMTP: hasSmtp
    ? {
        host: smtpValues.host!,
        port: smtpPort!,
        user: smtpValues.user!,
        pass: smtpValues.pass!,
        mailFrom: smtpValues.mailFrom!,
      }
    : null,
} as const;
