import { AccountPreferences, discoveryDefaults, usePreferences } from './Preferences';
import { useScrollTo } from './ScrollMotion';
import { useCopy } from './ScriptLanguage';
import { IdeaShelf } from './Ideas';
import { Following } from './Following';
import { BackToTop } from './BackToTop';
import { Skeleton } from './Skeleton';
import { ThemeToggle } from './Theme';
import { Comparison, CompareButton } from './Compare';
import { LoadMore, unique } from './LoadMore';
import { VideoCard } from './ChannelPage';
import Brand from '../components/Brand';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../store/hooks';
import { explorer } from './api';
import { ChannelCard, Icon, Login, Status } from './UI';
import './explorer.css';

export function Explorer() {
  const { t } = useCopy();
  const { pathname } = useLocation();
  const user = useAppSelector((s) => s.auth.user);
  const [session, update] = useState({ token: '', channelId: '' });
  useEffect(() => {
    update({ token: '', channelId: '' });
  }, [user?.id]);
  return (
    <div className="xp">
      <header>
        <div className="xp-shell xp-head">
          <Brand />
          <nav>
            <NavLink end to="/">
              <Icon name="discover" />
              Discover
            </NavLink>
            {user && (
              <NavLink to="/studio">
                <Icon name="graph" />
                Studio
              </NavLink>
            )}
            {user && (
              <NavLink to="/mine">
                <Icon name="channel" />
                My YouTube
              </NavLink>
            )}
            <NavLink to="/scripts">
              <Icon name="script" />
              {t('Scripts')}
            </NavLink>
            {user && (
              <NavLink to="/saved">
                <Icon name="bookmark" />
                Saved
              </NavLink>
            )}
          </nav>
          <div className="xp-account">
            <ThemeToggle />
            {user ? (
              <Link className="xp-btn" to="/profile">
                <span aria-hidden="true" className="xp-initial">
                  {Array.from(user.name)[0]}
                </span>{' '}
                Profile
              </Link>
            ) : (
              <Login />
            )}
          </div>
        </div>
      </header>
      <AccountPreferences key={user?.id}>
        <Comparison>
          <main className="xp-shell" key={pathname}>
            <Outlet context={{ ...session, update }} />
          </main>
        </Comparison>
      </AccountPreferences>
      <BackToTop />
      <footer className="xp-shell xp-row">
        <span>CreatorPilot · Data from YouTube</span>
        <div>
          <Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link>
        </div>
      </footer>
    </div>
  );
}
function shuffled<T>(list: T[]) {
  const copy = [...list];
  for (let n = copy.length - 1; n > 0; n--) {
    const idx = Math.floor(Math.random() * (n + 1));
    [copy[n], copy[idx]] = [copy[idx], copy[n]];
  }
  return copy;
}
export function Discover() {
  const scrollTo = useScrollTo();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const [input, setInput] = useState(q);
  useEffect(() => setInput(q), [q]);
  const navigate = useNavigate();
  const direct = /^(?:@|UC[\w-]{22}$|(?:https?:\/\/)?(?:www\.)?youtube\.com\/)/i.test(q);
  const channels = direct || params.get('tab') === 'channels';
  const prefs = usePreferences();
  const defaults = prefs.discovery ?? discoveryDefaults;
  const [lengthOverride, setLength] = useState<string>();
  const length = lengthOverride ?? (q ? 'any' : defaults.duration);
  const channelResult = explorer.useDiscoveryInfiniteQuery(q, { skip: !channels });
  const feed = explorer.useFeedInfiniteQuery(q, { skip: channels });
  const result = channels ? channelResult : feed;
  const [sortOverride, setSort] = useState<string>();
  const sort = sortOverride ?? (q ? 'random' : defaults.sort);
  const [order, shuffle] = useState(() => shuffled(Array.from({ length: 50 }, (_, i) => i)));
  const [limit, more] = useState(8);
  useEffect(() => more(8), [q, channels, sort, length]);
  const cards = unique(
    (channelResult.currentData?.pages ?? []).flatMap(({ data }) =>
      q ? data : order.flatMap((i) => data[i] ?? []),
    ),
  );
  // Sort each incoming batch independently so new pages never move cards above the viewport.
  const videos = unique(
    (feed.currentData?.pages ?? []).flatMap(({ data }) => {
      const batch = q ? [...data] : order.flatMap((i) => data[i] ?? []);
      if (sort === 'comments')
        batch.sort((a, b) => (b.statistics.commentCount ?? -1) - (a.statistics.commentCount ?? -1));
      if (sort === 'views')
        batch.sort((a, b) => (b.statistics.viewCount ?? -1) - (a.statistics.viewCount ?? -1));
      if (sort === 'latest') batch.sort((a, b) => b.snippet.publishedAt.localeCompare(a.snippet.publishedAt));
      return batch;
    }),
  ).filter((v) => {
    const seconds = v.contentDetails.durationSeconds;
    return (
      length === 'any' ||
      (!!seconds &&
        (length === 'short'
          ? seconds < 240
          : length === 'medium'
            ? seconds >= 240 && seconds < 1200
            : seconds >= 1200))
    );
  });
  const videoCards = (start: number, end: number) =>
    videos.slice(start, end).map((v) => (
      <article className="xp-feed" key={v.id}>
        <VideoCard video={v} />
        <div className="xp-meta">
          <Link className="xp-by" to={'/channel/' + v.snippet.channelId}>
            {v.snippet.channelTitle} <Icon name="up" />
          </Link>
          <CompareButton video={v} />
        </div>
      </article>
    ));
  const signedIn = useAppSelector((s) => !!s.auth.user);
  if (!q && prefs.loading) return <Skeleton shape="videos" />;
  const home = !q && !channels && signedIn && defaults.subscriptions;
  const total = channels ? cards.length : videos.length;
  return (
    <>
      <div className="xp-intro">
        <div>
          <h1>Discover</h1>
          <p>
            Find videos, compare results and plan your next script.{' '}
            {home && (
              <a
                href="#subscriptions"
                onClick={(e) => {
                  if (e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) return;
                  const section = document.getElementById('subscriptions');
                  if (!section) return;
                  e.preventDefault();
                  section.focus({ preventScroll: true });
                  scrollTo(section);
                }}
              >
                Your subscriptions ↓
              </a>
            )}
          </p>
        </div>
        <form
          className="xp-search"
          onSubmit={(e) => {
            e.preventDefault();
            const value = input.trim();
            const video = value.match(
              /^(?:https?:\/\/)?(?:(?:www\.)?youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/,
            );
            if (video) {
              navigate('/video/' + video[1]);
              return;
            }
            more(8);
            setSort(undefined);
            setLength(undefined);
            setParams(value ? { q: value, ...(channels && !direct ? { tab: 'channels' } : {}) } : {});
          }}
        >
          <Icon name="search" />
          <input
            aria-label="Search YouTube"
            maxLength={180}
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={channels ? 'Channel, @handle or YouTube link' : 'Video topic, @handle or link'}
          />
          <button aria-label="Search">
            <Icon name="arrow" />
          </button>
        </form>
      </div>
      {!q && defaults.ideas && <IdeaShelf />}
      {q && (
        <div className="xp-row xp-results">
          <h2>Results for “{q}”</h2>
          <button
            className="xp-back"
            onClick={() => {
              setParams({});
              setInput('');
              setLength(undefined);
              setSort(undefined);
            }}
          >
            Clear search
          </button>
        </div>
      )}
      <div className="xp-row xp-section xp-filters">
        {!direct && (
          <div className="xp-tabs">
            {['Videos', 'Channels'].map((t, i) => (
              <button
                key={t}
                aria-pressed={channels === !!i}
                onClick={() => {
                  more(8);
                  setParams({ ...(q ? { q } : {}), ...(i ? { tab: 'channels' } : {}) });
                }}
              >
                {t}
              </button>
            ))}
          </div>
        )}
        <div className="xp-tools">
          {!channels && (
            <>
              <select
                aria-label="Duration"
                value={length}
                onChange={(e) => {
                  setLength(e.target.value);
                  more(8);
                }}
              >
                <option value="any">Any length</option>
                <option value="short">Under 4 min</option>
                <option value="medium">4–20 min</option>
                <option value="long">20+ min</option>
              </select>
              <select aria-label="Sort videos" value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="random">{q ? 'Relevance' : 'Random'}</option>
                <option value="views">Most viewed</option>
                <option value="comments">Most discussed</option>
                <option value="latest">Newest</option>
              </select>
            </>
          )}
          {!q && (
            <button
              className="xp-btn"
              disabled={total < 2}
              onClick={() => {
                setSort('random');
                shuffle(shuffled(order));
                more(8);
              }}
            >
              <Icon name="shuffle" />
              Shuffle
            </button>
          )}
        </div>
      </div>
      {result.error && !result.currentData ? (
        <Status error={result.error} retry={result.refetch} />
      ) : result.isFetching && !result.currentData ? (
        <Skeleton shape={channels ? 'channels' : 'videos'} />
      ) : total ? (
        <div className="xp-grid">
          {channels
            ? cards.slice(0, limit).map((c) => <ChannelCard key={c.id} item={c} />)
            : videoCards(0, home ? Math.min(8, limit) : limit)}
        </div>
      ) : (
        <p className="xp-note">
          No results found.{' '}
          {length !== 'any' && !channels ? (
            <button onClick={() => setLength('any')}>Reset duration</button>
          ) : (
            'Try another search.'
          )}
        </p>
      )}
      {home && <Following />}
      {home && limit > 8 && <div className="xp-grid">{videoCards(8, limit)}</div>}
      {(total > limit || result.hasNextPage || result.isFetchNextPageError) && (
        <LoadMore
          key={JSON.stringify([q, channels, length, sort, order])}
          label={channels ? 'channels' : 'videos'}
          count={Math.min(total, limit)}
          busy={result.isFetching}
          failed={result.isFetchNextPageError}
          load={() => {
            if (total > limit) more(limit + 8);
            else {
              more(total + 8);
              void result.fetchNextPage();
            }
          }}
        />
      )}
    </>
  );
}
