import { Link } from 'react-router-dom';
import { PageHeading } from '../components/dashboard/DashboardUI';
import { useStudio, Evidence, type Ideas } from '../services/studioApi';

export default function IdeasPage() {
  const { data, act, busy, status } = useStudio<Ideas>('ideas');
  return (
    <div className="studio">
      <PageHeading title="Ideas" />
      <p>Ranked by distinct supporting comments. Save a topic to draft a script.</p>
      <button disabled={busy} onClick={() => act('ideas/generate')}>
        Generate ideas
      </button>
      {status}
      {data?.questions.length ? (
        <details open>
          <summary>Open questions · {data.questions.length}</summary>
          <p>Checks exact wording and answers flagged in the original video. Paraphrases may be missed.</p>
          {data.questions.map((q, i) => (
            <p key={i}>
              <Link to={'/dashboard/videos/' + q.videoId}>{q.title}</Link> · {q.coverage}
            </p>
          ))}
        </details>
      ) : null}
      {data && !data.ideas.length && (
        <p>
          Analyze comments under <Link to="/dashboard/videos">Videos</Link>, then generate ideas.
        </p>
      )}
      {data?.ideas.map((x) => (
        <article key={x._id}>
          <small>
            {x.hypothesis ? 'Hypothesis' : x.count + ' supporting comments'} · {x.coverage}
          </small>
          <h2>{x.title}</h2>
          <p>{x.need}</p>
          <p>{x.angle}</p>
          <Evidence items={x.evidence} />
          {x.state === 'saved' ? (
            <strong>Saved</strong>
          ) : (
            <button disabled={busy} onClick={() => act('ideas/' + x._id, 'PATCH', { state: 'saved' })}>
              Save idea
            </button>
          )}
          <button
            className="quiet"
            disabled={busy}
            onClick={() => act('ideas/' + x._id, 'PATCH', { state: 'dismissed' })}
          >
            Dismiss
          </button>
        </article>
      ))}
    </div>
  );
}
