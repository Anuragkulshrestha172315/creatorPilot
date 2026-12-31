import { AppError } from '../utils/AppError.js';
import { UserModel } from '../models/User.js';
import type {
  LoginUser,
  AuthSessionUser,
  PublicUser,
  RefreshSessionUser,
  UserDocument,
} from '../types/auth.types.js';
import { hashPassword } from '../utils/password.js';

const toPublicUser = (user: UserDocument): PublicUser => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  emailVerified: user.emailVerified,
  createdAt: user.createdAt,
});

/** Creates an account; the model hashes its password in the save hook. */
export const createUser = async (input: {
  name: string;
  email: string;
  password: string;
}): Promise<PublicUser> => {
  const user = new UserModel(input);
  await user.save();
  return toPublicUser(user);
};

/** Loads only the fields needed to verify a login password. */
export const findByEmailForLogin = async (email: string): Promise<LoginUser | null> => {
  const user = await UserModel.findOne({ email }).select('+password').exec();

  if (!user) {
    return null;
  }

  return {
    user: toPublicUser(user),
    passwordHash: user.password ?? null,
    emailVerified: user.emailVerified,
    sessionVersion: user.sessionVersion,
  };
};

/** Finds a user by email for non-sensitive account workflows. */
export const findByEmail = async (email: string): Promise<PublicUser | null> => {
  const user = await UserModel.findOne({ email }).exec();
  return user ? toPublicUser(user) : null;
};

/** Finds a public user profile by identifier. */
export const findById = async (userId: string): Promise<PublicUser | null> => {
  const user = await UserModel.findById(userId).exec();
  return user ? toPublicUser(user) : null;
};

/** Loads the stored refresh hash and expiry for atomic token rotation. */
export const findByIdForRefresh = async (userId: string): Promise<RefreshSessionUser | null> => {
  const user = await UserModel.findById(userId)
    .select(
      '+refreshTokenHash +refreshTokenJti +refreshTokenIssuedAt +refreshTokenExpiresAt +previousRefreshTokenHash +previousRefreshTokenExpiresAt',
    )
    .exec();

  if (!user) {
    return null;
  }

  return {
    user: toPublicUser(user),
    refreshTokenHash: user.refreshTokenHash ?? null,
    refreshTokenJti: user.refreshTokenJti ?? null,
    refreshTokenIssuedAt: user.refreshTokenIssuedAt ?? null,
    refreshTokenExpiresAt: user.refreshTokenExpiresAt ?? null,
    previousRefreshTokenHash: user.previousRefreshTokenHash ?? null,
    previousRefreshTokenExpiresAt: user.previousRefreshTokenExpiresAt ?? null,
    sessionVersion: user.sessionVersion,
  };
};

/** Loads the current session version used to revoke access tokens. */
export const findByIdForAuthentication = async (userId: string): Promise<AuthSessionUser | null> => {
  const user = await UserModel.findById(userId).select('_id email emailVerified sessionVersion').exec();

  if (!user) {
    return null;
  }

  return {
    id: user._id.toString(),
    email: user.email,
    emailVerified: user.emailVerified,
    sessionVersion: user.sessionVersion,
  };
};

/** Stores a verification-token hash and its expiry, never the raw token. */
export const setEmailVerificationToken = async (
  userId: string,
  tokenHash: string,
  expiresAt: Date,
): Promise<void> => {
  await UserModel.updateOne(
    { _id: userId, emailVerified: false },
    {
      $set: {
        emailVerificationTokenHash: tokenHash,
        emailVerificationTokenExpiresAt: expiresAt,
      },
    },
  ).exec();
};

/** Verifies an address and consumes its one-time token atomically. */
export const verifyEmailToken = async (tokenHash: string, now: Date): Promise<PublicUser | null> => {
  const user = await UserModel.findOneAndUpdate(
    {
      emailVerificationTokenHash: tokenHash,
      emailVerificationTokenExpiresAt: { $gt: now },
      emailVerified: false,
    },
    {
      $set: { emailVerified: true },
      $unset: {
        emailVerificationTokenHash: 1,
        emailVerificationTokenExpiresAt: 1,
      },
    },
    { new: true, runValidators: true },
  ).exec();

  return user ? toPublicUser(user) : null;
};

/** Stores a password-reset token hash and its expiry. */
export const setPasswordResetToken = async (
  userId: string,
  tokenHash: string,
  expiresAt: Date,
): Promise<void> => {
  await UserModel.updateOne(
    { _id: userId },
    {
      $set: {
        passwordResetTokenHash: tokenHash,
        passwordResetTokenExpiresAt: expiresAt,
      },
    },
  ).exec();
};

/** Consumes a reset token, changes the password, verifies email, and ends sessions atomically. */
export const resetPasswordWithToken = async (
  tokenHash: string,
  password: string,
  now: Date,
): Promise<PublicUser | null> => {
  const passwordHash = await hashPassword(password);
  const user = await UserModel.findOneAndUpdate(
    {
      passwordResetTokenHash: tokenHash,
      passwordResetTokenExpiresAt: { $gt: now },
    },
    {
      $set: {
        password: passwordHash,
        emailVerified: true,
      },
      $inc: { sessionVersion: 1 },
      $unset: {
        passwordResetTokenHash: 1,
        passwordResetTokenExpiresAt: 1,
        emailVerificationTokenHash: 1,
        emailVerificationTokenExpiresAt: 1,
        refreshTokenHash: 1,
        refreshTokenJti: 1,
        refreshTokenIssuedAt: 1,
        refreshTokenExpiresAt: 1,
        previousRefreshTokenHash: 1,
        previousRefreshTokenExpiresAt: 1,
      },
    },
    { new: true, runValidators: true },
  ).exec();

  return user ? toPublicUser(user) : null;
};

/** Replaces a current refresh hash only if it still matches and is unexpired. */
export const rotateRefreshToken = async (
  userId: string,
  currentHash: string,
  nextHash: string,
  nextJti: string,
  nextIssuedAt: number,
  expiresAt: Date,
  previousTokenExpiresAt: Date,
  sessionVersion: number,
  now: Date,
): Promise<boolean> => {
  const result = await UserModel.updateOne(
    {
      _id: userId,
      refreshTokenHash: currentHash,
      refreshTokenExpiresAt: { $gt: now },
      sessionVersion,
    },
    {
      $set: {
        refreshTokenHash: nextHash,
        refreshTokenJti: nextJti,
        refreshTokenIssuedAt: nextIssuedAt,
        refreshTokenExpiresAt: expiresAt,
        previousRefreshTokenHash: currentHash,
        previousRefreshTokenExpiresAt: previousTokenExpiresAt,
      },
    },
  ).exec();

  return result.modifiedCount === 1;
};

/** Stores the first refresh-token hash for a new login session. */
export const saveRefreshToken = async (
  userId: string,
  tokenHash: string,
  tokenJti: string,
  tokenIssuedAt: number,
  expiresAt: Date,
): Promise<void> => {
  await UserModel.updateOne(
    { _id: userId },
    {
      $set: {
        refreshTokenHash: tokenHash,
        refreshTokenJti: tokenJti,
        refreshTokenIssuedAt: tokenIssuedAt,
        refreshTokenExpiresAt: expiresAt,
      },
      $unset: {
        previousRefreshTokenHash: 1,
        previousRefreshTokenExpiresAt: 1,
      },
    },
  ).exec();
};

/** Ends the user's refresh session, including after detected token reuse. */
export const clearRefreshSession = async (userId: string): Promise<void> => {
  await UserModel.updateOne(
    { _id: userId },
    {
      $unset: {
        refreshTokenHash: 1,
        refreshTokenJti: 1,
        refreshTokenIssuedAt: 1,
        refreshTokenExpiresAt: 1,
        previousRefreshTokenHash: 1,
        previousRefreshTokenExpiresAt: 1,
      },
      $inc: { sessionVersion: 1 },
    },
  ).exec();
};

export async function googleAccount(identity: {
  email: string;
  name: string;
  googleId: string;
  authoritative: boolean;
}) {
  const { email, name, googleId } = identity;
  const linked = await UserModel.findOne({ googleId, email, emailVerified: true });
  if (linked) return { user: toPublicUser(linked), sessionVersion: linked.sessionVersion };
  const existing = await UserModel.findOne({ email }).select('+googleId');
  if (
    existing &&
    (!identity.authoritative ||
      !existing.emailVerified ||
      (existing.googleId && existing.googleId !== googleId))
  )
    throw new AppError(403, 'Sign in with your existing email and password.');
  const user = existing
    ? await UserModel.findOneAndUpdate(
        {
          _id: existing._id,
          email,
          emailVerified: true,
          $or: [{ googleId: { $exists: false } }, { googleId }],
        },
        { $set: { googleId } },
        { returnDocument: 'after' },
      )
    : await UserModel.create({ email, name, googleId, emailVerified: true });
  if (!user) throw new AppError(409, 'Account changed. Please retry.');
  return { user: toPublicUser(user), sessionVersion: user.sessionVersion };
}
