import { useState, type ReactNode } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { channelApi as api, type AudienceIdea } from '../services/channelApi';
import { useStudio } from '../services/studioApi';
import { defaultBrief, Direction, durations, useBrief, useDuration } from './Brief';
import { useCopy } from './ScriptLanguage';
import { Icon, Status } from './UI';
import { Stage, Problem, Expired, conflict, type Selection } from './Workflow';
import { getApiErrorDetails } from '../utils/apiErrors';

export function AudienceIdeas({
  userId,
  videoId,
  refresh,
  insights,
  reimport,
}: Selection & { insights: ReactNode; reimport: () => void }) {
  const key = { userId, videoId };
  const query = api.useVideoIdeasQuery(key);
  const [generate, creation] = api.useGenerateIdeasMutation();
  const [mark, change] = api.useMarkIdeaMutation();
  const [id, choose] = useState('');
  const data = query.currentData?.data;
  const error = query.error || creation.error || change.error;
  const busy = creation.isLoading || change.isLoading || query.isFetching;
  if (conflict(error)) {
    if (/channel/i.test(getApiErrorDetails(error, '').message)) return <Expired refresh={refresh} />;
    return (
      <Stage step={2}>
        <Problem error={error} />
        <button className="xp-btn primary" onClick={reimport}>
          Re-import comments
        </button>
      </Stage>
    );
  }
  if (!data || query.isError) return <Status error={query.error} retry={query.refetch} />;
  const selected =
    data.ideas.find((i) => i._id === id) ?? data.ideas.find((i) => i.state === 'saved') ?? data.ideas[0];
  const saved = selected?.state === 'saved';
  return (
    <Stage step={saved ? 5 : 4}>
      <div className="flow-columns">
        <section>
          <h2>Video ideas</h2>
          <Problem error={error} />
          {!data.generated && !saved && (
            <>
              <p>Rank follow-up ideas by evidence from this video’s audience.</p>
              <button className="xp-btn primary" disabled={busy} onClick={() => generate(key)}>
                {busy ? 'Finding ideas…' : 'Generate ideas'}
                <Icon name="arrow" />
              </button>
            </>
          )}
          {data.generated && !selected && (
            <p>All ideas dismissed. Choose another video to explore a different audience.</p>
          )}
          {data.ideas.map((i) => (
            <div className="flow-idea" key={i._id} data-selected={selected === i}>
              <button aria-pressed={selected === i} disabled={busy} onClick={() => choose(i._id)}>
                <small>
                  {i.state === 'saved' ? 'Saved · ' : ''}
                  {i.hypothesis ? 'Hypothesis' : i.count + ' supporting comments'}
                </small>
                <strong>{i.title}</strong>
              </button>
              {selected === i && (
                <>
                  <p>{i.need}</p>
                  <p>{i.angle}</p>
                  <details>
                    <summary>Evidence</summary>
                    <p>{i.coverage}</p>
                    {i.evidence
                      .filter((e) => e.type === 'comment')
                      .map((e) => (
                        <blockquote key={e.id}>{e.text}</blockquote>
                      ))}
                  </details>
                  <div className="xp-actions">
                    {!saved && (
                      <button
                        className="xp-btn primary"
                        disabled={busy}
                        onClick={() => {
                          choose(i._id);
                          void mark({ ...key, id: i._id, state: 'saved' });
                        }}
                      >
                        <Icon name="bookmark" />
                        Save idea
                      </button>
                    )}
                    <button disabled={busy} onClick={() => mark({ ...key, id: i._id, state: 'dismissed' })}>
                      Dismiss
                    </button>
                  </div>
                  {saved && <Draft idea={selected} />}
                </>
              )}
            </div>
          ))}
        </section>
        {insights}
      </div>
    </Stage>
  );
}
export function Draft({ idea }: { idea: Pick<AudienceIdea, '_id'> }) {
  const [brief, change] = useBrief(defaultBrief);
  const [length, setLength] = useDuration('medium');
  const { busy, act, status, output } = useStudio<never>('');
  const drafts = useStudio<{ ideaId?: string; _id: string }[]>('scripts');
  const { t } = useCopy();
  const script = drafts.data?.find((d) => d.ideaId === idea._id)?._id;
  if (output.scriptId) return <Navigate to={'/scripts/' + output.scriptId} />;
  return (
    <div className="flow-draft">
      <h3>Script brief</h3>
      <p>
        {t(brief.format)} · {t(durations[length as keyof typeof durations])} · {t(brief.language)} ·{' '}
        {t(brief.tone)}
      </p>
      {script && (
        <Link className="xp-btn primary" to={'/scripts/' + script}>
          Open script & teleprompter <Icon name="arrow" />
        </Link>
      )}

      <form
        className="xp-compose"
        onSubmit={(e) => {
          e.preventDefault();
          void act('scripts', 'POST', { ideaId: idea._id, brief, length, regenerate: !!script });
        }}
      >
        <details>
          <summary>Customize script</summary>
          <Direction brief={brief} change={change} length={length} setLength={setLength} />
        </details>
        <button
          className={script ? 'xp-btn' : 'xp-btn primary'}
          disabled={busy || drafts.busy || drafts.failed}
        >
          {script ? 'Create another version' : t('Generate script')}
          <Icon name="arrow" />
        </button>
      </form>
      {status}
      {drafts.failed && drafts.status}
    </div>
  );
}

export function PublicIdeas({ videoId }: { videoId: string }) {
  const { data, act, busy, failed, status } = useStudio<AudienceIdea[]>('ideas/public?videoId=' + videoId);
  if (!data) return status;
  return (
    <>
      {failed && status}
      {data.map((idea) => (
        <section key={idea._id} className="xp-box flow-idea">
          <small>
            {idea.state === 'saved' ? 'Saved idea' : 'Next video idea'} · {idea.count} supporting comments
          </small>
          <h3>{idea.title}</h3>
          <p>
            <b>Viewer needs</b> · {idea.need}
          </p>
          <p>
            <b>Questions</b> · {idea.coverage}
          </p>
          <details>
            <summary>Evidence</summary>
            {idea.evidence
              .filter((e) => e.type === 'comment')
              .map((e) => (
                <blockquote key={e.id}>{e.text}</blockquote>
              ))}
          </details>
          <div className="xp-actions">
            {idea.state !== 'saved' && (
              <button
                className="xp-btn primary"
                disabled={busy}
                onClick={() => act('ideas/' + idea._id, 'PATCH', { state: 'saved' })}
              >
                <Icon name="bookmark" />
                Save idea
              </button>
            )}
            <button disabled={busy} onClick={() => act('ideas/' + idea._id, 'PATCH', { state: 'dismissed' })}>
              Dismiss
            </button>
          </div>
          {idea.state === 'saved' && <Draft idea={idea} />}
        </section>
      ))}
    </>
  );
}
