import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { Queue } from 'bullmq';
import { createBackgroundJobs } from '../dist/services/backgroundJobs.service.js';

test('real BullMQ queue and worker connect through the Redis URL and process a job', async () => {
  const redisUrl = process.env.REDIS_TEST_URL ?? 'redis://127.0.0.1:6379';
  const queueName = `background-jobs-test-${randomUUID()}`;
  const jobId = `redis-client-test-${randomUUID()}`;
  let completeJob;
  const processed = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Worker did not process the queued job.')), 10_000);
    timeout.unref();
    completeJob = () => {
      clearTimeout(timeout);
      resolve('processed');
    };
  });
  const channelId = 'UC1234567890123456789012';
  let finalStatus;
  const jobs = createBackgroundJobs({
    redisUrl,
    queueName,
    dao: {
      setCommentImportProgress: async (_userId, _videoId, _jobId, progress, status) => {
        finalStatus = { progress, status };
      },
      failCommentImportJob: async () => {},
      findChannelForUser: async () => ({ channel: { id: channelId } }),
      findVideoForUser: async () => ({ snippet: { channelId } }),
      saveImportedComments: async () => {
        finalStatus = { progress: 100, status: 'completed' };
        completeJob();
      },
    },
    youtube: { fetchVideoComments: async () => [] },
  });
  const cleanupQueue = new Queue(queueName, { connection: { url: redisUrl } });

  try {
    await jobs.enqueueCommentImport({
      kind: 'comment-import',
      userId: randomUUID(),
      videoId: 'video_0000001',
      lockId: randomUUID(),
    }, jobId);
    assert.equal(await processed, 'processed');
    assert.deepEqual(finalStatus, { progress: 100, status: 'completed' });
  } finally {
    try {
      await jobs.close();
      const job = await cleanupQueue.getJob(jobId);
      await job?.remove();
    } finally {
      await cleanupQueue.close();
    }
  }
});

test('real Redis enqueue logs BullMQ custom job ID errors once without losing the cause', async () => {
  const queueName = `background-job-errors-test-${randomUUID()}`;
  const errors = [];
  const originalConsoleError = console.error;
  const jobs = createBackgroundJobs({
    redisUrl: process.env.REDIS_TEST_URL ?? 'redis://127.0.0.1:6379',
    queueName,
    dao: {
      setCommentImportProgress: async () => {},
      failCommentImportJob: async () => {},
      findChannelForUser: async () => null,
      findVideoForUser: async () => null,
      saveImportedComments: async () => {},
    },
    youtube: { fetchVideoComments: async () => [] },
  });
  console.error = (...args) => errors.push(args);

  try {
    await assert.rejects(
      jobs.enqueueCommentImport({
        kind: 'comment-import',
        userId: randomUUID(),
        videoId: 'video_0000001',
        lockId: randomUUID(),
      }, 'invalid:custom-id'),
      (error) => error.statusCode === 503,
    );

    assert.equal(errors.length, 1);
    assert.match(errors[0][1].message, /Custom Id cannot contain :/);
  } finally {
    try {
      await jobs.close();
    } finally {
      console.error = originalConsoleError;
    }
  }
});
