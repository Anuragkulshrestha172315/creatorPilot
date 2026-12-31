import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useStudio } from '../services/studioApi';
import { defaultBrief, Direction } from './Brief';
import { Style } from './Editor';
import { LanguagePicker, useCopy } from './ScriptLanguage';
import { discoveryDefaults, recordingDefaults, type Preferences } from './Preferences';
import { ThemeToggle } from './Theme';
import { useSession } from './Owner';
import { Icon } from './UI';

export function SettingRow({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div className="cp-row">
      <div>
        <strong>{title}</strong>
        <p>{hint}</p>
      </div>
      {children}
    </div>
  );
}
function Switch({
  title,
  hint,
  checked,
  onChange,
}: {
  title: string;
  hint: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <SettingRow title={title} hint={hint}>
      <input
        type="checkbox"
        className="cp-switch"
        role="switch"
        aria-label={title}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </SettingRow>
  );
}

export const writingDefaults: Preferences['writing'] = {
  brief: { ...defaultBrief },
  length: 'medium',
  followLanguage: true,
};
function PreferenceForm<K extends keyof Preferences>({
  group,
  initial,
  defaults,
  children,
}: {
  group: K;
  initial?: Preferences[K];
  defaults: Preferences[K];
  children: (v: Preferences[K], set: (v: Preferences[K]) => void) => ReactNode;
}) {
  const [edit, set] = useState<Preferences[K]>();
  const value = edit ?? initial ?? defaults;
  const { act, busy, failed, status } = useStudio<never>('');
  const [saved, notice] = useState(false);
  function change(next: Preferences[K]) {
    notice(false);
    set(next);
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (await act('account/preferences', 'PATCH', { group, value })) {
          notice(true);
          set(value);
        }
      }}
    >
      <fieldset disabled={busy}>{children(value, change)}</fieldset>
      <div className="cp-save">
        <button type="button" className="xp-btn" disabled={busy} onClick={() => change(defaults)}>
          Reset defaults
        </button>
        <div className="cp-feedback">
          {saved ? <span role="status">Saved to account</span> : edit ? 'Unsaved changes' : null}
        </div>
        <button className="xp-btn primary" disabled={busy || !edit || saved}>
          Save preferences
        </button>
      </div>
      {(busy || failed) && status}
    </form>
  );
}
export function ScriptSettings({ initial }: { initial?: Preferences['writing'] }) {
  const { language } = useCopy();
  return (
    <>
      <section className="xp-box">
        <h2>Script defaults</h2>
        <p>
          Start every new script, workshop and comment follow-up with your preferred brief. You can change it
          for each video.
        </p>
        <PreferenceForm group="writing" initial={initial} defaults={writingDefaults}>
          {(v, set) => (
            <>
              <Switch
                title="Follow interface language"
                hint={'Currently ' + language + '. Turn off to always write in a different language.'}
                checked={v.followLanguage}
                onChange={(followLanguage) => set({ ...v, followLanguage })}
              />
              <div className="xp-compose">
                <Direction
                  settings
                  languageLocked={v.followLanguage}
                  brief={v.followLanguage ? { ...v.brief, language } : v.brief}
                  change={(brief) =>
                    set({
                      ...v,
                      brief: { ...brief, language: v.followLanguage ? v.brief.language : brief.language },
                    })
                  }
                  length={v.length}
                  setLength={(length) => set({ ...v, length })}
                />
              </div>
            </>
          )}
        </PreferenceForm>
      </section>
      <section className="xp-box">
        <h2>Creator voice</h2>
        <p>Teach the AI how you speak using a writing sample. Generating a style uses your AI allowance.</p>
        <div className="studio">
          <Style />
        </div>
      </section>
    </>
  );
}

export function StudioSettings({ initial }: { initial?: Preferences['discovery'] }) {
  return (
    <>
      <section className="xp-box">
        <h2>Discover</h2>
        <p>Choose the videos and sections that greet you on Home.</p>
        <PreferenceForm group="discovery" initial={initial} defaults={discoveryDefaults}>
          {(v, set) => (
            <>
              <div className="cp-fields">
                <label>
                  Sort videos
                  <select value={v.sort} onChange={(e) => set({ ...v, sort: e.target.value })}>
                    <option value="random">Random</option>
                    <option value="views">Most viewed</option>
                    <option value="comments">Most discussed</option>
                    <option value="latest">Newest</option>
                  </select>
                </label>
                <label>
                  Video duration
                  <select value={v.duration} onChange={(e) => set({ ...v, duration: e.target.value })}>
                    <option value="any">Any length</option>
                    <option value="short">Under 4 min</option>
                    <option value="medium">4–20 min</option>
                    <option value="long">20+ min</option>
                  </select>
                </label>
              </div>
              <Switch
                title="Script picks"
                hint="Show starter scripts above the video feed."
                checked={v.ideas}
                onChange={(ideas) => set({ ...v, ideas })}
              />
              <Switch
                title="Subscription insights"
                hint="Show the YouTube section after the first nine videos."
                checked={v.subscriptions}
                onChange={(subscriptions) => set({ ...v, subscriptions })}
              />
            </>
          )}
        </PreferenceForm>
      </section>
      <section className="xp-box">
        <h2>On this device</h2>
        <p>These choices apply immediately in this browser.</p>
        <SettingRow title="Dark mode" hint="Switch the studio palette.">
          <ThemeToggle />
        </SettingRow>
        <SettingRow title="Script interface" hint="Change starter scripts and writing controls.">
          <LanguagePicker />
        </SettingRow>
      </section>
    </>
  );
}
function Range({
  title,
  value,
  min,
  max,
  unit,
  change,
}: {
  title: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  change: (v: number) => void;
}) {
  return (
    <label className="cp-slider">
      {title}
      <span>
        {value} {unit}
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        aria-valuetext={value + ' ' + unit}
        aria-label={title}
        onChange={(e) => change(Number(e.target.value))}
      />
    </label>
  );
}
export function RecordingSettings({ initial }: { initial?: Preferences['recording'] }) {
  return (
    <section className="xp-box">
      <h2>Recording</h2>
      <p>Match the editor and teleprompter to the way you present.</p>
      <PreferenceForm group="recording" initial={initial} defaults={recordingDefaults}>
        {(v, set) => {
          const sec = Math.round((300 * 60) / v.wpm);
          return (
            <>
              <Range
                title="Speaking pace"
                value={v.wpm}
                min={80}
                max={240}
                unit="words/min"
                change={(wpm) => set({ ...v, wpm })}
              />
              <p>
                At this pace, a 300-word script takes about{' '}
                <strong>
                  {Math.floor(sec / 60)} min {sec % 60} sec
                </strong>
                .
              </p>
              <div className="cp-preview">
                <small>Teleprompter preview</small>
                <div style={{ fontSize: v.size, transform: v.mirror ? 'scaleX(-1)' : undefined }}>
                  Every great video starts with a question.
                </div>
              </div>
              <Range
                title="Text size"
                value={v.size}
                min={22}
                max={70}
                unit="px"
                change={(size) => set({ ...v, size })}
              />
              <Range
                title="Scroll speed"
                value={v.speed}
                min={10}
                max={110}
                unit="px/sec"
                change={(speed) => set({ ...v, speed })}
              />
              <Switch
                title="Mirror text"
                hint="Flip the text horizontally for a reflective teleprompter."
                checked={v.mirror}
                onChange={(mirror) => set({ ...v, mirror })}
              />
            </>
          );
        }}
      </PreferenceForm>
    </section>
  );
}

type Counts = { daily: number; monthly: number; chat: number };
export function Usage() {
  const { data, status } = useStudio<Counts & { limits: Record<keyof Counts, number | null> }>(
    'account/usage',
  );
  const { token, channelId, update } = useSession();
  const labels = { daily: 'Today', monthly: 'This month', chat: 'Chat today' };
  return (
    <>
      <section className="xp-box">
        <h2>Usage</h2>
        <p>AI and import attempts include retries. Daily and monthly allowances reset at midnight UTC.</p>
        {status}
        {data &&
          (Object.keys(labels) as (keyof Counts)[]).map((key) => {
            const max = data.limits[key];
            return (
              <div className="cp-meter" key={key}>
                <div className="xp-row">
                  <strong>{labels[key]}</strong>
                  <span>
                    {data[key]} / {max ?? 'unlimited'}
                  </span>
                </div>
                {max !== null && (
                  <progress aria-label={labels[key]} value={Math.min(data[key], max)} max={max || 1} />
                )}
              </div>
            );
          })}
      </section>
      <section className="xp-box">
        <h2>YouTube connection</h2>
        <SettingRow
          title={token ? 'Read-only access active' : 'Not connected in this session'}
          hint="Google sign-in and YouTube access are separate. Private reports close on refresh."
        >
          <Link className="xp-btn" to="/mine">
            {token ? 'Manage access' : 'Connect YouTube'} <Icon name="arrow" />
          </Link>
        </SettingRow>
        {channelId && (
          <Link className="xp-back" to={'/channel/' + channelId}>
            View my channel →
          </Link>
        )}
        {token && (
          <button className="xp-btn" onClick={() => update({ token: '', channelId: '' })}>
            Close private reports
          </button>
        )}
        <p>
          To revoke Google permissions, visit{' '}
          <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">
            Google account settings ↗
          </a>
          .
        </p>
      </section>
    </>
  );
}
