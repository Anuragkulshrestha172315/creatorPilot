import type { HydratedDocument } from 'mongoose';

export interface UserRecord {
  preferences?: import('../services/preferences.service.js').Preferences;
  bio?: string;
  niche?: string;
  saved?: string[];
  name: string;
  email: string;
  password?: string;
  googleId?: string;
  emailVerified: boolean;
  sessionVersion: number;
  refreshTokenHash?: string;
  refreshTokenJti?: string;
  refreshTokenIssuedAt?: number;
  refreshTokenExpiresAt?: Date;
  previousRefreshTokenHash?: string;
  previousRefreshTokenExpiresAt?: Date;
  emailVerificationTokenHash?: string;
  emailVerificationTokenExpiresAt?: Date;
  passwordResetTokenHash?: string;
  passwordResetTokenExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type UserDocument = HydratedDocument<UserRecord>;

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  createdAt: Date;
}

export interface LoginUser {
  user: PublicUser;
  passwordHash: string | null;
  emailVerified: boolean;
  sessionVersion: number;
}

export interface RefreshSessionUser {
  user: PublicUser;
  refreshTokenHash: string | null;
  refreshTokenJti: string | null;
  refreshTokenIssuedAt: number | null;
  refreshTokenExpiresAt: Date | null;
  previousRefreshTokenHash: string | null;
  previousRefreshTokenExpiresAt: Date | null;
  sessionVersion: number;
}

export interface AuthSessionUser {
  id: string;
  email: string;
  emailVerified: boolean;
  sessionVersion: number;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
}

export interface AccessTokenIdentity extends AuthenticatedUser {
  sessionVersion: number;
}

export interface FieldError {
  field: string;
  message: string;
}

export interface RegisterBody {
  name: string;
  email: string;
  password: string;
}

export interface LoginBody {
  email: string;
  password: string;
}

export interface EmailBody {
  email: string;
}

export interface TokenBody {
  token: string;
}

export interface ResetPasswordBody extends TokenBody {
  password: string;
}

export interface AuthTokenResponse {
  accessToken: string;
  user: PublicUser;
}
