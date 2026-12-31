import { AppError } from '../utils/AppError.js';
import type {
  ChannelResource,
  FetchedChannelData,
  Thumbnail,
  Thumbnails,
  VideoResource,
} from '../types/channel.types.js';
import type { CommentResource } from '../types/comment.types.js';

const YOUTUBE_API_ROOT = 'https://www.googleapis.com/youtube/v3/';
const MAX_LATEST_VIDEOS = 50;
const MAX_PLAYLIST_PAGES = 5;
const MAX_COMMENT_THREADS = 500;
const MAX_COMMENT_PAGES = 5;

export type ParsedChannelLink =
  | { kind: 'handle'; value: string }
  | { kind: 'id'; value: string };

export interface YouTubeService {
  fetchChannelData(reference: ParsedChannelLink): Promise<FetchedChannelData>;
  fetchVideoComments(videoId: string, ownerChannelId: string): Promise<CommentResource[]>;
}

interface YouTubeServiceOptions {
  apiKey: string | null;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  wait?: (milliseconds: number) => Promise<void>;
}

type JsonRecord = Record<string, unknown>;

export const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const getString = (value: unknown): string | null =>
  typeof value === 'string' && value.length > 0 ? value : null;

export const getItems = (value: unknown): JsonRecord[] => {
  if (!isRecord(value) || !Array.isArray(value.items)) return [];
  return value.items.filter(isRecord);
};

const toCount = (value: unknown): number | null => {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  if (value === '') return null;
  const count = Number(value);
  return Number.isSafeInteger(count) && count >= 0 ? count : null;
};

const toThumbnail = (value: unknown): Thumbnail | null => {
  if (!isRecord(value) || typeof value.url !== 'string') return null;
  return {
    url: value.url,
    ...(typeof value.width === 'number' ? { width: value.width } : {}),
    ...(typeof value.height === 'number' ? { height: value.height } : {}),
  };
};

const toThumbnails = (value: unknown): Thumbnails => {
  if (!isRecord(value)) return {};
  const result: Thumbnails = {};
  for (const key of ['default', 'medium', 'high', 'standard', 'maxres'] as const) {
    const thumbnail = toThumbnail(value[key]);
    if (thumbnail) result[key] = thumbnail;
  }
  return result;
};

const getErrorReason = (payload: unknown): string | null => {
  if (!isRecord(payload) || !isRecord(payload.error) || !Array.isArray(payload.error.errors)) {
    return null;
  }
  const firstError = payload.error.errors.find(isRecord);
  return firstError ? getString(firstError.reason) : null;
};

export const parseYouTubeChannelLink = (input: string): ParsedChannelLink | null => {
  const trimmed = input.trim();
  if (!trimmed) return null;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }

  if (
    !['youtube.com', 'www.youtube.com'].includes(url.hostname) ||
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.port ||
    url.search ||
    url.hash
  ) {
    return null;
  }

  const handleMatch = url.pathname.match(/^\/@([A-Za-z0-9._-]+)\/?$/);
  if (handleMatch) return { kind: 'handle', value: handleMatch[1] };

  const channelIdMatch = url.pathname.match(/^\/(channel\/(UC[A-Za-z0-9_-]{22}))\/?$/);
  if (channelIdMatch) return { kind: 'id', value: channelIdMatch[2] };

  return null;
};

export const chunkIntoBatches = <T>(values: T[], batchSize: number): T[][] => {
  if (!Number.isInteger(batchSize) || batchSize < 1) {
    throw new RangeError('Batch size must be a positive integer.');
  }
  const batches: T[][] = [];
  for (let index = 0; index < values.length; index += batchSize) {
    batches.push(values.slice(index, index + batchSize));
  }
  return batches;
};

export const parseIsoDurationSeconds = (duration: string): number | null => {
  const match = duration.match(
    /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/,
  );
  if (!match || !match.slice(1).some(Boolean)) return null;

  const [, days = '0', hours = '0', minutes = '0', seconds = '0'] = match;
  const totalSeconds =
    Number(days) * 86_400 +
    Number(hours) * 3_600 +
    Number(minutes) * 60 +
    Number(seconds);
  return Number.isFinite(totalSeconds) ? Math.floor(totalSeconds) : null;
};

const getReasonSafeMessage = (status: number, reason: string | null): AppError => {
  if (reason === 'videoNotFound') {
    return new AppError(404, 'The YouTube video could not be found.');
  }

  if (reason === 'commentsDisabled') {
    return new AppError(409, 'Comments are disabled for this video.');
  }

  if (
    status === 404 ||
    reason === 'channelNotFound' ||
    reason === 'playlistNotFound'
  ) {
    return new AppError(404, 'The YouTube channel could not be found.');
  }

  if (
    status === 429 ||
    ['quotaExceeded', 'dailyLimitExceeded', 'userRateLimitExceeded', 'rateLimitExceeded'].includes(
      reason ?? '',
    )
  ) {
    return new AppError(503, 'YouTube data quota is currently unavailable. Try again later.');
  }

  if (status === 403) {
    return new AppError(403, 'YouTube denied permission to access this data.');
  }

  if (
    ['keyInvalid', 'accessNotConfigured', 'ipRefererBlocked', 'API_KEY_SERVICE_BLOCKED'].includes(
      reason ?? '',
    )
  ) {
    return new AppError(503, 'YouTube data is not configured correctly.');
  }

  return new AppError(502, 'YouTube data is temporarily unavailable.');
};

const htmlToPlainText = (value: string): string =>
  value
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);?/gi, (_match, code: string) => {
      const point = Number.parseInt(code, 16);
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : '';
    })
    .replace(/&#(\d+);?/g, (_match, code: string) => {
      const point = Number.parseInt(code, 10);
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : '';
    })
    .trim();

export const mapCommentThread = (
  item: JsonRecord,
  videoId: string,
  ownerChannelId: string,
): CommentResource | null => {
  const threadSnippet = isRecord(item.snippet) ? item.snippet : {};
  const topLevelComment = isRecord(threadSnippet.topLevelComment)
    ? threadSnippet.topLevelComment
    : {};
  const commentSnippet = isRecord(topLevelComment.snippet) ? topLevelComment.snippet : {};
  const commentId = getString(topLevelComment.id) ?? getString(item.id);
  const publishedAt = getString(commentSnippet.publishedAt);
  if (!commentId || !publishedAt) return null;

  const replies = isRecord(item.replies) && Array.isArray(item.replies.comments)
    ? item.replies.comments.filter(isRecord)
    : [];
  const hasOwnerReply = replies.some((reply) => {
    const snippet = isRecord(reply.snippet) ? reply.snippet : {};
    const authorChannelId = isRecord(snippet.authorChannelId) ? snippet.authorChannelId : {};
    return authorChannelId.value === ownerChannelId;
  });
  const textOriginal = getString(commentSnippet.textOriginal);
  const textDisplay = getString(commentSnippet.textDisplay);

  return {
    id: commentId,
    videoId,
    text: textOriginal ?? htmlToPlainText(textDisplay ?? ''),
    authorDisplayName: getString(commentSnippet.authorDisplayName) ?? 'Unknown author',
    publishedAt,
    likeCount: toCount(commentSnippet.likeCount) ?? 0,
    replyCount: toCount(threadSnippet.totalReplyCount) ?? 0,
    hasOwnerReply,
  };
};

const requireString = (value: unknown): string => {
  const stringValue = getString(value);
  if (!stringValue) throw new AppError(502, 'YouTube returned incomplete channel data.');
  return stringValue;
};

export const mapChannel = (item: JsonRecord): { channel: ChannelResource; uploadsPlaylistId: string } => {
  const snippet = isRecord(item.snippet) ? item.snippet : {};
  const contentDetails = isRecord(item.contentDetails) ? item.contentDetails : {};
  const relatedPlaylists = isRecord(contentDetails.relatedPlaylists)
    ? contentDetails.relatedPlaylists
    : {};
  const statistics = isRecord(item.statistics) ? item.statistics : {};
  const channelId = requireString(item.id);
  const uploadsPlaylistId = requireString(relatedPlaylists.uploads);
  const hiddenSubscriberCount = statistics.hiddenSubscriberCount === true;

  return {
    channel: {
      kind: 'youtube#channel',
      id: channelId,
      snippet: {
        title: getString(snippet.title) ?? 'YouTube channel',
        description: getString(snippet.description) ?? '',
        ...(getString(snippet.customUrl) ? { customUrl: getString(snippet.customUrl)! } : {}),
        publishedAt: getString(snippet.publishedAt) ?? '',
        ...(getString(snippet.country) ? { country: getString(snippet.country)! } : {}),
        thumbnails: toThumbnails(snippet.thumbnails),
      },
      statistics: {
        viewCount: toCount(statistics.viewCount),
        subscriberCount: hiddenSubscriberCount ? null : toCount(statistics.subscriberCount),
        hiddenSubscriberCount,
        videoCount: toCount(statistics.videoCount),
      },
    },
    uploadsPlaylistId,
  };
};

export const mapVideo = (item: JsonRecord, fallbackChannelId: string, fallbackChannelTitle: string): VideoResource | null => {
  const id = getString(item.id);
  if (!id) return null;

  const snippet = isRecord(item.snippet) ? item.snippet : {};
  const statistics = isRecord(item.statistics) ? item.statistics : {};
  const contentDetails = isRecord(item.contentDetails) ? item.contentDetails : {};
  const publishedAt = getString(snippet.publishedAt);
  if (!publishedAt) return null;

  const duration = getString(contentDetails.duration) ?? 'PT0S';
  return {
    kind: 'youtube#video',
    id,
    snippet: {
      publishedAt,
      channelId: getString(snippet.channelId) ?? fallbackChannelId,
      title: getString(snippet.title) ?? 'Untitled video',
      description: getString(snippet.description) ?? '',
      thumbnails: toThumbnails(snippet.thumbnails),
      channelTitle: getString(snippet.channelTitle) ?? fallbackChannelTitle,
      ...(Array.isArray(snippet.tags)
        ? { tags: snippet.tags.filter((tag): tag is string => typeof tag === 'string') }
        : {}),
      ...(getString(snippet.categoryId) ? { categoryId: getString(snippet.categoryId)! } : {}),
      ...(snippet.liveBroadcastContent === 'none' ||
      snippet.liveBroadcastContent === 'upcoming' ||
      snippet.liveBroadcastContent === 'live'
        ? { liveBroadcastContent: snippet.liveBroadcastContent }
        : {}),
    },
    statistics: {
      viewCount: toCount(statistics.viewCount),
      likeCount: toCount(statistics.likeCount),
      commentCount: toCount(statistics.commentCount),
    },
    contentDetails: {
      duration,
      durationSeconds: parseIsoDurationSeconds(duration),
    },
  };
};

export const createYouTubeRequest = ({
  apiKey,
  fetchImpl = fetch,
  timeoutMs = 8_000,
  wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
}: YouTubeServiceOptions) => {
  const request = async (resource: string, params: Record<string, string>): Promise<unknown> => {
    if (!apiKey) {
      throw new AppError(503, 'YouTube data is not configured.');
    }

    const url = new URL(resource, YOUTUBE_API_ROOT);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }

    for (let attempt = 0; attempt < 2; attempt += 1) {
      let response: Response;
      try {
        response = await fetchImpl(url, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'X-goog-api-key': apiKey,
          },
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        if (attempt === 0) {
          await wait(100);
          continue;
        }
        throw new AppError(502, 'YouTube data is temporarily unavailable.');
      }

      if (response.status >= 500 && attempt === 0) {
        await wait(100);
        continue;
      }

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new AppError(502, 'YouTube returned an invalid response.');
      }

      if (!response.ok) {
        throw getReasonSafeMessage(response.status, getErrorReason(payload));
      }
      return payload;
    }

    throw new AppError(502, 'YouTube data is temporarily unavailable.');
  };

  return request;
};

export const createYouTubeService = (options:YouTubeServiceOptions):YouTubeService=>{
  const request=createYouTubeRequest(options);
  return {
    async fetchChannelData(reference) {
      const lookupParameter: Record<string, string> =
        reference.kind === 'handle'
          ? { forHandle: reference.value }
          : { id: reference.value };
      const channelResponse = await request('channels', {
        part: 'snippet,contentDetails,statistics',
        ...lookupParameter,
      });
      const channelItem = getItems(channelResponse)[0];
      if (!channelItem) {
        throw new AppError(404, 'The YouTube channel could not be found.');
      }

      const { channel, uploadsPlaylistId } = mapChannel(channelItem);
      const videoIds: string[] = [];
      const seenVideoIds = new Set<string>();
      const seenPageTokens = new Set<string>();
      let pageToken: string | null = null;
      let playlistPageCount = 0;

      while (videoIds.length < MAX_LATEST_VIDEOS && playlistPageCount < MAX_PLAYLIST_PAGES) {
        const page = await request('playlistItems', {
          part: 'snippet',
          playlistId: uploadsPlaylistId,
          maxResults: '50',
          ...(pageToken ? { pageToken } : {}),
        });
        playlistPageCount += 1;

        for (const item of getItems(page)) {
          const snippet = isRecord(item.snippet) ? item.snippet : {};
          const resourceId = isRecord(snippet.resourceId) ? snippet.resourceId : {};
          const videoId = getString(resourceId.videoId);
          if (videoId && !seenVideoIds.has(videoId)) {
            seenVideoIds.add(videoId);
            videoIds.push(videoId);
            if (videoIds.length === MAX_LATEST_VIDEOS) break;
          }
        }

        const nextToken = isRecord(page) ? getString(page.nextPageToken) : null;
        if (!nextToken || seenPageTokens.has(nextToken)) break;
        seenPageTokens.add(nextToken);
        pageToken = nextToken;
      }

      const videoById = new Map<string, VideoResource>();
      for (const batch of chunkIntoBatches(videoIds, 50)) {
        const videoResponse = await request('videos', {
          part: 'snippet,contentDetails,statistics',
          id: batch.join(','),
          maxResults: '50',
        });
        for (const item of getItems(videoResponse)) {
          const video = mapVideo(item, channel.id, channel.snippet.title);
          if (video) videoById.set(video.id, video);
        }
      }

      return {
        channel,
        uploadsPlaylistId,
        videos: videoIds.flatMap((id) => {
          const video = videoById.get(id);
          return video ? [video] : [];
        }),
      };
    },
    async fetchVideoComments(videoId, ownerChannelId) {
      const comments: CommentResource[] = [];
      const seenCommentIds = new Set<string>();
      const seenPageTokens = new Set<string>();
      let pageToken: string | null = null;
      let pageCount = 0;

      while (comments.length < MAX_COMMENT_THREADS && pageCount < MAX_COMMENT_PAGES) {
        const page = await request('commentThreads', {
          part: 'snippet,replies',
          videoId,
          maxResults: '100',
          order: 'time',
          ...(pageToken ? { pageToken } : {}),
        });
        pageCount += 1;

        for (const item of getItems(page)) {
          const comment = mapCommentThread(item, videoId, ownerChannelId);
          if (!comment || seenCommentIds.has(comment.id)) continue;
          seenCommentIds.add(comment.id);
          comments.push(comment);
          if (comments.length === MAX_COMMENT_THREADS) break;
        }

        const nextToken = isRecord(page) ? getString(page.nextPageToken) : null;
        if (!nextToken || seenPageTokens.has(nextToken)) break;
        seenPageTokens.add(nextToken);
        pageToken = nextToken;
      }

      return comments;
    },
  };
};
