import assert from 'node:assert/strict';
import { test } from 'node:test';
import { acquireCommentImportLock } from '../dist/dao/comment.dao.js';
import { CommentImportModel } from '../dist/models/CommentImport.js';

const stateKey = (userId, videoId) => `${userId}:${videoId}`;
const userId = '65a000000000000000000001';

const installCommentImportStore = (initialStates = []) => {
  const states = new Map(
    initialStates.map((state) => [stateKey(state.userId, state.videoId), { ...state }]),
  );
  const recoverySnapshots = [];
  const originals = {
    create: CommentImportModel.create,
    findOne: CommentImportModel.findOne,
    findOneAndUpdate: CommentImportModel.findOneAndUpdate,
    updateOne: CommentImportModel.updateOne,
  };
  const applyUpdate = (state, update) => {
    Object.assign(state, update.$set);
    for (const field of Object.keys(update.$unset ?? {})) delete state[field];
  };

  CommentImportModel.updateOne = (filter, update) => ({
    exec: async () => {
      const state = states.get(stateKey(filter.userId, filter.videoId));
      const active = Array.isArray(filter.status?.$in)
        ? filter.status.$in.includes(state?.status)
        : state?.status === filter.status;
      const successful = filter.progress?.$gte
        ? state?.progress >= filter.progress.$gte && Boolean(state?.fetchedAt)
        : false;
      const stale = filter.$or.some((condition) =>
        condition.lockUntil?.$exists === false
          ? state?.lockUntil === undefined
          : state?.lockUntil && state.lockUntil <= condition.lockUntil.$lte,
      );
      if (state && (active || successful) && stale) {
        applyUpdate(state, update);
        recoverySnapshots.push({ ...state });
      }
      return { modifiedCount: state && (active || successful) && stale ? 1 : 0 };
    },
  });

  CommentImportModel.findOneAndUpdate = (filter, update) => ({
    select() {
      return this;
    },
    exec: async () => {
      const state = states.get(stateKey(filter.userId, filter.videoId));
      const eligible = state && filter.$and.every((condition) =>
        condition.$or.some((clause) =>
          clause.lockUntil?.$exists === false
            ? state.lockUntil === undefined
            : clause.lockUntil
              ? !state.lockUntil || state.lockUntil <= clause.lockUntil.$lte
              : clause.cooldownUntil?.$exists === false
                ? state.cooldownUntil === undefined
                : !state.cooldownUntil || state.cooldownUntil <= clause.cooldownUntil.$lte,
        ),
      );
      if (!eligible) return null;
      applyUpdate(state, update);
      return state;
    },
  });

  CommentImportModel.create = async (record) => {
    const key = stateKey(record.userId, record.videoId);
    if (states.has(key)) {
      const error = new Error('Duplicate comment import state.');
      error.code = 11000;
      throw error;
    }
    states.set(key, { ...record });
  };

  return {
    states,
    recoverySnapshots,
    restore() {
      CommentImportModel.create = originals.create;
      CommentImportModel.findOne = originals.findOne;
      CommentImportModel.findOneAndUpdate = originals.findOneAndUpdate;
      CommentImportModel.updateOne = originals.updateOne;
    },
  };
};

test('comment import lock for one video does not block another video', async () => {
  const now = new Date('2025-01-02T00:00:00Z');
  const store = installCommentImportStore([{
    userId,
    videoId: 'video-a',
    status: 'importing',
    lockId: 'video-a-lock',
    lockUntil: new Date('2025-01-02T00:03:00Z'),
  }]);

  try {
    const result = await acquireCommentImportLock(
      userId,
      'video-b',
      'video-b-lock',
      new Date('2025-01-02T00:03:00Z'),
      now,
    );

    assert.deepEqual(result, { status: 'acquired' });
    assert.equal(store.states.get(`${userId}:video-a`).lockId, 'video-a-lock');
    assert.equal(store.states.get(`${userId}:video-b`).lockId, 'video-b-lock');
  } finally {
    store.restore();
  }
});

test('acquiring a video recovers an expired lock already stored in the database', async () => {
  const now = new Date('2025-01-02T00:00:00Z');
  const store = installCommentImportStore([{
    userId,
    videoId: 'video-a',
    status: 'queued',
    lockId: 'expired-lock',
    lockUntil: new Date('2025-01-01T23:59:00Z'),
    cooldownUntil: new Date('2025-01-01T23:59:30Z'),
    jobId: 'orphaned-job',
  }]);

  try {
    const result = await acquireCommentImportLock(
      userId,
      'video-a',
      'replacement-lock',
      new Date('2025-01-02T00:03:00Z'),
      now,
    );

    assert.deepEqual(result, { status: 'acquired' });
    assert.deepEqual(store.recoverySnapshots[0], {
      userId,
      videoId: 'video-a',
      status: 'error',
      failureCode: 'interrupted',
      failureMessage: 'The previous comments import did not finish. Try again.',
      retryable: true,
      jobId: 'orphaned-job',
    });
    assert.equal(store.states.get(`${userId}:video-a`).lockId, 'replacement-lock');
    assert.equal(store.states.get(`${userId}:video-a`).failureCode, undefined);
  } finally {
    store.restore();
  }
});

test('legacy completed imports with a stale running marker recover as completed', async () => {
  const now = new Date('2025-01-02T00:00:00Z');
  const store = installCommentImportStore([{
    userId,
    videoId: 'video-a',
    status: 'running',
    lockId: 'old-lock',
    progress: 100,
    fetchedAt: new Date('2025-01-01T23:59:00Z'),
    lastAttemptAt: new Date('2025-01-01T23:59:00Z'),
    totalComments: 12,
    lockUntil: undefined,
  }]);

  try {
    const result = await acquireCommentImportLock(
      userId,
      'video-a',
      'replacement-lock',
      new Date('2025-01-02T00:03:00Z'),
      now,
    );

    assert.deepEqual(result, { status: 'acquired' });
    assert.equal(store.recoverySnapshots[0].status, 'completed');
    assert.equal(store.recoverySnapshots[0].totalComments, 12);
    assert.equal(store.states.get(`${userId}:video-a`).lockId, 'replacement-lock');
  } finally {
    store.restore();
  }
});

test('duplicate-key errors without a user/video import record are rethrown', async () => {
  const store = installCommentImportStore();
  const duplicateError = Object.assign(new Error('Duplicate job ID.'), { code: 11000 });
  CommentImportModel.create = async () => { throw duplicateError; };
  CommentImportModel.findOneAndUpdate = () => ({
    select() {
      return this;
    },
    exec: async () => null,
  });
  CommentImportModel.findOne = () => ({
    select() {
      return this;
    },
    exec: async () => null,
  });

  try {
    await assert.rejects(
      acquireCommentImportLock(
        userId,
        'video-a',
        'new-lock',
        new Date('2025-01-02T00:03:00Z'),
        new Date('2025-01-02T00:00:00Z'),
      ),
      (error) => error === duplicateError,
    );
  } finally {
    store.restore();
  }
});
