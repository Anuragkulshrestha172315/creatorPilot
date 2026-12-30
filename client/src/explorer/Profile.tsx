import { useStudio } from '../services/studioApi';
import { useLogoutMutation } from '../services/authApi';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { updateName } from '../features/auth/authSlice';
import { date } from './UI';
import type { Account } from './SaveButton';
type Counts = { daily: number; monthly: number; chat: number };
export default function Profile() {
  const user = useAppSelector((s) => s.auth.user)!;
  const profile = useStudio<Account>('account');
  const [logout, state] = useLogoutMutation();
  const dispatch = useAppDispatch();
  const { data, act, busy, status } = useStudio<Counts & { limits: Counts }>('account/usage');
  async function download() {
    const result = await act('account/export', 'GET');
    if (!result) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' }));
    a.download = 'creatorpilot-export.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  return (
    <>
      <div className="xp-row">
        <h1>Profile</h1>
        <button
          className="xp-btn"
          disabled={state.isLoading}
          onClick={async () => {
            if ('data' in (await logout())) {
              window.location.replace('/');
            }
          }}
        >
          Sign out
        </button>
      </div>
      {state.isError && <p role="alert">Sign out failed. Try again.</p>}
      <section className="studio xp-profile">
        <article>
          <div className="xp-tools">
            <span className="xp-initial large">{Array.from(user.name)[0]}</span>
            <div>
              <h2>{user.name}</h2>
              {user.email} · {user.emailVerified ? 'Verified' : 'Unverified'}
              <p>Joined {date(user.createdAt)}</p>
            </div>
          </div>
          {profile.data && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const values = Object.fromEntries(new FormData(e.currentTarget));
                const result = (await profile.act('account', 'PATCH', values)) as Account | null;
                if (result) dispatch(updateName({ id: user.id, name: result.name }));
              }}
            >
              <label>
                Display name
                <input name="name" required maxLength={100} defaultValue={profile.data.name} />
              </label>
              <label>
                Channel focus
                <input
                  name="niche"
                  maxLength={80}
                  defaultValue={profile.data.niche}
                  placeholder="Travel, design, gaming…"
                />
              </label>
              <label>
                Bio
                <textarea name="bio" rows={4} maxLength={400} defaultValue={profile.data.bio} />
              </label>
              <p>Private to CreatorPilot. Your YouTube channel stays unchanged.</p>
              <button disabled={profile.busy}>Save changes</button>
            </form>
          )}
          {profile.status}
        </article>
        <article>
          <h2>Usage and privacy</h2>
          <p>AI and import attempts count toward UTC daily and monthly limits, including retries.</p>
          {data && (
            <p>
              Today {data.daily} / {data.limits.daily ?? 'unlimited'} · This month {data.monthly} /{' '}
              {data.limits.monthly ?? 'unlimited'} · Chat today {data.chat} /{' '}
              {data.limits.chat ?? 'unlimited'}
            </p>
          )}
          <details>
            <summary>Change password</summary>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (await act('account/password', 'PATCH', Object.fromEntries(new FormData(e.currentTarget))))
                  location.assign('/login');
              }}
            >
              <label>
                Current password
                <input type="password" name="currentPassword" autoComplete="current-password" required />
              </label>
              <label>
                New password · 8–72 characters with a letter and a number
                <input
                  type="password"
                  name="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={72}
                />
              </label>
              <button disabled={busy}>Change password and sign out</button>
            </form>
          </details>
          <button className="quiet" disabled={busy} onClick={download}>
            Export JSON
          </button>
          <details>
            <summary>Delete account</summary>
            <p>
              This permanently removes your account, channel, drafts and conversations. Google users can set a
              password with Forgot password.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!confirm('Permanently erase all CreatorPilot data?')) return;
                const result = (await act(
                  'account',
                  'DELETE',
                  Object.fromEntries(new FormData(e.currentTarget)),
                )) as { revoked: boolean } | null;
                if (result) {
                  alert(
                    result.revoked
                      ? 'Account deleted.'
                      : 'Account deleted. Revoke access from your Google account.',
                  );
                  location.replace('/');
                }
              }}
            >
              <label>
                Confirm password
                <input name="password" type="password" autoComplete="current-password" required />
              </label>
              <button disabled={busy}>Delete permanently</button>
            </form>
          </details>
          {status}
        </article>
      </section>
    </>
  );
}
