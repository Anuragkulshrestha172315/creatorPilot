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
};
type Brief = typeof defaultBrief;
export function useBrief(initial: Brief, resume?: Brief) {
  const { language } = useCopy();
  const [state, set] = useState(() => ({ locale: language, brief: resume ?? { ...initial, language } }));
  // A new interface selection resets the output default without clearing other settings.
  const brief = state.locale === language ? state.brief : { ...state.brief, language };
  if (state.locale !== language) set({ locale: language, brief });
  return [brief, (next: Brief) => set({ locale: language, brief: next })] as const;
}
export const durations = { short: 'Short · 45–60 sec', medium: '3–5 min', long: '8–10 min' };
export function Direction({
  brief,
  change,
  length,
  setLength,
  suggest,
}: {
  brief: Brief;
  change: (next: Brief) => void;
  length: string;
  setLength: (value: string) => void;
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
          <select value={brief.language} onChange={(e) => change({ ...brief, language: e.target.value })}>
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
      <details className="xp-target">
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
    </>
  );
}
