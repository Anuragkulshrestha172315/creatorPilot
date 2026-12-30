import type { Request } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { apiResponse } from '../utils/apiResponse.js';
import { channelPattern, videoPattern, type Explorer } from '../services/explore.service.js';
import type { observe } from '../dao/explore.dao.js';
import { field } from './studio.controller.js';
import { lengths } from '../services/writing.service.js';

function valid(value: unknown, pattern: RegExp) {
  if (typeof value !== 'string' || !pattern.test(value))
    throw new AppError(400, 'Invalid YouTube reference.');
  return value;
}
const page = (req: Request) => valid(req.query.page ?? '', /^[\w=.+/-]{0,512}$/);
const route = (fn: (req: Request) => Promise<unknown>, status = 200) =>
  asyncHandler(async (req, res) => {
    res.status(status).json(apiResponse({ message: 'Success.', data: await fn(req) }));
  });
export function createExploreController({
  service,
  snapshot,
  enqueue,
}: {
  service: Explorer;
  snapshot: typeof observe;
  enqueue: (userId: string, feature: string, input: unknown) => Promise<unknown>;
}) {
  return {
    feed: route((req) => service.feed(valid(req.query.q ?? '', /^[^\x00-\x1F]{0,180}$/u).trim())),
    find: route((req) => service.find(valid(req.query.q ?? '', /^[^\x00-\x1F]{0,180}$/u).trim())),
    channel: route(async (req) => {
      const channel = await service.channel(valid(req.params.id, channelPattern));
      return { channel, history: await snapshot(channel) };
    }),
    uploads: route((req) =>
      service.uploads(valid(req.params.id, channelPattern), page(req), req.query.sort === 'top'),
    ),
    video: route((req) => service.video(valid(req.params.id, videoPattern))),
    comments: route((req) => service.comments(valid(req.params.id, videoPattern), page(req))),
    review: route(async (req) => {
      const video = await service.video(valid(req.params.id, videoPattern));
      const { comments } = await service.comments(video.id, page(req));
      if (!comments.length) throw new AppError(409, 'No audience comments to analyze.');
      const sources = comments.map((c) => ({ id: c.id, text: c.text.slice(0, 400) }));
      return enqueue(req.authUser!.id, 'review', {
        title: video.snippet.title,
        description: video.snippet.description.slice(0, 1600),
        sources,
      });
    }, 202),
    draft: route(async (req) => {
      const { topic, length, videoId, ids, regenerate } = req.body ?? {};
      if (typeof length !== 'string' || !Object.hasOwn(lengths, length))
        throw new AppError(400, 'Select script length.');
      const base = { length, regenerate: regenerate === true };
      if (!videoId)
        return enqueue(req.authUser!.id, 'original', { ...base, title: field(topic, 350), evidence: [] });
      const video = await service.video(valid(videoId, videoPattern));
      if (
        !Array.isArray(ids) ||
        !ids.length ||
        ids.length > 8 ||
        new Set(ids).size !== ids.length ||
        ids.some((x) => typeof x !== 'string' || x.length > 150)
      )
        throw new AppError(400, 'Select one to eight audience comments.');
      const { comments } = await service.comments(video.id, valid(req.body.page ?? '', /^[\w=.+/-]{0,512}$/));
      const evidence = comments
        .filter((c) => ids.includes(c.id))
        .map((c) => ({ type: 'comment', id: c.id, videoId: c.videoId, text: c.text.slice(0, 700) }));
      if (evidence.length !== ids.length)
        throw new AppError(409, 'Comments changed. Reload and select again.');
      return enqueue(req.authUser!.id, 'followup', { ...base, title: video.snippet.title, evidence });
    }, 202),
  };
}
