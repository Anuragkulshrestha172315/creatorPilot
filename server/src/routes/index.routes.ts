import { Router } from 'express';
import { getHealth } from '../controller/health.controller.js';
import { authRouter } from './auth.routes.js';
import { channelRouter } from './channel.routes.js';

export const indexRouter = Router();

indexRouter.get('/health', getHealth);
indexRouter.use('/auth', authRouter);
indexRouter.use('/channel', channelRouter);
import { studioRouter } from './studio.routes.js';
indexRouter.use(studioRouter);
