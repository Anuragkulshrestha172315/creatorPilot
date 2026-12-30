import { Queue } from 'bullmq';
import { AppError } from '../utils/AppError.js';
export const cancelJobs = (url: string) => async (userId: string) => {
  for (const name of ['creatorpilot-background', 'creatorpilot-writing']) {
    const queue = new Queue(name, { connection: { url, maxRetriesPerRequest: 1 } });
    queue.on('error', () => {});
    try {
      const jobs = await queue.getJobs([
        'active',
        'waiting',
        'delayed',
        'completed',
        'failed',
        'prioritized',
      ]);
      for (const job of jobs) {
        if (job?.data.userId !== userId) continue;
        if (await job.isActive())
          throw new AppError(409, 'A job is still finishing. Retry deletion shortly.');
        await job.remove();
      }
    } finally {
      await queue.close();
    }
  }
};
