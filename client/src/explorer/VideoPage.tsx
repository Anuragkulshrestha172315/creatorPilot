import { PublicIdeas } from './AudienceIdeas';
import { useCopy, LanguagePicker } from './ScriptLanguage';
import { LoadMore, unique } from './LoadMore';
import { useState, type ReactNode } from 'react';
import { CompareButton } from './Compare';
import { SaveButton } from './SaveButton';
import { OwnerAnalytics } from './Owner';
import { Link, useParams, useLocation } from 'react-router-dom';
import { explorer, type Analysis } from './api';
import { date, duration, full, Icon, Status } from './UI';
import { useStudio } from '../services/studioApi';
import { useAppSelector } from '../store/hooks';
import { Composer } from './Writing';

type Picked = { id: string; page: string; text: string };
function Audience({
  studio,
  batches,
  tokens,
  id,
  children,
}: {
  studio: boolean;
  batches: Analysis[];
  tokens: string[];
  id: string;
  children: (count: number) => ReactNode;
}) {
  const { t, lang } = useCopy();
  const [reviewIndex, review] = useState(0);
  const page = tokens[reviewIndex] ?? '';
  const pages = new Map<string, string>();
  const terms = new Map<string, number>();
  batches.forEach((batch, i) => {
    batch.comments.forEach((c) => {
      if (!pages.has(c.id)) pages.set(c.id, tokens[i]);
    });
    batch.topics.forEach(([topic, n]) => terms.set(topic, (terms.get(topic) ?? 0) + n));
  });
  const analysis = {
    comments: unique(batches.flatMap((b) => b.comments)),
    requests: unique(batches.flatMap((b) => b.requests)),
    topics: [...terms].sort((a, b) => b[1] - a[1]).slice(0, 10),
  };
  const [all, showAll] = useState(!analysis.requests.length);
  const resume = useLocation().state?.resume;
  const pick = (c: { id: string; text: string }): Picked => ({
    id: c.id,
    page: pages.get(c.id) ?? '',
    text: c.text.slice(0, 220),
  });
  const [picks, setPicks] = useState<Picked[]>(() =>
    resume?.videoId === id && Array.isArray(resume.picks)
      ? resume.picks.slice(0, 8)
      : analysis.requests.slice(0, 3).map(pick),
  );
  const selected = picks.map((c) => c.id);
  const [filter, search] = useState('');
  const user = useAppSelector((s) => s.auth.user);
  const { act, busy, output, status } = useStudio<never>('');
  const sources = analysis.comments.filter((c) => output.ids?.split(',').includes(c.id));
  const comments = (all ? analysis.comments : analysis.requests).filter((c) =>
    c.text.toLowerCase().includes(filter.toLowerCase()),
  );
  return (
    <>
      <div className="xp-row xp-section">
        <h2>Audience analysis</h2>
        <span>{analysis.comments.length} comments loaded</span>
      </div>
      {user && analysis.comments.length > 0 && (
        <section className="xp-box">
          <div className="xp-row">
            <h3>Video and audience review</h3>
            {batches.length > 1 && (
              <select
                aria-label="Comments to analyze"
                disabled={busy}
                value={reviewIndex}
                onChange={(e) => review(Number(e.target.value))}
              >
                {batches.map((b, i) => (
                  <option key={tokens[i]} value={i}>
                    Batch {i + 1} · {b.comments.length} comments
                  </option>
                ))}
              </select>
            )}
            <button
              className="xp-btn"
              disabled={busy}
              onClick={() =>
                act(
                  'explore/videos/' + id + '/review?page=' + encodeURIComponent(page),
                  'POST',
                  studio ? { studio: true } : undefined,
                )
              }
            >
              <Icon name="script" />
              Analyze with AI
            </button>
          </div>
          <p>Uses the title, description and one batch of up to 100 comments. Video footage is excluded.</p>
          {status}
          {(!studio || !output.ids) && output.need && (
            <p>
              <strong>Viewer needs</strong> · {output.need}
            </p>
          )}
          {!studio && output.questions && (
            <p>
              <strong>Questions</strong> · {output.questions}
            </p>
          )}
          {!studio && output.angle && (
            <p>
              <strong>Next video</strong> · {output.angle}
            </p>
          )}
          {sources.length > 0 && (
            <>
              <details>
                <summary>Supporting comments ({sources.length})</summary>
                {sources.map((c) => (
                  <blockquote key={c.id}>{c.text}</blockquote>
                ))}
              </details>
              <button
                className="xp-btn"
                onClick={() => {
                  setPicks(sources.slice(0, 8).map(pick));
                  showAll(true);
                  search('');
                }}
              >
                {t('Use these comments for the script')}
              </button>
            </>
          )}
        </section>
      )}
      {studio && <PublicIdeas videoId={id} />}
      <div className="xp-columns">
        <div className="xp-box">
          <h3>{analysis.requests.length} possible viewer requests</h3>
          <p>
            Questions and requests detected by wording, ranked by likes within each batch. Review the
            selections before writing.
          </p>
          {analysis.topics.length > 0 && (
            <div className="xp-tags">
              {analysis.topics.map(([term, n]) => (
                <button
                  key={term}
                  onClick={() => search(filter === term ? '' : term)}
                  aria-pressed={filter === term}
                >
                  {term} · {n}
                </button>
              ))}
            </div>
          )}
          <div className="xp-row">
            <div className="xp-tabs">
              <button aria-pressed={!all} onClick={() => showAll(false)}>
                Requests
              </button>
              <button aria-pressed={all} onClick={() => showAll(true)}>
                All comments
              </button>
            </div>
          </div>
          <input
            className="xp-input"
            type="search"
            aria-label="Search comments"
            placeholder="Filter comments"
            value={filter}
            onChange={(e) => search(e.target.value)}
          />
          <div className="xp-comments">
            {comments.map((c) => (
              <label key={c.id}>
                <input
                  type="checkbox"
                  checked={selected.includes(c.id)}
                  disabled={selected.length >= 8 && !selected.includes(c.id)}
                  onChange={(e) =>
                    setPicks(e.target.checked ? [...picks, pick(c)] : picks.filter((x) => x.id !== c.id))
                  }
                />
                <span>
                  <b>{c.authorDisplayName}</b>
                  <span>{c.text}</span>
                  <small>
                    {full(c.likeCount)} likes · {full(c.replyCount)} replies · {date(c.publishedAt)}
                  </small>
                </span>
              </label>
            ))}
            {!comments.length && <p>No matching comments. Try browsing all comments.</p>}
            {children(comments.length)}
          </div>
        </div>
        <aside className="xp-box" lang={lang}>
          <LanguagePicker />
          <div className="xp-row">
            <h2>{t('Next video script')}</h2>
            <button className="xp-back" disabled={!selected.length} onClick={() => setPicks([])}>
              {t('Clear')} ({selected.length}/8)
            </button>
          </div>
          <p>
            {t(
              'Choose up to eight comments across loaded batches. Your follow-up will address those requests.',
            )}
          </p>
          {picks.map((c) => (
            <blockquote key={c.id}>
              {c.text}{' '}
              <button className="xp-back" onClick={() => setPicks(picks.filter((p) => p.id !== c.id))}>
                {t('Remove')}
              </button>
            </blockquote>
          ))}
          <Composer videoId={id} picks={picks} />
        </aside>
      </div>
    </>
  );
}
export function AnalysisPanel({ id, studio = false }: { id: string; studio?: boolean }) {
  const query = explorer.usePublicCommentsInfiniteQuery(id);
  const data = query.currentData;
  if (!data)
    return (
      <>
        <Status error={query.error} retry={query.refetch} />
        {studio && query.error && <PublicIdeas videoId={id} />}
      </>
    );
  const batches = data.pages.map((p) => p.data);
  if (studio && !query.hasNextPage && !batches.some((b) => b.comments.length))
    return (
      <>
        <p className="xp-note">No public comments available. Choose another video.</p>
        <PublicIdeas videoId={id} />
      </>
    );
  return (
    <Audience key={id} studio={studio} id={id} batches={batches} tokens={data.pageParams}>
      {(count) =>
        (query.hasNextPage || query.isFetchNextPageError) && (
          <LoadMore
            label="comments"
            count={count}
            busy={query.isFetching}
            failed={query.isFetchNextPageError}
            load={() => void query.fetchNextPage()}
          />
        )
      }
    </Audience>
  );
}
export default function VideoPage() {
  const { id = '' } = useParams();
  const signedIn = useAppSelector((s) => !!s.auth.user);
  const q = explorer.usePublicVideoQuery(id);
  const v = q.currentData?.data;
  if (!v) return <Status shape="video" error={q.error} retry={q.refetch} />;
  const s = v.statistics;
  return (
    <>
      <Link className="xp-back" to={'/channel/' + v.snippet.channelId}>
        <Icon name="back" />
        {v.snippet.channelTitle}
      </Link>
      <div className="xp-columns">
        <iframe
          className="xp-player"
          title={v.snippet.title}
          src={'https://www.youtube-nocookie.com/embed/' + v.id}
          allowFullScreen
          allow="encrypted-media; picture-in-picture"
        />
        <div className="xp-box">
          <h2>{v.snippet.title}</h2>
          {signedIn && (
            <Link className="discover-analyze" to={'/studio?watch=' + v.id}>
              <Icon name="graph" />
              Analyze in Studio
            </Link>
          )}
          <div className="xp-tools">
            <CompareButton video={v} />
            <SaveButton id={id} kind="video" />
          </div>
          <p>
            {date(v.snippet.publishedAt)} · {duration(v.contentDetails.durationSeconds) || 'Live or upcoming'}
          </p>
          <div className="xp-numbers">
            <div>
              <strong>{full(s.viewCount)}</strong>Views
            </div>
            <div>
              <strong>{full(s.likeCount)}</strong>Likes
            </div>
            <div>
              <strong>{full(s.commentCount)}</strong>Comments
            </div>
          </div>
          <details>
            <summary>Description & tags</summary>
            <p className="xp-text">{v.snippet.description}</p>
            <p>{v.snippet.tags?.join(' · ')}</p>
          </details>
          <a
            className="xp-back"
            target="_blank"
            rel="noreferrer"
            href={'https://www.youtube.com/watch?v=' + v.id}
          >
            Watch on YouTube <Icon name="up" />
          </a>
        </div>
      </div>
      <OwnerAnalytics channelId={v.snippet.channelId} videoId={id} />
      <AnalysisPanel id={id} />
    </>
  );
}
