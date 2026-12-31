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
type Listing<T> = Data<T[]> & { next: string | null };
function pagination<T>(getToken: (page: T) => string | null) {
  return {
    initialPageParam: '',
    getNextPageParam: (last: T, _pages: T[], _current: string, seen: string[]) => {
      const token = getToken(last);
      return token && !seen.includes(token) ? token : undefined;
    },
  };
}

export const explorer = channelApi.injectEndpoints({
  endpoints: (build) => ({
    feed: build.infiniteQuery<Listing<Video>, string, string>({
      infiniteQueryOptions: pagination<Listing<Video>>((p) => p.next),
      query: ({ queryArg, pageParam }) => 'explore/videos?q=' + enc(queryArg) + '&page=' + enc(pageParam),
    }),
    discovery: build.infiniteQuery<Listing<Card>, string, string>({
      infiniteQueryOptions: pagination<Listing<Card>>((p) => p.next),
      query: ({ queryArg, pageParam }) => 'explore/channels?q=' + enc(queryArg) + '&page=' + enc(pageParam),
    }),
    publicChannel: build.query<Data<{ channel: Card; history: Snapshot[] }>, string>({
      query: (id) => 'explore/channels/' + enc(id),
    }),
    uploads: build.infiniteQuery<
      Data<{ videos: Video[]; next: string | null }>,
      { id: string; sort: string },
      string
    >({
      infiniteQueryOptions: pagination<Data<{ videos: Video[]; next: string | null }>>((p) => p.data.next),
      query: ({ queryArg: { id, sort }, pageParam }) =>
        'explore/channels/' + enc(id) + '/videos?sort=' + sort + '&page=' + enc(pageParam),
    }),
    publicVideo: build.query<Data<Video>, string>({ query: (id) => 'explore/videos/' + enc(id) }),
    publicComments: build.infiniteQuery<Data<Analysis>, string, string>({
      infiniteQueryOptions: pagination<Data<Analysis>>((p) => p.data.next),
      query: ({ queryArg, pageParam }) =>
        'explore/videos/' + enc(queryArg) + '/comments?page=' + enc(pageParam),
    }),
  }),
});
