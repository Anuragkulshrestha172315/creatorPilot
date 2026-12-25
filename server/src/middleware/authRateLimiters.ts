import { rateLimit } from 'express-rate-limit';
import { AppError } from '../utils/AppError.js';

const createLimiter = (limit: number) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new AppError(429, 'Too many requests. Please try again later.'));
    },
  });

export const loginLimiter = createLimiter(10);
export const registrationLimiter = createLimiter(5);
export const verifyEmailLimiter = createLimiter(25);
export const resendVerificationLimiter = createLimiter(5);
export const forgotPasswordLimiter = createLimiter(5);
export const resetPasswordLimiter = createLimiter(5);
export const refreshLimiter = createLimiter(100);
export const logoutLimiter = createLimiter(100);
