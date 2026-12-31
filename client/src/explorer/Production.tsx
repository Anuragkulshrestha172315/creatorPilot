import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStudio } from '../services/studioApi';

const labels = {
  alternateHook: 'Alternative opening',
  outline: 'Story beats',
  shots: 'Shot list',
  titles: 'Title options',
  thumbnail: 'Thumbnail text',
  description: 'Video description',
  pinnedComment: 'Pinned comment',
};
export type Kit = Record<keyof typeof labels, string>;

export function Production({ kit }: { kit: Kit }) {
  const [notice, setNotice] = useState('');
  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(label + ' copied.');
    } catch {
      setNotice('Select the text to copy it manually.');
    }
  }
  const keys = Object.keys(labels) as (keyof Kit)[];
  return (
    <details className="xp-kit">
      <summary>Production kit · Hooks, shots & publishing</summary>
      <p>Based on the first draft. Check these notes after editing.</p>
      <button
        type="button"
        onClick={() => copy('Kit', keys.map((k) => labels[k] + '\n' + kit[k]).join('\n\n'))}
      >
        Copy kit
      </button>
      {keys.map((k) => (
        <section key={k}>
          <strong>{labels[k]}</strong>
          <p>{kit[k]}</p>
          <button className="quiet" aria-label={'Copy ' + labels[k]} onClick={() => copy(labels[k], kit[k])}>
            Copy
          </button>
          {notice.startsWith(labels[k]) && <span role="status">{notice}</span>}
        </section>
      ))}
      <span role="status">{notice.startsWith('Kit') || notice.startsWith('Select') ? notice : ''}</span>
    </details>
  );
}

export function MakeShort({ id, disabled }: { id: string; disabled: boolean }) {
  const { act, busy, status, output } = useStudio<never>('');
  return (
    <div>
      <button
        disabled={busy || disabled}
        className="quiet"
        onClick={() => act('explore/scripts', 'POST', { sourceScriptId: id, length: 'short' })}
      >
        {busy ? 'Adapting…' : 'Turn into a Short'}
      </button>
      <small>Uses your saved text. The original stays in your library.</small>
      {status}
      {output.scriptId && <Link to={'/scripts/' + output.scriptId}>Open Short →</Link>}
    </div>
  );
}
