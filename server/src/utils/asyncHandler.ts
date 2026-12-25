import type { RequestHandler } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import type { ParsedQs } from 'qs';

export const asyncHandler = <
  Params extends ParamsDictionary = ParamsDictionary,
  ResponseBody = unknown,
  RequestBody = unknown,
  RequestQuery extends ParsedQs = ParsedQs,
>(
  handler: RequestHandler<Params, ResponseBody, RequestBody, RequestQuery>,
): RequestHandler<Params, ResponseBody, RequestBody, RequestQuery> => {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
};
