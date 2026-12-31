import { exploreRouter } from './explore.routes.js';
import { ready } from '../controller/readiness.controller.js';
import { Router } from 'express';
import { getHealth } from '../controller/health.controller.js';
import { authRouter } from './auth.routes.js';
import { channelRouter } from './channel.routes.js';
import { studioRouter } from './studio.routes.js';
import { createAccountController } from '../controller/account.controller.js';
import * as accountDao from '../dao/account.dao.js';
import { authenticate } from '../middleware/authenticate.js';
import { newPasswordValidator } from '../middleware/authValidators.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { createUserRateLimiter } from '../middleware/channelAccess.js';
import { youtubeOAuthController } from './channel.routes.js';
import { cancelJobs } from '../services/cancel.service.js';
import { env } from '../config/env.js';
import { billingRouter } from './billing.routes.js';

export const indexRouter = Router();

indexRouter.get('/health', getHealth);
indexRouter.use('/auth', authRouter);
indexRouter.use('/channel', channelRouter);
indexRouter.use(studioRouter);

const account = createAccountController({
  dao: accountDao,
  revoke: youtubeOAuthController.revokeForUser,
  cancel: cancelJobs(env.REDIS_URL),
});
indexRouter.use('/account', authenticate, createUserRateLimiter(40));
indexRouter.get('/account', account.profile);
indexRouter.patch('/account/preferences', account.preferences);
indexRouter.patch('/account/saved', account.bookmark);
indexRouter.get('/account/usage', account.usage);
indexRouter.get('/account/export', createUserRateLimiter(4), account.export);
indexRouter.patch('/account', account.rename);
indexRouter.patch(
  '/account/password',
  createUserRateLimiter(5),
  newPasswordValidator(),
  validateRequest,
  account.password,
);
indexRouter.delete('/account', createUserRateLimiter(5), account.erase);
indexRouter.use('/billing', billingRouter);
indexRouter.get('/ready', ready);
indexRouter.use('/explore', exploreRouter);
