import { measure } from './usage.service.js';
import { Queue, Worker, UnrecoverableError } from 'bullmq';
import { AppError } from '../utils/AppError.js';
import * as dao from '../dao/studio.dao.js';
import { createWriter } from './writing.service.js';

export function studioJobs(redisUrl: string, apiKey: string | null, model: string) {
  const name = 'creatorpilot-writing';
  const connection = { url: redisUrl };
  const queue = new Queue(name, {
    connection: { ...connection, maxRetriesPerRequest: 1, enableOfflineQueue: false },
  });
  const worker = new Worker(
    name,
    async (job) => {
      const { userId, id } = job.data;
      try {
        await dao.processTask(userId, id, model, (...args) =>
          measure(userId, job.name === 'tailor' ? 'chat' : job.name, model, (report) =>
            createWriter({ apiKey, model, report })(...args),
          ),
        );
      } catch (error) {
        const terminal = error instanceof AppError && error.statusCode < 500;
        if (terminal || job.attemptsMade >= 2) {
          await dao.failTask(
            userId,
            id,
            error instanceof AppError ? error.message : 'Writing failed. Please retry.',
          );
          throw new UnrecoverableError('Writing failed.');
        }
        throw new Error('Retry writing.');
      }
    },
    { connection, concurrency: 2 },
  );
  queue.on('error', () => console.warn('Writing queue unavailable.'));
  worker.on('error', () => console.warn('Writing queue unavailable.'));
  return async (userId: string, feature: string, input: unknown) => {
    if (!apiKey) throw new AppError(503, 'Configure Gemini to enable writing.');
    const record = await dao.newTask(userId, feature, input);
    const id = String(record._id);
    try {
      await queue.add(
        feature,
        { userId, id },
        {
          jobId: id,
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: true,
          removeOnFail: true,
        },
      );
    } catch {
      await dao.failTask(userId, id, 'Queue unavailable.');
      throw new AppError(503, 'Writing queue unavailable.');
    }
    return { jobId: id };
  };
}
