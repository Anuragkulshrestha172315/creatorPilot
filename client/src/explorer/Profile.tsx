import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStudio } from '../services/studioApi';
import { useLogoutMutation } from '../services/authApi';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { updateName } from '../features/auth/authSlice';
import { date, Icon } from './UI';
import type { Account } from './SaveButton';
import { ScriptSettings, StudioSettings, RecordingSettings, Usage } from './SettingsPanels';
import { Security } from './Security';
import './settings.css';

const sections = [
  ['profile', 'Profile', 'person'],
  ['writing', 'Script defaults', 'script'],
  ['discovery', 'Personalization', 'sliders'],
  ['recording', 'Recording', 'channel'],
  ['usage', 'Usage & YouTube', 'graph'],
  ['security', 'Security & privacy', 'shield'],
] as const;

function Identity({ account }: { account: Account }) {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user)!;
  const { act, busy, failed, status } = useStudio<never>('');
  const [name, setName] = useState(account.name);
  const [bio, setBio] = useState(account.bio ?? '');
  const [niche, setNiche] = useState(account.niche ?? '');
  const [saved, notice] = useState(false);
  const changed = name !== account.name || bio !== (account.bio ?? '') || niche !== (account.niche ?? '');
  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => Array.from(n)[0])
    .join('');
  return (
    <>
      <section className="xp-box cp-identity">
        <div className="cp-cover">
          <span aria-hidden="true">{initials}</span>
        </div>
        <div className="cp-intro">
          <div>
            <h2>{user.name}</h2>
            <p>{user.email}</p>
          </div>
          <span className="cp-badge">{user.emailVerified ? '✓ Verified email' : 'Unverified email'}</span>
        </div>
        <form
          className="cp-bio"
          onChange={() => notice(false)}
          onSubmit={async (e) => {
            e.preventDefault();
            const result = (await act('account', 'PATCH', {
              name: name.trim(),
              bio: bio.trim(),
              niche: niche.trim(),
            })) as Account | null;
            if (result) {
              dispatch(updateName({ id: user.id, name: result.name }));
              setName(result.name);
              setBio(result.bio ?? '');
              setNiche(result.niche ?? '');
              notice(true);
            }
          }}
        >
          <fieldset disabled={busy}>
            <div className="cp-fields">
              <label>
                Display name
                <input
                  name="name"
                  required
                  maxLength={100}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label>
                Channel focus
                <input
                  name="niche"
                  maxLength={80}
                  value={niche}
                  placeholder="Travel, design, gaming…"
                  onChange={(e) => setNiche(e.target.value)}
                />
              </label>
            </div>
            <label>
              Bio <small>{bio.length}/400</small>
              <textarea
                name="bio"
                rows={3}
                maxLength={400}
                placeholder="What do you create, and who do you create it for?"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </label>
            <p>Private to CreatorPilot. These details won’t change your YouTube channel.</p>
          </fieldset>
          <div className="cp-save">
            <small>Joined {date(user.createdAt)}</small>
            <span className="cp-feedback" role="status">
              {saved ? 'Profile saved' : changed ? 'Unsaved changes' : ''}
            </span>
            <button className="xp-btn primary" disabled={busy || !changed || !name.trim()}>
              Save changes
            </button>
          </div>
          {(busy || failed) && status}
        </form>
      </section>
      <div className="cp-shortcuts">
        <Link to="?section=writing">
          <Icon name="script" />
          <div>
            <strong>Writing preferences</strong>
            <p>
              {account.preferences?.writing
                ? [account.preferences.writing.brief.format, account.preferences.writing.brief.tone].join(
                    ' · ',
                  )
                : 'Set your voice and audience'}
            </p>
          </div>
          <Icon name="arrow" />
        </Link>
        <Link to="/saved">
          <Icon name="bookmark" />
          <div>
            <strong>Saved library</strong>
            <p>{account.saved?.length ?? 0} of 100 items</p>
          </div>
          <Icon name="arrow" />
        </Link>
      </div>
    </>
  );
}
export default function Profile() {
  const [params, setParams] = useSearchParams();
  const section = sections.find(([key]) => key === params.get('section'))?.[0] ?? 'profile';
  const [logout, state] = useLogoutMutation();
  const { data, status } = useStudio<Account>('account');
  const [visited, setVisited] = useState<string[]>([section]);
  if (!visited.includes(section)) setVisited([...visited, section]);
  const prefs = data?.preferences;
  return (
    <div className="cp-settings">
      <div className="xp-intro">
        <div>
          <h1>Account settings</h1>
          <p>Manage your creator profile and personalize your studio.</p>
        </div>
        <button
          className="xp-btn"
          disabled={state.isLoading}
          onClick={async () => {
            if ('data' in (await logout())) location.replace('/');
          }}
        >
          <Icon name="exit" />
          Sign out
        </button>
      </div>
      {state.isError && <p role="alert">Sign out failed. Try again.</p>}
      <div className="cp-layout">
        <aside aria-label="Account settings" className="cp-menu">
          {sections.map(([key, label, icon]) => (
            <button
              key={key}
              aria-current={section === key ? 'page' : undefined}
              onClick={() => setParams({ section: key })}
            >
              <Icon name={icon} />
              {label}
            </button>
          ))}
        </aside>
        <div className="cp-panel">
          {status}
          {data && (
            <>
              {visited.includes('profile') && (
                <div hidden={section !== 'profile'}>
                  <Identity account={data} />
                </div>
              )}
              {visited.includes('writing') && (
                <div hidden={section !== 'writing'}>
                  <ScriptSettings initial={prefs?.writing} />
                </div>
              )}
              {visited.includes('discovery') && (
                <div hidden={section !== 'discovery'}>
                  <StudioSettings initial={prefs?.discovery} />
                </div>
              )}
              {visited.includes('recording') && (
                <div hidden={section !== 'recording'}>
                  <RecordingSettings initial={prefs?.recording} />
                </div>
              )}
              {visited.includes('usage') && (
                <div hidden={section !== 'usage'}>
                  <Usage />
                </div>
              )}
            </>
          )}
          {section === 'security' && <Security />}
        </div>
      </div>
    </div>
  );
}
