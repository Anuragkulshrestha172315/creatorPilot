import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ensureCommentImportIndexes } from '../dist/config/commentImportIndexes.js';
import { CommentImportModel } from '../dist/models/CommentImport.js';

test('comment import schema has the required partial unique job index', () => {
  const index = CommentImportModel.schema.indexes().find(
    ([keys]) => keys.userId === 1 && keys.jobId === 1,
  );

  assert.deepEqual(index, [
    { userId: 1, jobId: 1 },
    {
      name: 'userId_jobId_partial',
      unique: true,
      partialFilterExpression: { jobId: { $type: 'string' } },
    },
  ]);
  assert.equal(CommentImportModel.schema.options.autoIndex, false);
});

test('comment import index migration drops the old index and creates schema indexes', async () => {
  const originalDropIndex = CommentImportModel.collection.dropIndex;
  const originalCreateIndexes = CommentImportModel.createIndexes;
  const calls = [];
  CommentImportModel.collection.dropIndex = async (name) => {
    calls.push(['drop', name]);
    const code = calls.filter(([operation]) => operation === 'drop').length === 1 ? 27 : 26;
    throw Object.assign(new Error('Index or collection not found.'), { code });
  };
  CommentImportModel.createIndexes = async () => {
    calls.push(['create']);
  };

  try {
    await ensureCommentImportIndexes();
    await ensureCommentImportIndexes();
    assert.deepEqual(calls, [
      ['drop', 'userId_1_jobId_1'],
      ['create'],
      ['drop', 'userId_1_jobId_1'],
      ['create'],
    ]);
  } finally {
    CommentImportModel.collection.dropIndex = originalDropIndex;
    CommentImportModel.createIndexes = originalCreateIndexes;
  }
});

test('comment import index migration propagates errors other than not-found', async () => {
  const originalDropIndex = CommentImportModel.collection.dropIndex;
  const originalCreateIndexes = CommentImportModel.createIndexes;
  const failure = Object.assign(new Error('Not authorized.'), { code: 13 });
  let created = false;
  CommentImportModel.collection.dropIndex = async () => {
    throw failure;
  };
  CommentImportModel.createIndexes = async () => {
    created = true;
  };

  try {
    await assert.rejects(ensureCommentImportIndexes(), (error) => error === failure);
    assert.equal(created, false);
  } finally {
    CommentImportModel.collection.dropIndex = originalDropIndex;
    CommentImportModel.createIndexes = originalCreateIndexes;
  }
});
