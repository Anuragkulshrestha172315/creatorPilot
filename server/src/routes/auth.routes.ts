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
import { validateRequest } from '../middleware/validateRequest.js';

export const authRouter = Router();

authRouter.post(
  '/register',
  registrationLimiter,
  registerValidators,
  validateRequest,
  register,
);
authRouter.post('/verify-email', verifyEmailLimiter, tokenValidators, validateRequest, verifyEmail);
authRouter.post(
  '/resend-verification',
  resendVerificationLimiter,
  emailValidators,
  validateRequest,
  resendVerification,
);
authRouter.post('/login', loginLimiter, loginValidators, validateRequest, login);
authRouter.post('/refresh', refreshLimiter, refresh);
authRouter.post('/logout', logoutLimiter, authenticate, logout);
authRouter.get('/me', authenticate, me);
authRouter.post(
  '/forgot-password',
  forgotPasswordLimiter,
  emailValidators,
  validateRequest,
  forgotPassword,
);
authRouter.post(
  '/reset-password',
  resetPasswordLimiter,
  resetPasswordValidators,
  validateRequest,
  resetPassword,
);
import { googleConfig, googleLogin } from '../controller/auth.controller.js';
authRouter.get('/google',googleConfig);
authRouter.post('/google',loginLimiter,googleLogin);
