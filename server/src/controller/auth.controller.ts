import { createIdentityVerifier } from '../services/googleIdentity.service.js';
import { comparePassword } from '../utils/password.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { classifyRefreshToken } from '../utils/refreshTokenState.js';
import type { RequestHandler } from 'express';
import * as userDao from '../dao/user.dao.js';
import { env } from '../config/env.js';
import type {
  AuthTokenResponse,
  EmailBody,
  LoginBody,
  RegisterBody,
  RefreshSessionUser,
  ResetPasswordBody,
  TokenBody,
} from '../types/auth.types.js';
import type { ParamsDictionary } from 'express-serve-static-core';
import { AppError } from '../utils/AppError.js';
import { apiResponse } from '../utils/apiResponse.js';
import {
  createAccessToken,
  createRefreshToken,
  createSingleUseToken,
  hashToken,
  recreateRefreshToken,
  tokenHashesMatch,
  verifyRefreshToken,
} from '../utils/authTokens.js';
import { sendPasswordResetEmail, sendVerificationEmail } from '../services/email.service.js';

const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000;
const REFRESH_COOKIE_NAME = 'refreshToken';
const REFRESH_COOKIE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const REFRESH_TOKEN_GRACE_MS = 10 * 1000;

const refreshCookieOptions = {
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: env.NODE_ENV === 'production',
  path: '/api/v1/auth',
  maxAge: REFRESH_COOKIE_TTL_MS,
};

const clearRefreshCookie = (res: Parameters<RequestHandler>[1]): void => {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'strict',
    secure: env.NODE_ENV === 'production',
    path: '/api/v1/auth',
  });
};

const issueSession = async (
  user: AuthTokenResponse['user'],
  sessionVersion: number,
  res: Parameters<RequestHandler>[1],
): Promise<AuthTokenResponse> => {
  const refresh = createRefreshToken(user.id, env.REFRESH_TOKEN_SECRET);
  await userDao.saveRefreshToken(
    user.id,
    hashToken(refresh.token),
    refresh.jti,
    refresh.issuedAt,
    refresh.expiresAt,
  );
  res.cookie(REFRESH_COOKIE_NAME, refresh.token, {
    ...refreshCookieOptions,
    expires: refresh.expiresAt,
  });

  return {
    user,
    accessToken: createAccessToken(
      { id: user.id, email: user.email, sessionVersion },
      env.ACCESS_TOKEN_SECRET,
    ),
  };
};

const respondWithRefreshedSession = (
  session: RefreshSessionUser,
  refreshToken: string,
  refreshExpiresAt: Date,
  res: Parameters<RequestHandler>[1],
): void => {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...refreshCookieOptions,
    expires: refreshExpiresAt,
  });

  const data: AuthTokenResponse = {
    user: session.user,
    accessToken: createAccessToken(
      {
        id: session.user.id,
        email: session.user.email,
        sessionVersion: session.sessionVersion,
      },
      env.ACCESS_TOKEN_SECRET,
    ),
  };

  res.status(200).json(apiResponse({ message: 'Session refreshed.', data }));
};

/** Registers an account and sends its verification link without creating a session. */
export const register: RequestHandler = asyncHandler<ParamsDictionary, unknown, RegisterBody>(
  async (req, res) => {
    const { name, email, password } = req.body;
    const user = await userDao.createUser({ name, email, password });
    const verificationToken = createSingleUseToken();

    await userDao.setEmailVerificationToken(
      user.id,
      verificationToken.hash,
      new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS),
    );
    await sendVerificationEmail(user.email, verificationToken.token);

    res.status(201).json(
      apiResponse({
        message: 'Account created. Check your email to verify your address.',
        data: { user },
      }),
    );
  },
);

/** Verifies an address using and consuming a single-use token. */
export const verifyEmail: RequestHandler = asyncHandler<ParamsDictionary, unknown, TokenBody>(
  async (req, res) => {
    const { token } = req.body;
    const user = await userDao.verifyEmailToken(hashToken(token), new Date());

    if (!user) {
      throw new AppError(400, 'This verification link is invalid or expired.');
    }

    res.status(200).json(
      apiResponse({
        message: 'Email verified. You can now log in.',
        data: { user },
      }),
    );
  },
);

/** Resends verification email while keeping the response generic for every address. */
export const resendVerification: RequestHandler = asyncHandler<ParamsDictionary, unknown, EmailBody>(
  async (req, res) => {
    const { email } = req.body;
    const user = await userDao.findByEmail(email);

    if (user && !user.emailVerified) {
      const verificationToken = createSingleUseToken();
      await userDao.setEmailVerificationToken(
        user.id,
        verificationToken.hash,
        new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS),
      );
      await sendVerificationEmail(user.email, verificationToken.token);
    }

    res.status(200).json(
      apiResponse({
        message: 'If that account needs verification, an email will be sent.',
        data: {},
      }),
    );
  },
);

/** Authenticates a verified account and creates a rotated refresh session. */
export const login: RequestHandler = asyncHandler<ParamsDictionary, unknown, LoginBody>(async (req, res) => {
  const { email, password } = req.body;
  const loginUser = await userDao.findByEmailForLogin(email);

  if (!loginUser?.passwordHash || !(await comparePassword(password, loginUser.passwordHash))) {
    throw new AppError(401, 'Invalid credentials');
  }

  if (!loginUser.emailVerified) {
    throw new AppError(403, 'Verify your email address before logging in.');
  }

  const data = await issueSession(loginUser.user, loginUser.sessionVersion, res);
  res.status(200).json(apiResponse({ message: 'Login successful.', data }));
});

/** Rotates the refresh cookie atomically and invalidates the session on reuse. */
export const refresh: RequestHandler = asyncHandler(async (req, res) => {
  const cookie = req.cookies?.[REFRESH_COOKIE_NAME];

  if (typeof cookie !== 'string') {
    clearRefreshCookie(res);
    throw new AppError(401, 'Refresh session is invalid or expired.');
  }

  let claims: { userId: string; jti: string };

  try {
    claims = verifyRefreshToken(cookie, env.REFRESH_TOKEN_SECRET);
  } catch (error) {
    clearRefreshCookie(res);
    throw error;
  }

  const presentedHash = hashToken(cookie);
  let session = await userDao.findByIdForRefresh(claims.userId);

  if (!session) {
    clearRefreshCookie(res);
    throw new AppError(401, 'Refresh session is invalid or expired.');
  }

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const now = new Date();
    const match = classifyRefreshToken(
      presentedHash,
      {
        currentHash: session.refreshTokenHash,
        currentExpiresAt: session.refreshTokenExpiresAt,
        previousHash: session.previousRefreshTokenHash,
        previousExpiresAt: session.previousRefreshTokenExpiresAt,
      },
      now,
    );

    if (match === 'expired' || match === 'reuse') {
      await userDao.clearRefreshSession(session.user.id);
      clearRefreshCookie(res);
      throw new AppError(
        401,
        match === 'reuse'
          ? 'Refresh token reuse detected. Please log in again.'
          : 'Refresh session is invalid or expired.',
      );
    }

    if (match === 'previous') {
      if (
        !session.refreshTokenJti ||
        session.refreshTokenIssuedAt === null ||
        !session.refreshTokenExpiresAt
      ) {
        await userDao.clearRefreshSession(session.user.id);
        clearRefreshCookie(res);
        throw new AppError(401, 'Refresh session is invalid or expired.');
      }

      const currentRefresh = recreateRefreshToken(
        session.user.id,
        session.refreshTokenJti,
        session.refreshTokenIssuedAt,
        session.refreshTokenExpiresAt,
        env.REFRESH_TOKEN_SECRET,
      );

      if (!tokenHashesMatch(hashToken(currentRefresh.token), session.refreshTokenHash ?? '')) {
        await userDao.clearRefreshSession(session.user.id);
        clearRefreshCookie(res);
        throw new AppError(401, 'Refresh session is invalid or expired.');
      }

      respondWithRefreshedSession(session, currentRefresh.token, currentRefresh.expiresAt, res);
      return;
    }

    const nextRefresh = createRefreshToken(session.user.id, env.REFRESH_TOKEN_SECRET);
    const rotated = await userDao.rotateRefreshToken(
      session.user.id,
      presentedHash,
      hashToken(nextRefresh.token),
      nextRefresh.jti,
      nextRefresh.issuedAt,
      nextRefresh.expiresAt,
      new Date(now.getTime() + REFRESH_TOKEN_GRACE_MS),
      session.sessionVersion,
      now,
    );

    if (rotated) {
      respondWithRefreshedSession(session, nextRefresh.token, nextRefresh.expiresAt, res);
      return;
    }

    session = await userDao.findByIdForRefresh(claims.userId);

    if (!session) {
      clearRefreshCookie(res);
      throw new AppError(401, 'Refresh session is invalid or expired.');
    }
  }

  throw new AppError(503, 'Refresh session is being updated. Please retry.');
});

/** Logs out the authenticated account and clears its refresh cookie. */
export const logout: RequestHandler = asyncHandler(async (req, res) => {
  const user = req.authUser;

  if (!user) {
    throw new AppError(401, 'Authentication is required.');
  }

  await userDao.clearRefreshSession(user.id);
  clearRefreshCookie(res);
  res.status(200).json(apiResponse({ message: 'Logged out successfully.', data: {} }));
});

/** Returns the profile associated with the current access token. */
export const me: RequestHandler = asyncHandler(async (req, res) => {
  const authUser = req.authUser;

  if (!authUser) {
    throw new AppError(401, 'Authentication is required.');
  }

  const user = await userDao.findById(authUser.id);

  if (!user) {
    throw new AppError(401, 'Authentication is required.');
  }

  res.status(200).json(apiResponse({ message: 'Account loaded.', data: { user } }));
});

/** Sends a password-reset link without disclosing whether an account exists. */
export const forgotPassword: RequestHandler = asyncHandler<ParamsDictionary, unknown, EmailBody>(
  async (req, res) => {
    const { email } = req.body;
    const user = await userDao.findByEmail(email);

    if (user) {
      const resetToken = createSingleUseToken();
      await userDao.setPasswordResetToken(
        user.id,
        resetToken.hash,
        new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      );
      await sendPasswordResetEmail(user.email, resetToken.token);
    }

    res.status(200).json(
      apiResponse({
        message: 'If an account exists for that email, a reset link will be sent.',
        data: {},
      }),
    );
  },
);

/** Changes the password, verifies the email, and ends existing sessions. */
export const resetPassword: RequestHandler = asyncHandler<ParamsDictionary, unknown, ResetPasswordBody>(
  async (req, res) => {
    const { token, password } = req.body;
    const user = await userDao.resetPasswordWithToken(hashToken(token), password, new Date());

    if (!user) {
      throw new AppError(400, 'This password-reset link is invalid or expired.');
    }

    clearRefreshCookie(res);
    res.status(200).json(
      apiResponse({
        message: 'Password reset. You can now log in.',
        data: { user },
      }),
    );
  },
);

const googleClientId = process.env.GOOGLE_SIGN_IN_CLIENT_ID?.trim() || env.GOOGLE_CLIENT_ID || '';
const verifyGoogle = createIdentityVerifier(googleClientId);
export const googleConfig: RequestHandler = (_req, res) => {
  res.json(apiResponse({ message: 'Sign-in options.', data: { clientId: googleClientId } }));
};
export const googleLogin = asyncHandler(async (req, res) => {
  const credential = (req.body as { credential?: unknown })?.credential;
  const account = await userDao.googleAccount(await verifyGoogle(credential));
  const data = await issueSession(account.user, account.sessionVersion, res);
  res.json(apiResponse({ message: 'Login successful.', data }));
});
