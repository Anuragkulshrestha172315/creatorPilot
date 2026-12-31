import { usePreferences } from './Preferences';
import { useCopy } from './ScriptLanguage';
import { useState } from 'react';
const formats = {
  Explainer: [
    'A common myth about phone cameras',
    'Ask a question',
    'Explain the cause',
    'Show the difference',
  ],
  Tutorial: [
    'How to light a desk setup with one lamp',
    'Preview the result',
    'Walk through the steps',
    'Fix a common mistake',
  ],
  Story: [
    'The first video I nearly gave up on',
    'Open at the turning point',
    'Reveal the setback',
    'Share the lesson',
  ],
  Comparison: [
    'Phone vs mirrorless camera for a first vlog',
    'Set the criteria',
    'Run the same test',
    'Pick a winner for each budget',
  ],
  Challenge: [
    'Can I film an entire vlog in 30 minutes?',
    'Set the rules',
    'Raise the stakes',
    'Reveal the outcome',
  ],
};
export const defaultBrief = {
  format: 'Explainer' as keyof typeof formats,
  language: 'Auto',
  tone: 'My style',
  audience: '',
  action: '',
  opening: 'Automatic',
  notes: '',
};
type Brief = typeof defaultBrief;
export function useBrief(initial: Brief, resume?: Brief) {
  const { language } = useCopy();
  const { writing } = usePreferences();
  const [edit, change] = useState<{ locale: string; brief: Brief } | undefined>(() =>
    resume ? { locale: language, brief: resume } : undefined,
  );
  const base = writing?.brief ?? initial;
  const brief = edit?.brief ?? {
    ...base,
    language: writing?.followLanguage === false ? base.language : language,
  };
  if (edit && edit.locale !== language)
    change({
      locale: language,
      brief: { ...brief, language: writing?.followLanguage === false ? brief.language : language },
    });
  return [brief, (next: Brief) => change({ locale: language, brief: next })] as const;
}
export function useDuration(fallback: string, resume?: string) {
  const { writing } = usePreferences();
  const [value, set] = useState(resume);
  return [value ?? writing?.length ?? fallback, set] as const;
}
export const durations = { short: 'Short · 45–60 sec', medium: '3–5 min', long: '8–10 min' };
export function Direction({
  brief,
  change,
  length,
  setLength,
  suggest,
  settings = false,
  languageLocked = false,
}: {
  brief: Brief;
  change: (next: Brief) => void;
  length: string;
  setLength: (value: string) => void;
  settings?: boolean;
  languageLocked?: boolean;
  suggest?: (value: string) => void;
}) {
  const { t } = useCopy();
  const [example, ...beats] = formats[brief.format].map(t);
  return (
    <>
      <div className="xp-direction">
        <label>
          {t('Format')}
          <select
            value={brief.format}
            onChange={(e) => change({ ...brief, format: e.target.value as Brief['format'] })}
          >
            {Object.keys(formats).map((f) => (
              <option key={f} value={f}>
                {t(f)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('Target length')}
          <select value={length} onChange={(e) => setLength(e.target.value)}>
            {Object.entries(durations).map(([key, label]) => (
              <option key={key} value={key}>
                {t(label)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="xp-beats">
        <strong>
          {t(brief.format)} {t('outline')}
        </strong>
        <ol>
          {beats.map((beat) => (
            <li key={beat}>{beat}</li>
          ))}
        </ol>
        {suggest && (
          <button type="button" onClick={() => suggest(example)}>
            {t('Try this topic')} · {example}
          </button>
        )}
      </div>
      <div className="xp-direction">
        <label>
          {t('Output language')}
          <select
            disabled={languageLocked}
            value={brief.language}
            onChange={(e) => change({ ...brief, language: e.target.value })}
          >
            {[
              'Auto',
              'English',
              'Hindi',
              'Hinglish',
              'Spanish',
              'Portuguese',
              'French',
              'Bengali',
              'Tamil',
              'Telugu',
            ].map((l) => (
              <option key={l} value={l}>
                {t(l)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('Tone')}
          <select value={brief.tone} onChange={(e) => change({ ...brief, tone: e.target.value })}>
            {['My style', 'Conversational', 'Energetic', 'Documentary', 'Playful'].map((tone) => (
              <option key={tone} value={tone}>
                {t(tone)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <details className="xp-target" open={settings || undefined}>
        <summary>
          {t('Audience & call to action')}
          {(brief.audience || brief.action) && ' · ' + t('Added')}
        </summary>
        <label>
          {t('Who\u2019s watching?')}
          <input
            className="xp-input"
            value={brief.audience}
            maxLength={160}
            placeholder={t('First-time vloggers on a budget')}
            onChange={(e) => change({ ...brief, audience: e.target.value })}
          />
        </label>
        <label>
          {t('What should they do next?')}
          <input
            className="xp-input"
            value={brief.action}
            maxLength={160}
            placeholder={t('Comment with their setup')}
            onChange={(e) => change({ ...brief, action: e.target.value })}
          />
        </label>
      </details>
      <details className="xp-target" open={settings || undefined}>
        <summary>
          {t('Hooks & writing notes')}
          {(brief.notes || (brief.opening && brief.opening !== 'Automatic')) && ' · ' + t('Added')}
        </summary>
        <label>
          {t('Opening style')}
          <select
            value={brief.opening ?? 'Automatic'}
            onChange={(e) => change({ ...brief, opening: e.target.value })}
          >
            {[
              'Automatic',
              'Ask a question',
              'Show the result',
              'Open with a story',
              'Challenge a myth',
              'Start with a problem',
            ].map((k) => (
              <option key={k} value={k}>
                {t(k)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('Writing notes')}
          <textarea
            rows={3}
            maxLength={160}
            value={brief.notes ?? ''}
            placeholder={t('Use short sentences, skip jargon and finish with a practical tip.')}
            onChange={(e) => change({ ...brief, notes: e.target.value })}
          />
        </label>
        <small>{t('These notes are shared with the AI when you generate a script.')}</small>
      </details>
    </>
  );
}
