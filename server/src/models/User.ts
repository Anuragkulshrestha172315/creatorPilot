import { Schema, model } from 'mongoose';
import type { UserRecord } from '../types/auth.types.js';
import { hashPassword } from '../utils/password.js';

const userSchema = new Schema<UserRecord>(
  {
    bio: { type: String, maxlength: 400 },
    niche: { type: String, maxlength: 80 },
    saved: { type: [String], default: undefined },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, select: false },
    googleId: { type: String, unique: true, sparse: true, select: false },
    emailVerified: { type: Boolean, default: false, required: true },
    sessionVersion: { type: Number, default: 0, required: true, min: 0 },
    refreshTokenHash: { type: String, select: false },
    refreshTokenJti: { type: String, select: false },
    refreshTokenIssuedAt: { type: Number, select: false },
    refreshTokenExpiresAt: { type: Date, select: false },
    previousRefreshTokenHash: { type: String, select: false },
    previousRefreshTokenExpiresAt: { type: Date, select: false },
    emailVerificationTokenHash: { type: String, select: false },
    emailVerificationTokenExpiresAt: { type: Date, select: false },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetTokenExpiresAt: { type: Date, select: false },
  },
  { timestamps: true },
);

userSchema.pre('save', async function () {
  if (this.isModified('password') && this.password) {
    this.password = await hashPassword(this.password);
  }
});

export const UserModel = model<UserRecord>('User', userSchema);
