import { useState } from 'react';
import { CompareButton } from './Compare';
import { SaveButton } from './SaveButton';
import { OwnerAnalytics } from './Owner';
import { Link, useParams, useLocation } from 'react-router-dom';
import { explorer, type Analysis } from './api';
import { date, duration, full, Icon, Pager, Status } from './UI';
import { useStudio } from '../services/studioApi';
import { useAppSelector } from '../store/hooks';
import { Composer } from './Writing';

function Audience({ analysis, id, page }: { analysis: Analysis; id: string; page: string }) {
  const [all, showAll] = useState(!analysis.requests.length);
  const resume = useLocation().state?.resume;
  const [selected, setSelected] = useState<string[]>(() =>
    resume?.videoId === id && resume?.page === page && Array.isArray(resume.ids)
      ? analysis.comments.filter((c) => resume.ids.includes(c.id)).map((c) => c.id)
      : analysis.requests.slice(0, 3).map((c) => c.id),
  );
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
        <span>{analysis.comments.length} comments on this page</span>
      </div>
      {user && analysis.comments.length > 0 && (
        <section className="xp-box">
          <div className="xp-row">
            <h3>Video and audience review</h3>
            <button
              className="xp-btn"
              disabled={busy}
              onClick={() => act('explore/videos/' + id + '/review?page=' + encodeURIComponent(page))}
            >
              <Icon name="spark" />
              Analyze with AI
            </button>
          </div>
          <p>Uses the title, description and this page of comments. Video footage is excluded.</p>
          {status}
          {output.need && (
            <p>
              <strong>Viewer needs</strong> · {output.need}
            </p>
          )}
          {output.questions && (
            <p>
              <strong>Questions</strong> · {output.questions}
            </p>
          )}
          {output.angle && (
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
                  setSelected(sources.map((c) => c.id));
                  showAll(true);
                  search('');
                }}
              >
                Use these comments for the script
              </button>
            </>
          )}
        </section>
      )}
      <div className="xp-columns">
        <div className="xp-box">
          <h3>{analysis.requests.length} possible viewer requests</h3>
          <p>
            Questions and requests detected by wording, ranked by likes. Review the selections before writing.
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
                    setSelected(e.target.checked ? [...selected, c.id] : selected.filter((x) => x !== c.id))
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
          </div>
        </div>
        <aside className="xp-box">
          <div className="xp-row">
            <h2>Next video script</h2>
            <button className="xp-back" disabled={!selected.length} onClick={() => setSelected([])}>
              Clear ({selected.length}/8)
            </button>
          </div>
          <p>Choose up to eight comments from this page. Your follow-up will address those requests.</p>
          {analysis.comments
            .filter((c) => selected.includes(c.id))
            .map((c) => (
              <blockquote key={c.id}>{c.text.slice(0, 220)}</blockquote>
            ))}
          <Composer videoId={id} page={page} ids={selected} />
        </aside>
      </div>
    </>
  );
}
function AnalysisPanel({ id }: { id: string }) {
  const resume = useLocation().state?.resume;
  const [stack, set] = useState<string[]>(resume?.videoId === id && resume.page ? ['', resume.page] : ['']);
  const page = stack.at(-1)!;
  const q = explorer.usePublicCommentsQuery({ id, page });
  const analysis = q.currentData?.data;
  if (!analysis) return <Status error={q.error} retry={q.refetch} />;
  return (
    <>
      <Audience key={page} analysis={analysis} page={page} id={id} />
      <Pager next={analysis.next} stack={stack} set={set} />
    </>
  );
}
export default function VideoPage() {
  const { id = '' } = useParams();
  const q = explorer.usePublicVideoQuery(id);
  const v = q.currentData?.data;
  if (!v) return <Status error={q.error} retry={q.refetch} />;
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
