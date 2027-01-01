import { useState, type ReactNode } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useStudio } from '../services/studioApi';
import { explorer } from './api';
import { VideoCard } from './ChannelPage';
import { AnalysisPanel } from './VideoPage';
import { PeopleList, useSession } from './Owner';
import { SaveButton, type Account } from './SaveButton';
import { LoadMore, unique } from './LoadMore';
import { count, Icon, Portrait, Status, thumb } from './UI';

const channelPattern = /^UC[\w-]{22}$/;
const videoPattern = /^[\w-]{11}$/;
const uploadsLink = (id: string) => '/studio?channel=' + id;
export function publicSource(params: URLSearchParams) {
  return ['watch', 'channel', 'find', 'subscriptions'].some((key) => params.has(key));
}

function resolve(input: string): Record<string, string> | null {
  const value = input.trim();
  if (channelPattern.test(value)) return { channel: value };
  if (!/^(?:https?:\/\/|(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\/)/i.test(value))
    return value && value.length <= 180 ? { find: value } : null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value);
    const host = url.hostname.replace(/^(www|m|music)\./, '');
    const [kind, id] = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    if (host === 'youtu.be') return videoPattern.test(kind) ? { watch: kind } : null;
    if (host !== 'youtube.com') return null;
    if (kind === 'channel' && channelPattern.test(id)) return { channel: id };
    if (kind?.startsWith('@') && kind.length <= 180) return { find: kind };
    const video =
      kind === 'watch' ? url.searchParams.get('v') : ['shorts', 'live', 'embed'].includes(kind) ? id : null;
    return video && videoPattern.test(video) ? { watch: video } : null;
  } catch {
    return null;
  }
}
function Options({ ids }: { ids: string[] }) {
  const q = useStudio<{ id: string; title: string }[]>(
    ids.length ? 'explore/channel-options?ids=' + ids.join(',') : '',
  );
  if (!ids.length) return null;
  if (q.failed) return <option disabled>Saved channels unavailable</option>;
  if (!q.data) return <option disabled>Loading saved channels…</option>;
  return q.data.map((c) => (
    <option key={c.id} value={c.id}>
      {c.title}
    </option>
  ));
}

export function AudienceSource({ children, primary }: { children: ReactNode; primary?: string }) {
  const [params, select] = useSearchParams();
  const channel = params.get('channel') || '';
  const video = params.get('watch') || '';
  const find = params.get('find') || '';
  const subscriptions = params.has('subscriptions');
  const { token } = useSession();
  const { data } = useStudio<Account>('account');
  const saved = data?.saved?.filter((id) => channelPattern.test(id)) ?? [];
  const [input, change] = useState('');
  const [invalid, fail] = useState(false);
  const source = publicSource(params);
  const value = subscriptions
    ? 'subscriptions'
    : channel && saved.includes(channel)
      ? channel
      : source
        ? 'public'
        : 'primary';
  return (
    <>
      <section className="source-bar" aria-label="Audience source">
        <select
          aria-label="Switch channel"
          value={value}
          onChange={(e) => {
            const key = e.target.value;
            fail(false);
            change('');
            select(
              key === 'primary'
                ? { source: 'primary' }
                : key === 'subscriptions'
                  ? { subscriptions: '1' }
                  : { channel: key },
            );
          }}
        >
          <option value="primary">{primary || 'Connect channel'}</option>
          <option value="subscriptions">My subscriptions</option>
          {value === 'public' && (
            <option value="public" disabled>
              Public YouTube
            </option>
          )}
          {saved.length > 0 && (
            <optgroup label="Saved channels">
              <Options ids={saved.slice(0, 50)} />
              <Options ids={saved.slice(50)} />
            </optgroup>
          )}
        </select>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const target = resolve(input);
            fail(!target);
            if (target) {
              select(target);
              change('');
            }
          }}
        >
          <Icon name="search" />
          <input
            aria-label="Find a public channel or video"
            placeholder="Channel name, @handle or YouTube link"
            type="search"
            maxLength={2048}
            required
            value={input}
            onChange={(e) => {
              fail(false);
              change(e.target.value);
            }}
          />
          <button className="xp-btn primary" disabled={!input.trim()}>
            Open <Icon name="arrow" />
          </button>
        </form>
      </section>
      {invalid && <p role="alert">Enter a YouTube video link, channel name or @handle.</p>}
      {source && (
        <Link className="xp-back source-back" to="/">
          <Icon name="back" />
          Browse Discover
        </Link>
      )}
      {!source ? (
        children
      ) : videoPattern.test(video) ? (
        <VideoResearch key={video} id={video} />
      ) : channelPattern.test(channel) ? (
        <PublicUploads key={channel} id={channel} />
      ) : subscriptions ? (
        <section>
          <h2>My subscriptions</h2>
          {token ? (
            <PeopleList mine token={token} studio />
          ) : (
            <p>
              <Link to="/mine">Connect My YouTube</Link> to browse your subscriptions, then return here.
            </p>
          )}
        </section>
      ) : find && find.length <= 180 ? (
        <Matches key={find} term={find} />
      ) : (
        <p role="alert">Invalid YouTube reference. Try a new search.</p>
      )}
    </>
  );
}

function Matches({ term }: { term: string }) {
  const query = explorer.useDiscoveryInfiniteQuery(term);
  if (!query.currentData) return <Status shape="channels" error={query.error} retry={query.refetch} />;
  const matches = unique(query.currentData.pages.flatMap((p) => p.data));
  if (matches.length === 1 && term.startsWith('@'))
    return <Navigate replace to={uploadsLink(matches[0].id)} />;
  return (
    <>
      <h2>Channels matching “{term}”</h2>
      {!matches.length && <p>No public channels found. Try the channel’s @handle.</p>}
      <div className="xp-grid source-grid">
        {matches.map((c) => (
          <Link className="xp-identity" to={uploadsLink(c.id)} key={c.id}>
            <Portrait title={c.snippet.title} url={thumb(c.snippet.thumbnails)} />
            <div>
              <strong>{c.snippet.title}</strong>
              <p>{count(c.statistics.videoCount)} videos</p>
            </div>
          </Link>
        ))}
      </div>
      {(query.hasNextPage || query.isFetchNextPageError) && (
        <LoadMore
          label="channels"
          count={matches.length}
          busy={query.isFetching}
          failed={query.isFetchNextPageError}
          load={() => void query.fetchNextPage()}
        />
      )}
    </>
  );
}

function PublicUploads({ id }: { id: string }) {
  const [sort, setSort] = useState('latest');
  const account = useStudio<Account>('account');
  const profile = explorer.usePublicChannelQuery(id);
  const query = explorer.useUploadsInfiniteQuery({ id, sort });
  const c = profile.currentData?.data.channel;
  const videos = unique(query.currentData?.pages.flatMap((p) => p.data.videos) ?? []);
  if (!c) return <Status error={profile.error} retry={profile.refetch} />;
  return (
    <>
      <div className="xp-row source-head">
        <div className="xp-identity">
          <Portrait title={c.snippet.title} url={thumb(c.snippet.thumbnails)} />
          <div>
            <h2>{c.snippet.title}</h2>
            <p>
              {count(c.statistics.videoCount)} uploads
              {c.statistics.subscriberCount !== null &&
                ' · ' + count(c.statistics.subscriberCount) + ' subscribers'}
            </p>
          </div>
        </div>
        <div className="xp-actions">
          <SaveButton id={id} kind="channel" />
          <select aria-label="Sort public videos" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="latest">Newest</option>
            <option value="top">Top videos</option>
          </select>
        </div>
      </div>
      <p>
        Choose a video to analyze its audience.{' '}
        {!account.data?.saved?.includes(id) && 'Save the channel to add it to the switcher.'}
      </p>
      {!query.currentData ? (
        <Status shape="videos" error={query.error} retry={query.refetch} />
      ) : !videos.length ? (
        <p>No public videos available.</p>
      ) : (
        <div className="xp-grid source-grid">
          {videos.map((v) => (
            <VideoCard key={v.id} video={v} to={'/studio?watch=' + v.id} />
          ))}
        </div>
      )}
      {(query.hasNextPage || query.isFetchNextPageError) && (
        <LoadMore
          label="videos"
          count={videos.length}
          busy={query.isFetching}
          failed={query.isFetchNextPageError}
          load={() => void query.fetchNextPage()}
        />
      )}
    </>
  );
}
function VideoResearch({ id }: { id: string }) {
  const q = explorer.usePublicVideoQuery(id);
  const v = q.currentData?.data;
  if (!v) return <Status shape="video" error={q.error} retry={q.refetch} />;
  return (
    <>
      <div className="flow-video">
        {thumb(v.snippet.thumbnails) && <img alt="" src={thumb(v.snippet.thumbnails)} />}
        <div>
          <h2>{v.snippet.title}</h2>
          <Link className="xp-back" to={uploadsLink(v.snippet.channelId)}>
            {v.snippet.channelTitle} <Icon name="arrow" />
          </Link>
        </div>
        <SaveButton id={id} kind="video" />
      </div>
      <AnalysisPanel key={id} id={id} studio />
    </>
  );
}
