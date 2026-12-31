import { resolve } from 'node:path';
import { billing } from './routes/billing.routes.js';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { indexRouter } from './routes/index.routes.js';
import { AppError } from './utils/AppError.js';
import { errorMiddleware } from './middleware/error.middleware.js';
import { notFoundMiddleware } from './middleware/notFound.middleware.js';

export const app = express();

const proxyHops = Number(process.env.TRUSTED_PROXY_HOPS ?? 0);
if (!Number.isInteger(proxyHops) || proxyHops < 0 || proxyHops > 5) throw new Error('Invalid proxy count.');
if (proxyHops) app.set('trust proxy', proxyHops);
const serveStudio = process.env.SERVE_STUDIO === 'true';
app.use(
  helmet(
    serveStudio
      ? {
          crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
          referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
          contentSecurityPolicy: {
            directives: {
              imgSrc: ["'self'", 'data:', 'https:'],
              scriptSrc: ["'self'", 'https://accounts.google.com/gsi/client'],
              frameSrc: ['https://accounts.google.com', 'https://www.youtube-nocookie.com'],
              connectSrc: [
                "'self'",
                'https://accounts.google.com',
                'https://www.googleapis.com',
                'https://youtubeanalytics.googleapis.com',
              ],
              frameAncestors: ["'none'"],
            },
          },
        }
      : {},
  ),
);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || origin === env.CLIENT_URL) {
        callback(null, true);
        return;
      }

      callback(new AppError(403, 'Origin is not allowed.'));
    },
    credentials: true,
  }),
);
app.use(
  morgan((tokens, req, res) =>
    JSON.stringify({
      event: 'request',
      method: tokens.method(req, res),
      status: tokens.status(req, res),
      durationMs: tokens['response-time'](req, res),
    }),
  ),
);
app.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.post(
  '/api/v1/billing/webhook',
  express.raw({ type: 'application/json', limit: '128kb' }),
  billing.webhook,
);
const transcriptPath = /^\/api\/v1\/channel\/videos\/[^/]+\/transcript\/?$/u;
app.use(/^\/api\/v1\/(?:explore\/scripts|scripts\/[^/]+|style-profile\/generate)\/?$/u, express.json({ limit: '128kb' }));
app.use(
  express.json({
    limit: '16kb',
    type: (req) => !transcriptPath.test(req.url?.split('?')[0] ?? ''),
  }),
);
app.use(cookieParser());
app.use('/api/v1', indexRouter);
if (serveStudio) {
  const root = resolve('public');
  app.use(express.static(root, { index: false, redirect: false }));
  app.get(/^\/(?!api(?:\/|$)|assets(?:\/|$))[^.]*$/, (_req, res) => {
    res.sendFile('index.html', { root });
  });
}
app.use(notFoundMiddleware);
app.use(errorMiddleware);
