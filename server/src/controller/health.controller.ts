import mongoose from 'mongoose';
import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError.js';
import { apiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getHealth: RequestHandler = asyncHandler(async (_req, res) => {
  if (mongoose.connection.readyState !== 1) {
    throw new AppError(503, 'Database is not connected.');
  }

  res.status(200).json(
    apiResponse({
      message: 'Health check successful.',
      data: { db: 'connected' },
    }),
  );
});
