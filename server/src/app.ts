import {billing} from './routes/billing.routes.js';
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

app.use(helmet());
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
app.use(morgan(':method :status :response-time ms'));
app.post('/api/v1/billing/webhook',express.raw({type:'application/json',limit:'128kb'}),billing.webhook);
const transcriptPath = /^\/api\/v1\/channel\/videos\/[^/]+\/transcript\/?$/u;
app.use(
  express.json({
    limit: '16kb',
    type: (req) => !transcriptPath.test(req.url?.split('?')[0] ?? ''),
  }),
);
app.use(cookieParser());
app.use('/api/v1', indexRouter);
app.use(notFoundMiddleware);
app.use(errorMiddleware);
