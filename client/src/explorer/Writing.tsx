import { Progress } from './Workflow';
import { usePreferences } from './Preferences';
import { Skeleton } from './Skeleton';
import { useCopy, LanguagePicker } from './ScriptLanguage';
import { defaultBrief, useBrief, useDuration, Direction, durations } from './Brief';
import { useState } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import { useStudio } from '../services/studioApi';
import { useAppSelector } from '../store/hooks';
import { Editor, Style } from './Editor';
import { date, Icon, Login } from './UI';
import './forms.css';

type Draft = {
  ideaId?: string;
  _id: string;
  title: string;
  updatedAt: string;
  duration?: keyof typeof durations;
};
export function Composer({
  videoId,
  picks,
}: {
  videoId?: string;
  picks?: { id: string; page: string; text: string }[];
}) {
  const { t, lang } = useCopy();
  const ids = picks?.map((p) => p.id);
  const pages = picks?.map((p) => p.page);
  const user = useAppSelector((s) => s.auth.user);
  const resume = useLocation().state?.resume;
  const [topic, setTopic] = useState(resume?.topic ?? '');
  const [brief, setBrief] = useBrief(defaultBrief, resume?.brief);
  const [length, setLength] = useDuration('medium', resume?.length);
  const { act, busy, status, output } = useStudio<never>('');
  const [regenerate, setRegenerate] = useState(false);
  if (usePreferences().loading) return <Skeleton />;
  return (
    <form
      className="xp-compose"
      lang={lang}
      onSubmit={(e) => {
        e.preventDefault();
        if (user)
          void act('explore/scripts', 'POST', { topic, brief, length, videoId, pages, ids, regenerate });
      }}
    >
      {!videoId && (
        <label>
          {t('Video topic')}
          <textarea
            rows={3}
            required
            maxLength={350}
            placeholder={t('What should viewers learn or experience?')}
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
      <p>{t('Includes narration, alternative hooks and titles, a shot list and publishing copy.')}</p>
      {user ? (
        <>
          <label>
            <input type="checkbox" checked={regenerate} onChange={(e) => setRegenerate(e.target.checked)} />{' '}
            {t('Write a fresh version')}
          </label>
          <button
            className="xp-btn primary"
            disabled={busy || (!!videoId && !ids?.length) || (!videoId && !topic.trim())}
          >
            <Icon name="script" />
            {t(busy ? 'Working…' : videoId ? 'Generate follow-up' : 'Generate script')}
          </button>
          {status}
          {output.scriptId && (
            <Link className="xp-back" to={'/scripts/' + output.scriptId}>
              {t('Open saved script')} <Icon name="arrow" />
            </Link>
          )}
        </>
      ) : (
        <Login label={t('Sign in to generate')} resume={{ topic, brief, length, videoId, picks }} />
      )}
    </form>
  );
}
export default function Writing() {
  const { t, lang } = useCopy();
  const { id } = useParams();
  const [query, filter] = useState('');
  const user = useAppSelector((s) => s.auth.user);
  const { data, status } = useStudio<Draft[]>(user ? 'scripts' : '');
  const results = data?.filter((d) => d.title.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <div className="xp-intro" lang={lang}>
        <div>
          <h1>{t('Scripts')}</h1>
          <p>
            {id && user ? (
              t('Review your draft and rehearse with the teleprompter.')
            ) : (
              <>
                {t('Start from a topic or select audience requests on any')} <Link to="/">{t('video')}</Link>.
              </>
            )}
          </p>
        </div>
        <div className="xp-actions">
          <LanguagePicker />{' '}
          {id && (
            <Link className="xp-btn" to="/scripts">
              <Icon name="plus" />
              {t('New script')}
            </Link>
          )}
        </div>
      </div>
      {id && data?.find((d) => d._id === id)?.ideaId && <Progress step={6} />}
      <div className="xp-columns xp-writing" lang={lang}>
        <div>
          {id && user ? (
            <div className="studio">
              <Editor key={id} id={id} />
            </div>
          ) : (
            <div className="xp-box">
              <h2>{t('New video')}</h2>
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
          <div className="xp-row">
            <h2>{t('Draft library')}</h2>
            {data && <span>{data.length}</span>}
          </div>
          {user ? status : <p>{t('Sign in to save, edit and review scripts.')}</p>}
          {data && !data.length && <p>{t('Generated scripts will appear here.')}</p>}
          {data && data.length > 0 && (
            <input
              type="search"
              className="xp-input"
              aria-label={t('Search drafts')}
              placeholder={t('Search drafts')}
              value={query}
              onChange={(e) => filter(e.target.value)}
            />
          )}
          {data?.length && !results?.length ? <p>{t('No matching drafts.')}</p> : null}
          {results?.map((d) => (
            <Link
              className={d._id === id ? 'xp-draft active' : 'xp-draft'}
              key={d._id}
              to={'/scripts/' + d._id}
            >
              {d.title}
              <small>
                {d.duration && t(durations[d.duration]) + ' · '}
                {date(d.updatedAt)}
              </small>
            </Link>
          ))}
        </aside>
      </div>
    </>
  );
}
