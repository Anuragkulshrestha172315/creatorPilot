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
            <NavLink to="/mine">
              <Icon name="channel" />
              My YouTube
            </NavLink>
            <NavLink to="/scripts">
              <Icon name="script" />
              Scripts
            </NavLink>
          </nav>
          {user ? (
            <Link className="xp-btn" to="/dashboard/settings">
              {user.name.split(' ')[0]} · Settings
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
          {user && (
            <>
              {' '}
              · <Link to="/dashboard">Workspace</Link>
            </>
          )}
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
  const result = explorer.useDiscoveryQuery(q);
  const [order, shuffle] = useState(() => shuffled(Array.from({ length: 50 }, (_, i) => i)));
  const [limit, more] = useState(9);
  const rows = result.currentData?.data ?? [];
  const items = q ? rows : order.flatMap((i) => rows[i] ?? []);
  return (
    <>
      <div className="xp-intro">
        <div>
          <h1>Discover channels</h1>
          <p>Explore YouTube creators, their top videos and what viewers want next.</p>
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
        <h2>{q ? 'Results for “' + q + '”' : 'Channels to explore'}</h2>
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
          <button
            className="xp-btn"
            disabled={items.length < 2}
            onClick={() => {
              shuffle(shuffled(order));
              more(9);
            }}
          >
            <Icon name="shuffle" />
            Shuffle
          </button>
        )}
      </div>
      {result.error ? (
        <Status error={result.error} retry={result.refetch} />
      ) : result.isFetching && !items.length ? (
        <div aria-label="Loading channels" role="status" className="xp-grid">
          {Array.from({ length: 6 }, (_, i) => (
            <div className="xp-placeholder" key={i} />
          ))}
        </div>
      ) : items.length ? (
        <div className="xp-grid">
          {items.slice(0, limit).map((c) => (
            <ChannelCard key={c.id} item={c} />
          ))}
        </div>
      ) : (
        <p className="xp-note">No channels found. Try a YouTube @handle.</p>
      )}
      {items.length > limit && (
        <button className="xp-btn xp-more" onClick={() => more(limit + 9)}>
          Show more channels
        </button>
      )}
    </>
  );
}
