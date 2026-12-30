import { useEffect, useState, useRef } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { authApi } from '../services/authApi';
import { useAppSelector } from '../store/hooks';
import { Chart, Login, Pager, Portrait, Status, thumb } from './UI';
import type { YouTubeThumbnails } from '../types/youtube';

type Session = { token: string; channelId: string };
const useSession = () => useOutletContext<Session & { update: (session: Session) => void }>();
export function OwnerAnalytics({ channelId, videoId }: { channelId: string; videoId?: string }) {
  const session = useSession();
  const user = useAppSelector((s) => s.auth.user);
  return user && session.token && session.channelId === channelId ? (
    <Analytics token={session.token} videoId={videoId} />
  ) : null;
}
type Token = { access_token?: string; error?: string };
export type OAuth = {
  initTokenClient: (options: {
    client_id: string;
    scope: string;
    callback: (data: Token) => void;
    error_callback: () => void;
  }) => { requestAccessToken: () => void };
};
type Person = { title: string; channelId: string; thumbnails?: YouTubeThumbnails };
type Row = {
  id: string;
  snippet: Person & { resourceId?: { channelId: string } };
  subscriberSnippet?: Person;
};
type Page = { items: Row[]; nextPageToken?: string };
type Report = { rows?: [string, number, number, number, number][] };
const publicApi = 'https://www.googleapis.com/youtube/v3/';
async function googleRead<T>(url: string, token: string, signal: AbortSignal) {
  const response = await fetch(url, { signal, headers: { Authorization: 'Bearer ' + token } });
  if (!response.ok)
    throw new Error(
      response.status === 401
        ? 'Access expired. Reconnect YouTube.'
        : 'YouTube could not share this report. Check permissions and API access.',
    );
  return response.json() as Promise<T>;
}
function useReport<T>(url: string, token: string) {
  const [data, save] = useState<T>();
  const [error, fail] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    save(undefined);
    fail('');
    googleRead<T>(url, token, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) save(result);
      })
      .catch((e) => {
        if (!controller.signal.aborted) fail(e.message);
      });
    return () => controller.abort();
  }, [url, token]);
  return { data, error };
}
function People({ token }: { token: string }) {
  const [mine, setMine] = useState(true);
  const [stack, set] = useState(['']);
  const params = new URLSearchParams({
    part: mine ? 'snippet' : 'subscriberSnippet',
    maxResults: '50',
    [mine ? 'mine' : 'mySubscribers']: 'true',
  });
  if (stack.length > 1) params.set('pageToken', stack.at(-1)!);
  const { data, error } = useReport<Page>(publicApi + 'subscriptions?' + params, token);
  const people = data?.items?.flatMap((item) => {
    const p = mine
      ? { ...item.snippet, channelId: item.snippet?.resourceId?.channelId }
      : item.subscriberSnippet;
    return p?.channelId ? [p] : [];
  });
  return (
    <section className="xp-box">
      <div className="xp-tabs">
        {[true, false].map((v) => (
          <button
            key={String(v)}
            aria-pressed={mine === v}
            onClick={() => {
              setMine(v);
              set(['']);
            }}
          >
            {v ? 'Subscriptions' : 'Public subscribers'}
          </button>
        ))}
      </div>
      {!mine && (
        <p>
          YouTube shares up to 1,000 subscribers with public subscriptions. Private accounts are excluded.
        </p>
      )}
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <Status />
      ) : !people?.length ? (
        <p>No channels to display.</p>
      ) : (
        <div className="xp-grid">
          {people.map((p) => (
            <Link key={p.channelId} className="xp-identity" to={'/channel/' + p.channelId}>
              <Portrait title={p.title} url={thumb(p.thumbnails)} />
              <b>{p.title}</b>
            </Link>
          ))}
        </div>
      )}
      <Pager next={data?.nextPageToken ?? null} stack={stack} set={set} />
    </section>
  );
}
function Analytics({ token, videoId }: { token: string; videoId?: string }) {
  const [days, setDays] = useState(28);
  const [metric, setMetric] = useState(1);
  const iso = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  const params = new URLSearchParams({
    ids: 'channel==MINE',
    startDate: iso(days),
    endDate: iso(1),
    metrics: 'views,subscribersGained,subscribersLost,estimatedMinutesWatched',
    dimensions: 'day',
    sort: 'day',
  });
  if (videoId) params.set('filters', 'video==' + videoId);
  const { data, error } = useReport<Report>(
    'https://youtubeanalytics.googleapis.com/v2/reports?' + params,
    token,
  );
  const labels = ['Views', 'Subscribers gained', 'Subscribers lost', 'Watch time (minutes)'];
  return (
    <div className="xp-box">
      <div className="xp-row">
        <h2>{videoId ? 'Video' : 'Channel'} analytics</h2>
        <select aria-label="Period" value={days} onChange={(e) => setDays(+e.target.value)}>
          {[7, 28, 90, 365].map((n) => (
            <option key={n} value={n}>
              Last {n} days
            </option>
          ))}
        </select>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <Status />
      ) : (
        <>
          <div className="xp-tags">
            {labels.map((l, i) => (
              <button key={l} aria-pressed={metric === i + 1} onClick={() => setMetric(i + 1)}>
                {l}
              </button>
            ))}
          </div>
          <Chart
            label={labels[metric - 1]}
            points={(data.rows ?? []).map((row) => ({ label: row[0], value: Number(row[metric]) }))}
          />
        </>
      )}
    </div>
  );
}
function Reports({ token }: { token: string }) {
  const { data, error } = useReport<Page>(publicApi + 'channels?mine=true&part=snippet', token);
  const { update } = useSession();
  useEffect(() => {
    if (data?.items?.[0]) update({ token, channelId: data.items[0].id });
  }, [data, token, update]);
  return (
    <>
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        data?.items?.map((c) => (
          <Link className="xp-box xp-identity" to={'/channel/' + c.id} key={c.id}>
            <Portrait title={c.snippet.title} url={thumb(c.snippet.thumbnails)} />
            <div>
              <h2>{c.snippet.title}</h2>
              <p>Open channel and videos →</p>
            </div>
          </Link>
        ))
      )}
      <Analytics token={token} />
      <People token={token} />
    </>
  );
}
export default function Owner() {
  const user = useAppSelector((s) => s.auth.user);
  const { data } = authApi.useGoogleConfigQuery();
  const id = data?.data.clientId;
  const { token, update } = useSession();
  const [error, fail] = useState('');
  const [ready, setReady] = useState(false);
  const client = useRef<ReturnType<OAuth['initTokenClient']> | null>(null);
  useEffect(() => {
    if (!id || !user) return;
    let active = true;
    const script = document.createElement('script');
    const failed = () => {
      if (active) fail('YouTube permission was unavailable. Please retry.');
    };
    const init = () => {
      if (!active || !window.google?.accounts.oauth2) return;
      client.current = window.google.accounts.oauth2.initTokenClient({
        client_id: id,
        scope:
          'https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly',
        callback: (r) => {
          if (active && r.access_token) update({ token: r.access_token, channelId: '' });
          else failed();
        },
        error_callback: failed,
      });
      setReady(true);
    };
    if (window.google?.accounts.oauth2) init();
    else {
      script.src = 'https://accounts.google.com/gsi/client';
      script.onload = init;
      script.onerror = failed;
      document.head.append(script);
    }
    return () => {
      active = false;
      script.remove();
    };
  }, [user?.id, id]);
  return (
    <>
      <div className="xp-intro">
        <div>
          <h1>My YouTube</h1>
          <p>See your channel, public subscribers, subscriptions and daily growth.</p>
        </div>
        {!user ? (
          <Login />
        ) : (
          <button
            className="xp-btn primary"
            disabled={!ready}
            onClick={() => {
              fail('');
              client.current?.requestAccessToken();
            }}
          >
            {token ? 'Reconnect YouTube' : 'Connect YouTube'}
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {user && data && !id && <p>Google sign-in requires a web client ID on the server.</p>}
      {token && user ? (
        <>
          <button className="xp-back" onClick={() => update({ token: '', channelId: '' })}>
            Close private reports
          </button>
          <Reports token={token} />
        </>
      ) : (
        <div className="xp-box">
          <h2>Read-only access</h2>
          <p>
            Choose the Google account that owns your YouTube channel. Access stays in memory until you close
            the reports, leave the studio or refresh the page. You can also{' '}
            <Link to="/">browse public channels</Link> without signing in.
          </p>
        </div>
      )}
    </>
  );
}
