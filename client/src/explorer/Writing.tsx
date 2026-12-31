import { defaultBrief, Direction, durations } from './Brief';
import { useState } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import { useStudio } from '../services/studioApi';
import { useAppSelector } from '../store/hooks';
import { Editor, Style } from './Editor';
import { date, Icon, Login } from './UI';
import './forms.css';

type Draft = { _id: string; title: string; updatedAt: string; duration?: keyof typeof durations };
export function Composer({
  videoId,
  picks,
}: {
  videoId?: string;
  picks?: { id: string; page: string; text: string }[];
}) {
  const ids = picks?.map((p) => p.id);
  const pages = picks?.map((p) => p.page);
  const user = useAppSelector((s) => s.auth.user);
  const resume = useLocation().state?.resume;
  const [topic, setTopic] = useState(resume?.topic ?? '');
  const [brief, setBrief] = useState<typeof defaultBrief>(resume?.brief ?? defaultBrief);
  const [length, setLength] = useState(resume?.length ?? 'medium');
  const { act, busy, status, output } = useStudio<never>('');
  const [regenerate, setRegenerate] = useState(false);
  return (
    <form
      className="xp-compose"
      onSubmit={(e) => {
        e.preventDefault();
        if (user)
          void act('explore/scripts', 'POST', { topic, brief, length, videoId, pages, ids, regenerate });
      }}
    >
      {!videoId && (
        <label>
          Video topic
          <textarea
            rows={3}
            required
            maxLength={350}
            placeholder="What should viewers learn or experience?"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          />
        </label>
      )}
      <Direction
        brief={brief}
        change={setBrief}
        length={length}
        setLength={setLength}
        suggest={!videoId && !topic.trim() ? setTopic : undefined}
      />
      <p>Includes narration, alternative hooks and titles, a shot list and publishing copy.</p>
      {user ? (
        <>
          <label>
            <input type="checkbox" checked={regenerate} onChange={(e) => setRegenerate(e.target.checked)} />{' '}
            Write a fresh version
          </label>
          <button
            className="xp-btn primary"
            disabled={busy || (!!videoId && !ids?.length) || (!videoId && !topic.trim())}
          >
            <Icon name="spark" />
            {busy ? 'Working…' : videoId ? 'Generate follow-up' : 'Generate script'}
          </button>
          {status}
          {output.scriptId && (
            <Link className="xp-back" to={'/scripts/' + output.scriptId}>
              Open saved script <Icon name="arrow" />
            </Link>
          )}
        </>
      ) : (
        <Login label="Sign in to generate" resume={{ topic, brief, length, videoId, picks }} />
      )}
    </form>
  );
}
export default function Writing() {
  const { id } = useParams();
  const [query, filter] = useState('');
  const user = useAppSelector((s) => s.auth.user);
  const { data, status } = useStudio<Draft[]>(user ? 'scripts' : '');
  return (
    <>
      <div className="xp-intro">
        <div>
          <h1>Scripts</h1>
          <p>
            Start from a topic or select audience requests on any <Link to="/">video</Link>.
          </p>
        </div>
        {id && (
          <Link className="xp-btn" to="/scripts">
            <Icon name="plus" />
            New script
          </Link>
        )}
      </div>
      <div className="xp-columns">
        <div>
          {id && user ? (
            <div className="studio">
              <Editor key={id} id={id} />
            </div>
          ) : (
            <div className="xp-box">
              <h2>New video</h2>
              <Composer />
            </div>
          )}
          {user && (
            <div className="studio xp-box">
              <Style />
            </div>
          )}
        </div>
        <aside className="xp-box">
          <h2>Draft library</h2>
          {user ? status : <p>Sign in to save, edit and review scripts.</p>}
          {data && !data.length && <p>Generated scripts will appear here.</p>}
          {data && data.length > 0 && (
            <input
              type="search"
              className="xp-input"
              aria-label="Search drafts"
              placeholder="Search drafts"
              value={query}
              onChange={(e) => filter(e.target.value)}
            />
          )}
          {data
            ?.filter((d) => d.title.toLowerCase().includes(query.trim().toLowerCase()))
            .map((d) => (
              <Link
                className={d._id === id ? 'xp-draft active' : 'xp-draft'}
                key={d._id}
                to={'/scripts/' + d._id}
              >
                {d.title}
                <small>
                  {d.duration && durations[d.duration] + ' · '}
                  {date(d.updatedAt)}
                </small>
              </Link>
            ))}
        </aside>
      </div>
    </>
  );
}
