import { creativeBrief } from '../services/production.service.js';
import type { Request } from 'express';
import type * as studio from '../dao/studio.dao.js';
import { AppError } from '../utils/AppError.js';
import { apiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { fields, lengths } from '../services/writing.service.js';

export function field(value: unknown, max = 500) {
  if (typeof value !== 'string' || !value.trim() || value.length > max || value.includes('\0'))
    throw new AppError(400, 'Check the supplied text and length.');
  return value.trim();
}
export function id(value: unknown) {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value))
    throw new AppError(404, 'Record not found.');
  return value;
}
export function endpoint(
  run: (userId: string, body: Record<string, unknown>, req: Request) => Promise<unknown>,
  status = 200,
) {
  return asyncHandler(async (req, res) => {
    const result = await run(req.authUser!.id, (req.body ?? {}) as Record<string, unknown>, req);
    if (result == null) throw new AppError(404, 'Record not found.');
    res.status(status).json(apiResponse({ message: status === 202 ? 'Queued.' : 'Success.', data: result }));
  });
}
function selectedVideo(req: Request) {
  const id = req.query.videoId;
  if (id === undefined) return;
  if (typeof id !== 'string' || !/^[-\w]{11}$/.test(id)) throw new AppError(400, 'Invalid video ID.');
  return id;
}
export const createStudioController = ({ dao }: { dao: typeof studio }) => ({
  workspace: endpoint((u) => dao.workspace(u)),
  publicIdeas: endpoint((u, _, req) => {
    const videoId = selectedVideo(req);
    if (!videoId) throw new AppError(400, 'Choose a video.');
    return dao.publicIdeas(u, videoId);
  }),
  list: endpoint((u, _, req) => dao.ideas(u, false, selectedVideo(req))),
  generate: endpoint((u, _, req) => dao.ideas(u, true, selectedVideo(req))),
  update: endpoint((u, b, r) => {
    if (b.state !== 'saved' && b.state !== 'dismissed') throw new AppError(400, 'Choose save or dismiss.');
    return dao.changeIdea(u, id(r.params.id), b.state);
  }),
});

type Enqueue = (u: string, feature: string, input: unknown) => Promise<unknown>;
export const createWritingController = ({ dao, enqueue }: { dao: typeof studio; enqueue: Enqueue }) => ({
  profile: endpoint((u) => dao.profile(u)),
  saveStyle: endpoint((u, b) =>
    dao.saveStyle(u, Object.fromEntries(fields.map((k) => [k, field(b[k], 500)]))),
  ),
  removeStyle: endpoint((u) => dao.removeStyle(u)),
  style: endpoint((u, b) => {
    const videoIds = b.videoIds ?? [];
    const text = b.text ? field(b.text, 10000) : '';
    if (
      !Array.isArray(videoIds) ||
      videoIds.length > 5 ||
      videoIds.some((x) => typeof x !== 'string' || !/^[-\w]{11}$/.test(x)) ||
      (!videoIds.length && !text)
    )
      throw new AppError(400, 'Paste text or select up to five videos.');
    return enqueue(u, 'style', { videoIds, text });
  }, 202),
  manual: endpoint((u, b) => dao.createManualScript(u, field(b.title, 350), field(b.content, 20000)), 201),
  scripts: endpoint((u) => dao.scripts(u)),
  script: endpoint((u, _, r) => dao.script(u, id(r.params.id))),
  remove: endpoint((u, _, r) => dao.removeScript(u, id(r.params.id))),
  edit: endpoint((u, b, r) => dao.saveScript(u, id(r.params.id), field(b.content, 20000))),
  draft: endpoint(async (u, b) => {
    const ideaId = id(b.ideaId);
    if (typeof b.length !== 'string' || !Object.hasOwn(lengths, b.length))
      throw new AppError(400, 'Select a length.');
    if (!(await dao.savedIdea(u, ideaId))) throw new AppError(404, 'Saved idea not found.');
    return enqueue(u, 'draft', {
      ideaId,
      brief: b.brief === undefined ? undefined : creativeBrief(b.brief),
      length: b.length,
      regenerate: b.regenerate === true,
    });
  }, 202),
  task: endpoint((u, _, r) => dao.task(u, id(r.params.id))),
});
export const createResearchController = ({ dao, enqueue }: { dao: typeof studio; enqueue: Enqueue }) => ({
  revisions: endpoint(async (u, _, r) => {
    const key = id(r.params.id);
    return (await dao.script(u, key)) ? dao.revisions(u, key) : null;
  }),
  feedback: endpoint(async (u, _, r) => {
    const scriptId = id(r.params.id);
    return (await dao.script(u, scriptId)) ? enqueue(u, 'feedback', { scriptId }) : null;
  }, 202),
  list: endpoint((u) => dao.threads(u)),
  create: endpoint((u, b) => dao.startThread(u, field(b.title, 100))),
  history: endpoint((u, _, r) => dao.history(u, id(r.params.id))),
  remove: endpoint((u, _, r) => dao.clearThread(u, id(r.params.id))),
  send: endpoint(async (u, b, r) => {
    const threadId = id(r.params.id);
    return (await dao.thread(u, threadId))
      ? enqueue(u, 'chat', { threadId, question: field(b.question, 1000) })
      : null;
  }, 202),
});
