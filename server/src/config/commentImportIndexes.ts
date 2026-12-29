import { CommentImportModel } from '../models/CommentImport.js';

const isMissingIndex = (error: unknown): boolean => {
  if (typeof error !== 'object' || error === null) return false;
  if ('code' in error && (error.code === 26 || error.code === 27)) return true;
  return 'codeName' in error &&
    (error.codeName === 'IndexNotFound' || error.codeName === 'NamespaceNotFound');
};

export const ensureCommentImportIndexes = async (): Promise<void> => {
  try {
    await CommentImportModel.collection.dropIndex('userId_1_jobId_1');
  } catch (error: unknown) {
    if (!isMissingIndex(error)) throw error;
  }

  await CommentImportModel.createIndexes();
};
