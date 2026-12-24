import express from 'express';
import { indexRouter } from './routes/index.routes.js';
import { errorMiddleware } from './middleware/error.middleware.js';
import { notFoundMiddleware } from './middleware/notFound.middleware.js';

export const app = express();

app.use(express.json());
app.use('/api/v1', indexRouter);
app.use(notFoundMiddleware);
app.use(errorMiddleware);
