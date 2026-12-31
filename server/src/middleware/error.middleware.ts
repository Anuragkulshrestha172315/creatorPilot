import type { ErrorRequestHandler } from 'express';
import { AppError } from '../utils/AppError.js';

export const errorMiddleware: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  if (
    error instanceof Error &&
    [
      'MongoServerSelectionError',
      'MongooseServerSelectionError',
      'MongoNetworkError',
      'MongoNetworkTimeoutError',
    ].includes(error.name)
  ) {
    res.status(503).json({
      success: false,
      message: 'The database is temporarily unavailable. Please try again in a moment.',
      errors: [],
    });
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
      errors: error.errors,
    });
    return;
  }

  if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
    res.status(409).json({
      success: false,
      message: 'A matching record already exists.',
      errors: [],
    });
    return;
  }

  if (typeof error === 'object' && error !== null && 'type' in error && error.type === 'entity.too.large') {
    res.status(413).json({
      success: false,
      message: 'Request body is too large.',
      errors: [],
    });
    return;
  }

  if (error instanceof SyntaxError && 'body' in error) {
    res.status(400).json({
      success: false,
      message: 'Request body must be valid JSON.',
      errors: [],
    });
    return;
  }

  console.error(
    JSON.stringify({
      event: 'unhandled_request_error',
      type: error instanceof Error ? error.name : 'unknown',
    }),
  );
  res.status(500).json({
    success: false,
    message: 'Internal server error.',
    errors: [],
  });
};
