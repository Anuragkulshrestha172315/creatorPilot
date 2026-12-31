import { Production, MakeShort, type Kit } from './Production';
import { durations } from './Brief';
import { Prompter } from './Prompter';
import { useState, useEffect } from 'react';
import { Evidence, useStudio, type Source } from '../services/studioApi';
type Profile = {
  profile: { fields: Record<string, string> } | null;
  videos: { videoId: string; snippet: { title: string } }[];
};
type Draft = {
  kit?: Kit;
  duration?: keyof typeof durations;
  brief?: Record<string, string>;
  _id: string;
  title: string;
  content: string;
  evidence: Source[];
  updatedAt: string;
};

export function Style() {
  const { data, busy, act, status } = useStudio<Profile>('style-profile');
  const [text, setText] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const values = data?.profile?.fields;
  return (
    <details>
      <summary>Writing style · {values ? 'Custom' : 'Conversational default'}</summary>
      <article>
        <label>
          Paste a writing sample
          <textarea
            rows={4}
            maxLength={10000}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
            }}
          />
        </label>
        {data?.videos.map((v) => (
          <label key={v.videoId}>
            <input
              type="checkbox"
              checked={selected.includes(v.videoId)}
              onChange={(e) =>
                setSelected(
                  e.target.checked ? [...selected, v.videoId] : selected.filter((x) => x !== v.videoId),
                )
              }
            />{' '}
            {v.snippet.title}
          </label>
        ))}
        <button
          disabled={busy || (!text.trim() && !selected.length)}
          onClick={() => act('style-profile/generate', 'POST', { videoIds: selected, text })}
        >
          Learn from samples
        </button>
        {status}
        {values && (
          <form
            key={JSON.stringify(values)}
            onSubmit={(e) => {
              e.preventDefault();
              void act('style-profile', 'PUT', Object.fromEntries(new FormData(e.currentTarget)));
            }}
          >
            {Object.entries(values).map(([name, value]) => (
              <label key={name}>
                {name.replace(/([A-Z])/g, ' $1')}
                <textarea name={name} defaultValue={value} maxLength={500} required />
              </label>
            ))}
            <button disabled={busy}>Save style</button>
            <button
              className="quiet"
              type="button"
              disabled={busy}
              onClick={() => confirm('Delete this profile?') && act('style-profile', 'DELETE')}
            >
              Delete profile
            </button>
          </form>
        )}
      </article>
    </details>
  );
}
export function Editor({ id }: { id: string }) {
  const path = 'scripts/' + id;
  const { data, busy, act, status, output } = useStudio<Draft>(path);
  const [text, setText] = useState<string>();
  const revisions = useStudio<{ _id: string; createdAt: string; content: string }[]>(path + '/revisions');
  const dirty = text !== undefined && text !== data?.content;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    const guard = (e: MouseEvent) => {
      if (
        (e.target as HTMLElement).closest('a,button[data-switch]') &&
        !confirm('Discard unsaved changes?')
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', guard, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', guard, true);
    };
  }, [dirty]);
  const [copy, setCopy] = useState('');
  if (!data) return status;
  const content = text ?? data.content;
  const words = content.trim().split(/\s+/u).filter(Boolean).length;
  const seconds = Math.round((words * 60) / 140);
  function download() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
    link.download = 'creatorpilot-' + id + '.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  return (
    <article>
      <h2>{data.title}</h2>
      {data.brief && (
        <p>
          {[
            data.brief.format,
            data.duration && durations[data.duration],
            data.brief.language !== 'Auto' && data.brief.language,
            data.brief.tone,
            data.brief.audience && 'For ' + data.brief.audience,
            data.brief.action && 'CTA · ' + data.brief.action,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}
      {data.kit && <Production kit={data.kit} />}
      <p>Verify all facts, numbers and quotations before recording.</p>
      {data.evidence.length > 0 ? (
        <Evidence items={data.evidence} />
      ) : (
        <p>Original topic · No comment sources</p>
      )}
      <label>
        Draft
        <textarea
          rows={18}
          maxLength={20000}
          value={content}
          onChange={(e) => {
            setText(e.target.value);
            setCopy('');
          }}
        />
      </label>
      <Prompter content={content} />
      <div className="xp-words">
        {words} words · About {Math.floor(seconds / 60)} min {seconds % 60} sec at 140 words/min
      </div>
      <button
        className="quiet"
        disabled={!words}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(content);
            setCopy('Copied.');
          } catch {
            setCopy('Select the draft to copy manually.');
          }
        }}
      >
        Copy text
      </button>
      <button className="quiet" disabled={!words} onClick={download}>
        Download .txt
      </button>
      <span role="status">{copy}</span>
      <div />
      <button
        disabled={busy || !dirty || !text?.trim()}
        onClick={async () => {
          if (await act(path, 'PATCH', { content: text })) setText(undefined);
        }}
      >
        Save draft
      </button>
      <button disabled={busy || dirty} onClick={() => act(path + '/feedback')}>
        Review saved draft
      </button>
      {dirty && <span>Unsaved changes</span>}
      {Object.entries(output).map(([key, value]) => (
        <p key={key}>
          <strong>{key}</strong> · {value}
        </p>
      ))}
      {data.duration !== 'short' && <MakeShort id={id} disabled={dirty || busy} />}
      <details>
        <summary>Revision history</summary>
        {revisions.status}
        {!revisions.data?.length && <p>Previous versions appear after you save changes.</p>}
        {revisions.data?.map((r) => (
          <p key={r._id}>
            {new Date(r.createdAt).toLocaleString()}{' '}
            <button data-switch onClick={() => setText(r.content)}>
              Restore to editor
            </button>
          </p>
        ))}
      </details>
      <button
        className="quiet"
        disabled={busy}
        onClick={() =>
          confirm('Delete draft?') &&
          act(path, 'DELETE').then((result) => {
            if (result && location.pathname.startsWith('/scripts/')) location.replace('/scripts');
          })
        }
      >
        Delete
      </button>
      {status}
    </article>
  );
}
