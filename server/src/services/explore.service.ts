import {
  createYouTubeRequest,
  getItems,
  getString,
  isRecord,
  mapChannel,
  mapCommentThread,
  mapVideo,
  parseYouTubeChannelLink,
} from './youtube.service.js';
import { AppError } from '../utils/AppError.js';
import type { CommentResource } from '../types/comment.types.js';

export const channelPattern = /^UC[\w-]{22}$/;
export const videoPattern = /^[\w-]{11}$/;
const next = (data: unknown) => (isRecord(data) ? getString(data.nextPageToken) : null);
const child = (item: unknown, key: string) => (isRecord(item) && isRecord(item[key]) ? item[key] : {});
const channelCard = (item: Record<string, unknown>) => ({
  ...mapChannel(item).channel,
  banner: getString(child(item.brandingSettings, 'image').bannerExternalUrl),
});
const requestWords =
  /\?|\b(how(?! (?:great|beautiful|amazing))|why|what(?! an? )|when|where|which|can you|please|tutorial|explain|part 2|next video|show us|would love|could you|make a video|kaise|kya|batao)\b|कैसे|क्यों|बताओ|बनाओ|चाहिए/iu;
export function audience(comments: CommentResource[]) {
  const seen = new Set<string>();
  const requests = comments
    .filter((c) => {
      const text = c.text.trim().toLowerCase().replace(/\s+/g, ' ');
      if (text.length < 6 || !requestWords.test(text) || /https?:\/\//.test(text) || seen.has(text))
        return false;
      seen.add(text);
      return true;
    })
    .sort((a, b) => b.likeCount - a.likeCount);
  const terms = new Map<string, number>();
  const skip = new Set(
    'please could would should video videos next your this that about have there from more make some with what which when where will just want like love very much also thanks thank these them need doing really know explain show tutorial part'.split(
      ' ',
    ),
  );
  for (const c of requests) {
    for (const word of new Set(c.text.toLowerCase().match(/[\p{L}\p{M}\d]{4,}/gu) ?? [])) {
      if (!skip.has(word)) terms.set(word, (terms.get(word) ?? 0) + 1);
    }
  }
  return {
    requests,
    topics: [...terms]
      .filter(([, n]) => n >= 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10),
  };
}
export function createExplorer(apiKey: string | null, fetchImpl = fetch) {
  const get = createYouTubeRequest({ apiKey, fetchImpl });
  const regionCode = process.env.YOUTUBE_DISCOVERY_REGION?.trim().toUpperCase() || 'IN';
  const cache = new Map<string, { until: number; result: Promise<unknown> }>();
  function read(resource: string, params: Record<string, string>) {
    const key = JSON.stringify([resource, params]);
    const entry = cache.get(key);
    if (entry && entry.until > Date.now()) return entry.result;
    if (cache.size >= 250) cache.delete(cache.keys().next().value!);
    const result = get(resource, params).catch((error) => {
      cache.delete(key);
      throw error;
    });
    cache.set(key, { until: Date.now() + 600000, result });
    return result;
  }
  async function channels(params: Record<string, string>) {
    const data = await read('channels', {
      part: 'snippet,statistics,contentDetails,brandingSettings',
      ...params,
      maxResults: '50',
    });
    return getItems(data).filter((i) => getString(child(i.contentDetails, 'relatedPlaylists').uploads));
  }
  async function videos(ids: string[]) {
    if (!ids.length) return [];
    const rows = getItems(
      await read('videos', { part: 'snippet,statistics,contentDetails', id: ids.join(',') }),
    );
    const byId = new Map(rows.map((i) => [i.id, mapVideo(i, '', '')]));
    return ids.flatMap((id) => byId.get(id) ?? []);
  }
  async function channel(id: string) {
    const row = (await channels({ id }))[0];
    if (!row) throw new AppError(404, 'Channel not found.');
    return row;
  }
  const cursor = (token: string): Record<string, string> => (token ? { pageToken: token } : {});
  const popular = (token: string) =>
    read('videos', {
      part: 'snippet,statistics,contentDetails',
      chart: 'mostPopular',
      regionCode,
      maxResults: '50',
      ...cursor(token),
    });
  async function feed(q = '', token = '') {
    if (q) {
      const data = await read('search', {
        part: 'id',
        type: 'video',
        q,
        maxResults: '50',
        regionCode,
        ...cursor(token),
      });
      const ids = getItems(data)
        .map((row) => getString(child(row, 'id').videoId))
        .filter((id): id is string => !!id && videoPattern.test(id));
      return { items: (await videos([...new Set(ids)])).filter((v) => v != null), next: next(data) };
    }
    const data = await popular(token);
    return {
      items: getItems(data)
        .map((row) => mapVideo(row, '', ''))
        .filter((v) => v != null),
      next: next(data),
    };
  }
  async function find(q: string, token = '') {
    const parsed = parseYouTubeChannelLink(q);
    if (parsed || q.startsWith('@') || channelPattern.test(q)) {
      const value = parsed?.value ?? q.replace(/^@/, '');
      if (!value || /[\s/]/u.test(value)) throw new AppError(400, 'Enter a YouTube handle or channel URL.');
      return {
        items: (
          await channels(
            parsed?.kind === 'id' || channelPattern.test(q) ? { id: value } : { forHandle: value },
          )
        ).map(channelCard),
        next: null,
      };
    }
    if (q.includes('://')) throw new AppError(400, 'Use a YouTube @handle or channel URL.');
    const data = q
      ? await read('search', { part: 'snippet', type: 'channel', q, maxResults: '12', ...cursor(token) })
      : await popular(token);
    const rows = getItems(data);
    const ids = [
      ...new Set(
        rows
          .map((r) => getString(child(r, 'snippet').channelId))
          .filter((x): x is string => !!x && channelPattern.test(x)),
      ),
    ];
    if (!ids.length) return { items: [], next: next(data) };
    const cards = (await channels({ id: ids.join(',') })).map(channelCard);
    return { items: ids.flatMap((id) => cards.find((c) => c.id === id) ?? []), next: next(data) };
  }
  async function uploads(id: string, token: string, top: boolean) {
    const row = await channel(id);
    const page: Record<string, string> = token ? { pageToken: token } : {};
    const data = top
      ? await read('search', {
          part: 'id',
          channelId: id,
          type: 'video',
          order: 'viewCount',
          maxResults: '25',
          ...page,
        })
      : await read('playlistItems', {
          part: 'contentDetails',
          playlistId: mapChannel(row).uploadsPlaylistId,
          maxResults: '50',
          ...page,
        });
    const ids = getItems(data)
      .map((i) => getString(child(i, top ? 'id' : 'contentDetails').videoId))
      .filter((x): x is string => !!x);
    return { videos: (await videos(ids)).filter((v) => v.snippet.channelId === id), next: next(data) };
  }
  async function video(id: string) {
    const row = (await videos([id]))[0];
    if (!row) throw new AppError(404, 'This public video is unavailable.');
    return row;
  }
  async function comments(id: string, token = '') {
    const v = await video(id);
    const data = await read('commentThreads', {
      part: 'snippet,replies',
      videoId: id,
      order: 'relevance',
      textFormat: 'plainText',
      maxResults: '100',
      ...(token ? { pageToken: token } : {}),
    });
    const rows = getItems(data).flatMap((row) => mapCommentThread(row, id, v.snippet.channelId) ?? []);
    return { comments: rows, ...audience(rows), next: next(data) };
  }
  return {
    feed,
    find,
    channelOptions: async (ids: string[]) =>
      (await channels({ id: ids.join(',') })).map((row) => {
        const card = channelCard(row);
        return { id: card.id, title: card.snippet.title };
      }),
    channel: async (id: string) => channelCard(await channel(id)),
    uploads,
    video,
    comments,
  };
}
export type Explorer = ReturnType<typeof createExplorer>;
