import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Analytics, googleRead, publicApi, useSession } from './Owner';
import { useAppSelector } from '../store/hooks';
import { count, Portrait, thumb, Status } from './UI';
import { VideoCard } from './ChannelPage';
import { CompareButton } from './Compare';
import type { Video, Channel } from '../types/youtube';

type RawChannel = {
  id: string;
  snippet: Channel['snippet'];
  statistics: { subscriberCount?: string; hiddenSubscriberCount?: boolean };
  contentDetails: { relatedPlaylists: { uploads: string } };
};
type RawVideo = {
  id: string;
  snippet: Video['snippet'];
  statistics: Partial<Record<keyof Video['statistics'], string>>;
  contentDetails: { duration: string };
  status: { privacyStatus: string };
};
type List<T> = { items?: T[]; nextPageToken?: string };
function numeric(n?: string) {
  return n && Number.isFinite(Number(n)) ? Number(n) : null;
}
function normalize(v: RawVideo): Video {
  const d = v.contentDetails.duration;
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(d);
  const seconds = m ? Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0) : null;
  return {
    kind: 'youtube#video',
    id: v.id,
    snippet: v.snippet,
    contentDetails: { duration: d, durationSeconds: seconds },
    statistics: {
      viewCount: numeric(v.statistics.viewCount),
      likeCount: numeric(v.statistics.likeCount),
      commentCount: numeric(v.statistics.commentCount),
    },
  };
}
async function following(token: string, page: string, signal: AbortSignal) {
  const read = <T,>(resource: string, params: Record<string, string>) =>
    googleRead<List<T>>(publicApi + resource + '?' + new URLSearchParams(params), token, signal);
  const subs = await read<{ snippet: { resourceId: { channelId: string } } }>('subscriptions', {
    part: 'snippet',
    mine: 'true',
    maxResults: '6',
    order: 'relevance',
    ...(page ? { pageToken: page } : {}),
  });
  const ids = (subs.items ?? []).map((s) => s.snippet.resourceId.channelId);
  const channels = ids.length
    ? ((
        await read<RawChannel>('channels', {
          part: 'snippet,statistics,contentDetails',
          id: ids.join(','),
          maxResults: '6',
        })
      ).items ?? [])
    : [];
  const batches = await Promise.allSettled(
    channels.map((c) =>
      read<{ contentDetails: { videoId: string } }>('playlistItems', {
        part: 'contentDetails',
        playlistId: c.contentDetails.relatedPlaylists.uploads,
        maxResults: '5',
      }),
    ),
  );
  const videos = [
    ...new Set(
      batches.flatMap((b) =>
        b.status === 'fulfilled' ? (b.value.items ?? []).map((item) => item.contentDetails.videoId) : [],
      ),
    ),
  ];
  const result = videos.length
    ? await read<RawVideo>('videos', {
        part: 'snippet,contentDetails,statistics,status',
        id: videos.join(','),
      })
    : {};
  return {
    channels,
    next: subs.nextPageToken,
    partial: batches.some((b) => b.status === 'rejected'),
    videos: (result.items ?? [])
      .filter((v) => v.status?.privacyStatus === 'public' && ids.includes(v.snippet.channelId))
      .map(normalize),
  };
}
type Batch = Awaited<ReturnType<typeof following>>;
const metrics = { viewCount: 'Views', likeCount: 'Likes', commentCount: 'Comments' };
function Rankings({ batch }: { batch: Batch }) {
  const [metric, choose] = useState<keyof typeof metrics>('viewCount');
  const [channel, select] = useState('');
  const [all, expand] = useState(false);
  const videos = batch.videos.filter((v) => !channel || v.snippet.channelId === channel);
  const ranked = videos
    .filter((v) => v.statistics[metric] !== null)
    .sort((a, b) => b.statistics[metric]! - a.statistics[metric]!);
  const views = videos
    .flatMap((v) => (v.statistics.viewCount === null ? [] : [v.statistics.viewCount]))
    .sort((a, b) => a - b);
  const mid = Math.floor(views.length / 2);
  const median = views.length ? (views[mid] + views[Math.floor((views.length - 1) / 2)]) / 2 : null;
  return (
    <>
      <div className="xp-follow-grid">
        {batch.channels.map((c) => (
          <Link key={c.id} to={'/channel/' + c.id} className="xp-identity">
            <Portrait title={c.snippet.title} url={thumb(c.snippet.thumbnails)} />
            <div>
              <h3>{c.snippet.title}</h3>
              <p>
                {c.statistics.hiddenSubscriberCount
                  ? 'Subscribers hidden'
                  : count(numeric(c.statistics.subscriberCount)) + ' subscribers'}
              </p>
            </div>
          </Link>
        ))}
      </div>
      {!batch.channels.length && <p>No subscriptions available in this group.</p>}
      {batch.partial && (
        <p role="alert">Some upload lists were unavailable. Rankings cover the lists that loaded.</p>
      )}
      {!!batch.channels.length && (
        <>
          <div className="xp-row xp-section">
            <h2>Top videos from subscriptions</h2>
            <select aria-label="Subscribed channel" value={channel} onChange={(e) => select(e.target.value)}>
              <option value="">All shown channels</option>
              {batch.channels.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.snippet.title}
                </option>
              ))}
            </select>
          </div>
          <p>Up to five recent public uploads per shown channel, ranked by lifetime totals.</p>
          <div className="xp-numbers">
            <div>
              <strong>{videos.length}</strong>Uploads
            </div>
            <div>
              <strong>{count(median)}</strong>Median views
            </div>
            <div>
              <strong>{count(ranked[0]?.statistics[metric])}</strong>Highest {metrics[metric].toLowerCase()}
            </div>
          </div>
          <div className="xp-tabs">
            {(Object.keys(metrics) as (keyof typeof metrics)[]).map((k) => (
              <button key={k} aria-pressed={metric === k} onClick={() => choose(k)}>
                {metrics[k]}
              </button>
            ))}
          </div>
          {!ranked.length && <p>No public {metrics[metric].toLowerCase()} data for this selection.</p>}
          <div className="xp-grid">
            {ranked.slice(0, all ? undefined : 3).map((v, i) => (
              <article key={v.id} className="xp-feed">
                <VideoCard video={v} />
                <div className="xp-meta">
                  <Link className="xp-by" to={'/channel/' + v.snippet.channelId}>
                    {v.snippet.channelTitle}
                  </Link>
                  <CompareButton video={v} />
                </div>
                <div className="xp-meta">
                  <b>
                    #{i + 1} · {count(v.statistics[metric])} {metrics[metric].toLowerCase()}
                  </b>
                  {median !== null && median > 0 && v.statistics.viewCount !== null && (
                    <small>{(v.statistics.viewCount / median).toFixed(1)}× median views</small>
                  )}
                </div>
              </article>
            ))}
          </div>
          {ranked.length > 3 && (
            <button className="xp-btn xp-more" onClick={() => expand(!all)}>
              {all ? 'Show top three' : 'Show all ' + ranked.length + ' ranked videos'}
            </button>
          )}
        </>
      )}
    </>
  );
}
function Dashboard({ token }: { token: string }) {
  const [pages, setPages] = useState(['']);
  const page = pages[pages.length - 1];
  const [retry, attempt] = useState(0);
  const [batch, save] = useState<Batch>();
  const [error, fail] = useState('');
  const [analytics, toggle] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    save(undefined);
    fail('');
    following(token, page, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) save(data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) fail(e.message);
      });
    return () => controller.abort();
  }, [page, retry, token]);
  const next = batch?.next;
  return (
    <>
      <div className="xp-row">
        <h2>Your subscriptions</h2>
        <Link to="/mine">My YouTube →</Link>
      </div>
      {error ? (
        <p role="alert">
          {error}{' '}
          <button className="xp-btn" onClick={() => attempt(retry + 1)}>
            Retry
          </button>
        </p>
      ) : !batch ? (
        <Status />
      ) : (
        <Rankings key={page} batch={batch} />
      )}
      <div className="xp-actions">
        {pages.length > 1 && (
          <button className="xp-btn" onClick={() => setPages(pages.slice(0, -1))}>
            Previous channels
          </button>
        )}
        {next && !pages.includes(next) && (
          <button className="xp-btn" onClick={() => setPages([...pages, next])}>
            Next channels
          </button>
        )}
        <button className="xp-btn" aria-expanded={analytics} onClick={() => toggle(!analytics)}>
          {analytics ? 'Hide my analytics' : 'Show my channel analytics'}
        </button>
      </div>
      {analytics && <Analytics token={token} />}
    </>
  );
}
export function Following() {
  const { token } = useSession();
  const user = useAppSelector((s) => s.auth.user);
  if (!user) return null;
  return (
    <section id="subscriptions" tabIndex={-1} aria-label="Subscription insights" className="xp-box xp-follow">
      {token ? (
        <Dashboard token={token} />
      ) : (
        <>
          <h2>Your subscriptions</h2>
          <p>
            Connect YouTube to see your channels, their top recent uploads and your private growth charts
            here.
          </p>
          <Link className="xp-btn" to="/mine">
            Connect YouTube →
          </Link>
        </>
      )}
    </section>
  );
}
