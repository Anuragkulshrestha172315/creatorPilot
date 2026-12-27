import type { RequestHandler } from 'express';
import type * as channelDao from '../dao/channel.dao.js';
import { AppError } from '../utils/AppError.js';
import { apiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { prepareTranscriptText } from '../utils/transcript.js';

type TranscriptDao = Pick<
  typeof channelDao,
  | 'deleteTranscriptForVideo'
  | 'findChannelForUser'
  | 'findTranscriptForVideo'
  | 'findVideoForUser'
  | 'saveTranscriptForVideo'
>;

interface TranscriptControllerDependencies {
  dao: TranscriptDao;
  now?: () => Date;
}

const userIdFromRequest = (request: Parameters<RequestHandler>[0]): string => {
  if (!request.authUser?.id) throw new AppError(401, 'Authentication is required.');
  return request.authUser.id;
};

const getVideoId = (request: Parameters<RequestHandler>[0]): string => {
  const videoId = request.params.videoId;
  if (typeof videoId !== 'string') throw new AppError(400, 'Video ID is invalid.');
  return videoId;
};

export const createTranscriptsController = ({
  dao,
  now = () => new Date(),
}: TranscriptControllerDependencies) => {
  const getOwnedVideo = async (userId: string, videoId: string) => {
    const channel = await dao.findChannelForUser(userId);
    if (!channel) throw new AppError(404, 'No YouTube channel is connected.');
    const video = await dao.findVideoForUser(userId, videoId);
    if (!video || video.snippet.channelId !== channel.channel.id) {
      throw new AppError(404, 'Video was not found.');
    }
  };

  const getTranscript: RequestHandler = asyncHandler(async (req, res) => {
    const userId = userIdFromRequest(req);
    const videoId = getVideoId(req);
    await getOwnedVideo(userId, videoId);
    const transcript = await dao.findTranscriptForVideo(userId, videoId);

    res.status(200).json(
      apiResponse({
        message: transcript ? 'Transcript loaded.' : 'Transcript needed.',
        data: {
          videoId,
          transcript: transcript
            ? {
                text: transcript.text,
                source: transcript.source,
                updatedAt: transcript.updatedAt.toISOString(),
              }
            : null,
        },
      }),
    );
  });

  const saveTranscript: RequestHandler = asyncHandler(async (req, res) => {
    const userId = userIdFromRequest(req);
    const videoId = getVideoId(req);
    await getOwnedVideo(userId, videoId);
    const text = prepareTranscriptText(req.body?.text, req.body?.format);
    const updatedAt = now();
    await dao.saveTranscriptForVideo(userId, videoId, text, updatedAt);

    res.status(200).json(
      apiResponse({
        message: 'Transcript saved.',
        data: {
          videoId,
          transcript: { text, source: 'manual', updatedAt: updatedAt.toISOString() },
        },
      }),
    );
  });

  const deleteTranscript: RequestHandler = asyncHandler(async (req, res) => {
    const userId = userIdFromRequest(req);
    const videoId = getVideoId(req);
    await getOwnedVideo(userId, videoId);
    await dao.deleteTranscriptForVideo(userId, videoId);

    res.status(200).json(
      apiResponse({
        message: 'Transcript deleted.',
        data: { videoId, transcript: null },
      }),
    );
  });

  return { getTranscript, saveTranscript, deleteTranscript };
};
