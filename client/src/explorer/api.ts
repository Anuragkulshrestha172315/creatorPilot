import { channelApi } from '../services/channelApi';
import type { Channel, Video } from '../types/youtube';
export type Card = Channel & { banner?: string };
export type Snapshot = {
  day: string;
  views: number | null;
  subscribers: number | null;
  uploads: number | null;
};
export type Comment = {
  id: string;
  videoId: string;
  text: string;
  authorDisplayName: string;
  likeCount: number;
  replyCount: number;
  publishedAt: string;
  hasOwnerReply: boolean;
};
export type Analysis = {
  comments: Comment[];
  requests: Comment[];
  topics: [string, number][];
  next: string | null;
};
type Data<T> = { data: T };
const enc = encodeURIComponent;
export const explorer = channelApi.injectEndpoints({
  endpoints: (build) => ({
    feed: build.query<Data<Video[]>, string>({ query: (q) => 'explore/videos?q=' + enc(q) }),
    discovery: build.query<Data<Card[]>, string>({ query: (q) => 'explore/channels?q=' + enc(q) }),
    publicChannel: build.query<Data<{ channel: Card; history: Snapshot[] }>, string>({
      query: (id) => 'explore/channels/' + enc(id),
    }),
    uploads: build.query<
      Data<{ videos: Video[]; next: string | null }>,
      { id: string; page: string; sort: string }
    >({
      query: ({ id, page, sort }) =>
        'explore/channels/' + enc(id) + '/videos?sort=' + sort + '&page=' + enc(page),
    }),
    publicVideo: build.query<Data<Video>, string>({ query: (id) => 'explore/videos/' + enc(id) }),
    publicComments: build.query<Data<Analysis>, { id: string; page: string }>({
      query: ({ id, page }) => 'explore/videos/' + enc(id) + '/comments?page=' + enc(page),
    }),
  }),
});
