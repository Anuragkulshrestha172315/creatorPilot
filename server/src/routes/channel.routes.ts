import { Router } from 'express';
import * as channelDao from '../dao/channel.dao.js';
import * as commentDao from '../dao/comment.dao.js';
import { createChannelController } from '../controller/channel.controller.js';
import { createCommentsController } from '../controller/comments.controller.js';
import { createTranscriptsController } from '../controller/transcripts.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import {
  channelMutationLimiter,
  channelRefreshLimiter,
  channelRequestLimiter,
  commentImportLimiter,
  requireYouTubeApiKey,
  transcriptLimiter,
} from '../middleware/channelAccess.js';
import {
  channelLinkValidators,
  commentListValidators,
  transcriptValidators,
  videoIdValidators,
  videoListValidators,
} from '../middleware/channelValidators.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { env } from '../config/env.js';
import { createYouTubeService } from '../services/youtube.service.js';
import express from 'express';

const controller = createChannelController({
  dao: channelDao,
  youtube: createYouTubeService({ apiKey: env.YOUTUBE_API_KEY }),
});
const commentsController = createCommentsController({
  dao: { ...channelDao, ...commentDao },
  youtube: createYouTubeService({ apiKey: env.YOUTUBE_API_KEY }),
});
const transcriptsController = createTranscriptsController({ dao: channelDao });

export const channelRouter = Router();

channelRouter.use(authenticate, channelRequestLimiter);

const transcriptPath = '/videos/:videoId/transcript';
channelRouter.get(
  transcriptPath,
  transcriptLimiter,
  videoIdValidators,
  validateRequest,
  transcriptsController.getTranscript,
);
channelRouter.put(
  transcriptPath,
  transcriptLimiter,
  express.json({ limit: '1mb' }),
  videoIdValidators,
  transcriptValidators,
  validateRequest,
  transcriptsController.saveTranscript,
);
channelRouter.delete(
  transcriptPath,
  transcriptLimiter,
  videoIdValidators,
  validateRequest,
  transcriptsController.deleteTranscript,
);

channelRouter.use(requireYouTubeApiKey(env.YOUTUBE_API_KEY));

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
channelRouter.post(
  '/videos/:videoId/comments/import',
  videoIdValidators,
  validateRequest,
  commentImportLimiter,
  commentsController.importComments,
);
channelRouter.get(
  '/videos/:videoId/comments/status',
  videoIdValidators,
  validateRequest,
  commentsController.getStatus,
);
channelRouter.get(
  '/videos/:videoId/comments',
  videoIdValidators,
  commentListValidators,
  validateRequest,
  commentsController.listComments,
);
