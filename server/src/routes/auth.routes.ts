import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';
import type { RequestHandler } from 'express';
import { googleConfig, googleLogin } from '../controller/auth.controller.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { Router } from 'express';
import {
  forgotPassword,
  login,
  logout,
  me,
  refresh,
  register,
  resendVerification,
  resetPassword,
  verifyEmail,
} from '../controller/auth.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import {
  emailValidators,
  loginValidators,
  registerValidators,
  resetPasswordValidators,
  tokenValidators,
} from '../middleware/authValidators.js';
import {
  forgotPasswordLimiter,
  loginLimiter,
  logoutLimiter,
  refreshLimiter,
  registrationLimiter,
  resendVerificationLimiter,
  resetPasswordLimiter,
  verifyEmailLimiter,
} from '../middleware/authRateLimiters.js';

export const authRouter = Router();

const requireAccountStore: RequestHandler = (_req, _res, next) => {
  if (mongoose.connection.readyState !== 1) {
    next(new AppError(503, 'Sign-in is temporarily unavailable. Please try again in a moment.'));
    return;
  }
  next();
};

authRouter.post('/register', registrationLimiter, registerValidators, validateRequest, register);
authRouter.post('/verify-email', verifyEmailLimiter, tokenValidators, validateRequest, verifyEmail);
authRouter.post(
  '/resend-verification',
  resendVerificationLimiter,
  emailValidators,
  validateRequest,
  resendVerification,
);
authRouter.post('/login', requireAccountStore, loginLimiter, loginValidators, validateRequest, login);
authRouter.post('/refresh', refreshLimiter, refresh);
authRouter.post('/logout', logoutLimiter, authenticate, logout);
authRouter.get('/me', authenticate, me);
authRouter.post('/forgot-password', forgotPasswordLimiter, emailValidators, validateRequest, forgotPassword);
authRouter.post(
  '/reset-password',
  resetPasswordLimiter,
  resetPasswordValidators,
  validateRequest,
  resetPassword,
);
authRouter.get('/google', googleConfig);
authRouter.post('/google', requireAccountStore, loginLimiter, googleLogin);
