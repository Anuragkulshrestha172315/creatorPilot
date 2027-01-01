import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { createExplorer } from '../services/explore.service.js';
import { createExploreController } from '../controller/explore.controller.js';
import { observe } from '../dao/explore.dao.js';
import { authenticate } from '../middleware/authenticate.js';
import { createUserRateLimiter } from '../middleware/channelAccess.js';
import { enqueue } from './studio.routes.js';
import { AppError } from '../utils/AppError.js';
const c = createExploreController({
  service: createExplorer(env.YOUTUBE_API_KEY),
  snapshot: observe,
  enqueue,
});
const limit = (n: number) =>
  rateLimit({
    windowMs: 900000,
    limit: n,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new AppError(429, 'Please wait before exploring more channels.')),
  });
const search = limit(20);
export const exploreRouter = Router();
exploreRouter.use(limit(150));
exploreRouter.get('/channels', (req, res, next) => (req.query.q ? search(req, res, next) : next()), c.find);
exploreRouter.get('/channel-options', authenticate, c.channelOptions);
exploreRouter.get('/channels/:id', c.channel);
exploreRouter.get(
  '/channels/:id/videos',
  (req, res, next) => (req.query.sort === 'top' ? search(req, res, next) : next()),
  c.uploads,
);
exploreRouter.get('/videos', (req, res, next) => (req.query.q ? search(req, res, next) : next()), c.feed);
exploreRouter.get('/videos/:id', c.video);
exploreRouter.get('/videos/:id/comments', c.comments);
exploreRouter.post('/videos/:id/review', authenticate, createUserRateLimiter(15), c.review);
exploreRouter.post('/scripts', authenticate, createUserRateLimiter(20), c.draft);
