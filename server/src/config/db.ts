import mongoose from 'mongoose';
import { ensureCommentImportIndexes } from './commentImportIndexes.js';
import { env } from './env.js';

export const connectDatabase = async (): Promise<void> => {
  await mongoose.connect(env.MONGODB_URI);
  await ensureCommentImportIndexes();
  console.log('Connected to MongoDB.');
};
