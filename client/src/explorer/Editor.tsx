import { useState, useEffect } from 'react';
import { Evidence, useStudio, type Source } from '../services/studioApi';
type Profile = {
  profile: { fields: Record<string, string> } | null;
  videos: { videoId: string; snippet: { title: string } }[];
};
type Draft = { _id: string; title: string; content: string; evidence: Source[]; updatedAt: string };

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
          <textarea rows={4} maxLength={10000} value={text} onChange={(e) => setText(e.target.value)} />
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
  if (!data) return status;
  return (
    <article>
      <h2>{data.title}</h2>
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
          value={text ?? data.content}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <button
        disabled={busy || !text?.trim()}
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
