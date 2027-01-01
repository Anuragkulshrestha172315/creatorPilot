import type { Request } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { apiResponse } from '../utils/apiResponse.js';
import { channelPattern, videoPattern, type Explorer } from '../services/explore.service.js';
import type { observe } from '../dao/explore.dao.js';
import { creativeBrief } from '../services/production.service.js';
import { field, id } from './studio.controller.js';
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
// Preserve the array response for existing discovery clients.
const listing = <T>(load: (q: string, token: string) => Promise<{ items: T[]; next: string | null }>) =>
  asyncHandler(async (req, res) => {
    const result = await load(valid(req.query.q ?? '', /^[^\x00-\x1F]{0,180}$/u).trim(), page(req));
    res.json({ ...apiResponse({ message: 'Success.', data: result.items }), next: result.next });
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
    feed: listing(service.feed),
    find: listing(service.find),
    channelOptions: route((req) => {
      const ids = typeof req.query.ids === 'string' ? req.query.ids.split(',') : [];
      if (!ids.length || ids.length > 50) throw new AppError(400, 'Choose up to 50 channels.');
      return service.channelOptions(ids.map((id) => valid(id, channelPattern)));
    }),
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
        ...(req.body?.studio === true ? { videoId: video.id, channelId: video.snippet.channelId } : {}),
        title: video.snippet.title,
        description: video.snippet.description.slice(0, 1600),
        sources,
      });
    }, 202),
    draft: route(async (req) => {
      const { topic, length, videoId, ids, regenerate } = req.body ?? {};
      if (typeof length !== 'string' || !Object.hasOwn(lengths, length))
        throw new AppError(400, 'Select script length.');
      const base = { length, regenerate: regenerate === true, brief: creativeBrief(req.body.brief) };
      if (req.body.adaptation !== undefined) {
        const a = req.body.adaptation;
        if (
          videoId ||
          req.body.sourceScriptId !== undefined ||
          !a ||
          !Array.isArray(a.history) ||
          a.history.length > 4
        )
          throw new AppError(400, 'Invalid script conversation.');
        const adaptation = {
          text: field(a.text, 12000),
          request: field(a.request, 600),
          history: a.history.map((item: unknown) => field(item, 600)),
        };
        return enqueue(req.authUser!.id, 'tailor', {
          ...base,
          title: field(topic, 350),
          evidence: [],
          adaptation,
          regenerate: true,
        });
      }
      if (req.body.sourceScriptId !== undefined) {
        if (length !== 'short' || videoId || topic)
          throw new AppError(400, 'Choose one saved script for a Short.');
        return enqueue(req.authUser!.id, 'original', { length, sourceScriptId: id(req.body.sourceScriptId) });
      }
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
      // Keep old single-page clients working. Fetch each selected page only once.
      const tokens: unknown = req.body.pages ?? ids.map(() => req.body.page ?? '');
      if (!Array.isArray(tokens) || tokens.length !== ids.length)
        throw new AppError(400, 'Invalid comment selection.');
      const pages = tokens.map((t) => valid(t, /^[\w=.+/-]{0,512}$/));
      const batches = new Map(
        await Promise.all(
          [...new Set(pages)].map(
            async (token) => [token, (await service.comments(video.id, token)).comments] as const,
          ),
        ),
      );
      const evidence = ids.flatMap((id: string, i: number) => {
        const comment = batches.get(pages[i])?.find((c) => c.id === id && c.videoId === video.id);
        return comment
          ? [{ type: 'comment', id: comment.id, videoId: comment.videoId, text: comment.text.slice(0, 700) }]
          : [];
      });
      if (evidence.length !== ids.length)
        throw new AppError(409, 'Comments changed. Reload and select again.');
      return enqueue(req.authUser!.id, 'followup', { ...base, title: video.snippet.title, evidence });
    }, 202),
  };
}
