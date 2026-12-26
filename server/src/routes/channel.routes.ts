import { Router } from 'express';
import * as channelDao from '../dao/channel.dao.js';
import { createChannelController } from '../controller/channel.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import {
  channelMutationLimiter,
  channelRefreshLimiter,
  channelRequestLimiter,
  requireYouTubeApiKey,
} from '../middleware/channelAccess.js';
import {
  channelLinkValidators,
  videoIdValidators,
  videoListValidators,
} from '../middleware/channelValidators.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { env } from '../config/env.js';
import { createYouTubeService } from '../services/youtube.service.js';

const controller = createChannelController({
  dao: channelDao,
  youtube: createYouTubeService({ apiKey: env.YOUTUBE_API_KEY }),
});

export const channelRouter = Router();

channelRouter.use(
  authenticate,
  requireYouTubeApiKey(env.YOUTUBE_API_KEY),
  channelRequestLimiter,
);

channelRouter.post(
  '/',
  channelMutationLimiter,
  channelLinkValidators,
  validateRequest,
  controller.connect,
);
channelRouter.get('/', controller.getChannel);
channelRouter.post('/refresh', channelRefreshLimiter, controller.refresh);
channelRouter.delete('/', channelMutationLimiter, controller.disconnect);
channelRouter.get('/videos', videoListValidators, validateRequest, controller.listVideos);
channelRouter.get(
  '/videos/:videoId',
  videoIdValidators,
  validateRequest,
  controller.getVideo,
);
