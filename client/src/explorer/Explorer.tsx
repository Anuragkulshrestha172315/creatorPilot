import { VideoCard } from './ChannelPage';
import Brand from '../components/Brand';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../store/hooks';
import { explorer } from './api';
import { ChannelCard, Icon, Login, Status } from './UI';
import './explorer.css';

export function Explorer() {
  const { pathname } = useLocation();
  const user = useAppSelector((s) => s.auth.user);
  const [session, update] = useState({ token: '', channelId: '' });
  useEffect(() => {
    update({ token: '', channelId: '' });
  }, [user?.id]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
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
              <NavLink to="/mine">
                <Icon name="channel" />
                My YouTube
              </NavLink>
            )}
            <NavLink to="/scripts">
              <Icon name="script" />
              Scripts
            </NavLink>
            {user && (
              <NavLink to="/saved">
                <Icon name="bookmark" />
                Saved
              </NavLink>
            )}
          </nav>
          {user ? (
            <Link className="xp-btn" to="/profile">
              <span aria-hidden="true" className="xp-avatar">{Array.from(user.name)[0]}</span> Profile
            </Link>
          ) : (
            <Login />
          )}
        </div>
      </header>
      <main className="xp-shell" key={pathname}>
        <Outlet context={{ ...session, update }} />
      </main>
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
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const [input, setInput] = useState(q);
  useEffect(() => setInput(q), [q]);
  const navigate = useNavigate();
  const channels = !!q || params.get('tab') === 'channels';
  const channelResult = explorer.useDiscoveryQuery(q, { skip: !channels });
  const feed = explorer.useFeedQuery(undefined, { skip: channels });
  const result = channels ? channelResult : feed;
  const [sort, setSort] = useState('random');
  const [order, shuffle] = useState(() => shuffled(Array.from({ length: 50 }, (_, i) => i)));
  const [limit, more] = useState(9);
  const rows = channelResult.currentData?.data ?? [];
  const cards = q ? rows : order.flatMap((i) => rows[i] ?? []);
  const videos = order.flatMap((i) => feed.currentData?.data[i] ?? []);
  if (sort === 'views') videos.sort((a, b) => (b.statistics.viewCount ?? 0) - (a.statistics.viewCount ?? 0));
  if (sort === 'latest') videos.sort((a, b) => b.snippet.publishedAt.localeCompare(a.snippet.publishedAt));
  const total = channels ? cards.length : videos.length;
  return (
    <>
      <div className="xp-intro">
        <div>
          <h1>Discover</h1>
          <p>Explore popular videos, their creators and what viewers want next.</p>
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
            more(9);
            setParams(value ? { q: value } : {});
          }}
        >
          <Icon name="search" />
          <input
            aria-label="Search YouTube"
            maxLength={180}
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Channel, @handle or YouTube link"
          />
          <button aria-label="Search">
            <Icon name="arrow" />
          </button>
        </form>
      </div>
      <div className="xp-row xp-section">
        <h2>
          {q ? (
            'Results for “' + q + '”'
          ) : (
            <span className="xp-tabs">
              {['Videos', 'Channels'].map((t, i) => (
                <button
                  key={t}
                  aria-pressed={channels === !!i}
                  onClick={() => {
                    more(9);
                    setParams(i ? { tab: 'channels' } : {});
                  }}
                >
                  {t}
                </button>
              ))}
            </span>
          )}
        </h2>
        {q ? (
          <button
            className="xp-btn"
            onClick={() => {
              setInput('');
              setParams({});
            }}
          >
            Clear search
          </button>
        ) : (
          <div className="xp-tools">
            {!channels && (
              <select aria-label="Sort videos" value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="random">Random</option>
                <option value="views">Most viewed</option>
                <option value="latest">Newest</option>
              </select>
            )}
            <button
              className="xp-btn"
              disabled={total < 2}
              onClick={() => {
                setSort('random');
                shuffle(shuffled(order));
                more(9);
              }}
            >
              <Icon name="shuffle" />
              Shuffle
            </button>
          </div>
        )}
      </div>
      {result.error ? (
        <Status error={result.error} retry={result.refetch} />
      ) : result.isFetching && !total ? (
        <div aria-label="Loading results" role="status" className="xp-grid">
          {Array.from({ length: 6 }, (_, i) => (
            <div className="xp-placeholder" key={i} />
          ))}
        </div>
      ) : total ? (
        <div className="xp-grid">
          {channels
            ? cards.slice(0, limit).map((c) => <ChannelCard key={c.id} item={c} />)
            : videos.slice(0, limit).map((v) => (
                <article className="xp-feed" key={v.id}>
                  <VideoCard video={v} />
                  <Link className="xp-by" to={'/channel/' + v.snippet.channelId}>
                    {v.snippet.channelTitle} <Icon name="up" />
                  </Link>
                </article>
              ))}
        </div>
      ) : (
        <p className="xp-note">No results found. Try a YouTube @handle.</p>
      )}
      {total > limit && (
        <button className="xp-btn xp-more" onClick={() => more(limit + 9)}>
          Show more {channels ? 'channels' : 'videos'}
        </button>
      )}
    </>
  );
}
