import {measure} from '../services/usage.service.js';
import { Router } from 'express';
import express from 'express';
import * as channelDao from '../dao/channel.dao.js';
import * as commentDao from '../dao/comment.dao.js';
import * as insightDao from '../dao/insight.dao.js';
import { createChannelController } from '../controller/channel.controller.js';
import { createCommentsController } from '../controller/comments.controller.js';
import { createTranscriptsController } from '../controller/transcripts.controller.js';
import { createYouTubeOAuthController } from '../controller/youtubeOAuth.controller.js';
import { createInsightsController } from '../controller/insights.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import {
  captionImportLimiter,
  channelMutationLimiter,
  channelRefreshLimiter,
  channelRequestLimiter,
  commentImportLimiter,
  insightAnalysisLimiter,
  requireYouTubeApiKey,
  transcriptLimiter,
  youtubeOAuthCallbackLimiter,
  youtubeOAuthLimiter,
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
import { createYouTubeOAuthService } from '../services/youtubeOAuth.service.js';
import { createBackgroundJobs } from '../services/backgroundJobs.service.js';
import { createGeminiService } from '../services/gemini.service.js';

export const youtubeOAuthController = createYouTubeOAuthController({
  meter:(u,run)=>measure(u,'captions','youtube',run),
  dao: channelDao,
  google: createYouTubeOAuthService({
    clientId: env.GOOGLE_CLIENT_ID ?? '',
    clientSecret: env.GOOGLE_CLIENT_SECRET ?? '',
    redirectUri: env.GOOGLE_REDIRECT_URI ?? '',
  }),
  clientId: env.GOOGLE_CLIENT_ID,
  clientSecret: env.GOOGLE_CLIENT_SECRET,
  redirectUri: env.GOOGLE_REDIRECT_URI,
  encryptionKey: env.TOKEN_ENCRYPTION_KEY,
  stateSecret: env.ACCESS_TOKEN_SECRET,
  clientUrl: env.CLIENT_URL,
});
const controller = createChannelController({
  meter:(u,run)=>measure(u,'channel','youtube',run),
  dao: channelDao,
  youtube: createYouTubeService({ apiKey: env.YOUTUBE_API_KEY }),
  revokeYouTubeAuthorization: youtubeOAuthController.revokeForUser,
});
const backgroundJobs = createBackgroundJobs({
  usageModel: env.GEMINI_MODEL,
  redisUrl: env.REDIS_URL,
  dao: { ...channelDao, ...commentDao, ...insightDao },
  youtube: createYouTubeService({ apiKey: env.YOUTUBE_API_KEY }),
  gemini: createGeminiService({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL }),
  geminiConfigured: Boolean(env.GEMINI_API_KEY),
});
const commentsController = createCommentsController({
  dao: { ...channelDao, ...commentDao },
  youtube: createYouTubeService({ apiKey: env.YOUTUBE_API_KEY }),
  jobs: backgroundJobs,
});
const transcriptsController = createTranscriptsController({ dao: channelDao });
const insightsController = createInsightsController({
  model: env.GEMINI_MODEL,
  dao: { ...channelDao, ...commentDao, ...insightDao },
  jobs: backgroundJobs,
  geminiConfigured: Boolean(env.GEMINI_API_KEY),
});

export const channelRouter = Router();

channelRouter.get(
  '/youtube/oauth/callback',
  youtubeOAuthCallbackLimiter,
  youtubeOAuthController.callback,
);

channelRouter.use(authenticate, channelRequestLimiter);

channelRouter.get('/insights', insightsController.list);
channelRouter.get(
  '/videos/:videoId/insights',
  videoIdValidators,
  validateRequest,
  insightsController.getStatus,
);
channelRouter.post(
  '/videos/:videoId/insights/analyze',
  videoIdValidators,
  validateRequest,
  insightAnalysisLimiter,
  insightsController.analyze,
);

channelRouter.get('/youtube/oauth/start', youtubeOAuthLimiter, youtubeOAuthController.start);
channelRouter.get('/youtube/oauth/status', youtubeOAuthController.status);
channelRouter.delete('/youtube/oauth', youtubeOAuthLimiter, youtubeOAuthController.disconnect);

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
channelRouter.post(
  '/videos/:videoId/captions/import',
  videoIdValidators,
  validateRequest,
  captionImportLimiter,
  youtubeOAuthController.importCaptions,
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
  '/jobs/:jobId',
  commentsController.getJob,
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
