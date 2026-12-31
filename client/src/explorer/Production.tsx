import { useCopy } from './ScriptLanguage';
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
  const { t } = useCopy();
  const [notice, setNotice] = useState('');
  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(label);
    } catch {
      setNotice('error');
    }
  }
  const keys = Object.keys(labels) as (keyof Kit)[];
  return (
    <details className="xp-kit">
      <summary>{t('Production kit \u00b7 Hooks, shots & publishing')}</summary>
      <p>{t('Based on the first draft. Check these notes after editing.')}</p>
      <button
        type="button"
        onClick={() => copy('Kit', keys.map((k) => t(labels[k]) + '\n' + kit[k]).join('\n\n'))}
      >
        {t('Copy kit')}
      </button>
      {keys.map((k) => (
        <section key={k}>
          <strong>{t(labels[k])}</strong>
          <p>{kit[k]}</p>
          <button
            className="quiet"
            aria-label={t('Copy') + ' ' + t(labels[k])}
            onClick={() => copy(t(labels[k]), kit[k])}
          >
            {t('Copy')}
          </button>
          {notice === t(labels[k]) && <span role="status">{t('Copied.')}</span>}
        </section>
      ))}
      <span role="status">
        {notice === 'Kit' ? t('Copied.') : notice === 'error' ? t('Select the text to copy manually.') : ''}
      </span>
    </details>
  );
}

export function MakeShort({ id, disabled }: { id: string; disabled: boolean }) {
  const { t } = useCopy();
  const { act, busy, status, output } = useStudio<never>('');
  return (
    <div>
      <button
        disabled={busy || disabled}
        className="quiet"
        onClick={() => act('explore/scripts', 'POST', { sourceScriptId: id, length: 'short' })}
      >
        {t(busy ? 'Adapting…' : 'Turn into a Short')}
      </button>
      <small>{t('Uses your saved text. The original stays in your library.')}</small>
      {status}
      {output.scriptId && <Link to={'/scripts/' + output.scriptId}>{t('Open Short \u2192')}</Link>}
    </div>
  );
}
