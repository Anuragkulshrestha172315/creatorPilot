import type { RequestHandler } from 'express';
import { validationResult } from 'express-validator';
import { AppError } from '../utils/AppError.js';

/** Converts express-validator failures to the shared API error shape. */
export const validateRequest: RequestHandler = (req, _res, next) => {
  const result = validationResult(req);

  if (!result.isEmpty()) {
    const errors = result.array({ onlyFirstError: true }).map((error) => ({
      field: 'path' in error ? error.path : 'body',
      message: typeof error.msg === 'string' ? error.msg : 'Invalid value.',
    }));

    next(new AppError(400, 'Validation failed.', errors));
    return;
  }

  next();
};
