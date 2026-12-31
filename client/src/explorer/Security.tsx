import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLogoutMutation } from '../services/authApi';
import { useStudio } from '../services/studioApi';

export function Security() {
  const [logout, session] = useLogoutMutation();
  const password = useStudio<never>('');
  const archive = useStudio<never>('');
  const erase = useStudio<never>('');
  const [error, setError] = useState('');
  async function download() {
    const result = await archive.act('account/export', 'GET');
    if (!result) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' }));
    a.download = 'creatorpilot-export.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  return (
    <>
      <section className="xp-box">
        <h2>Security</h2>
        <p>
          Use a unique password. Changing it signs you out. If you joined with Google, you can set a password
          using your account email.
        </p>
        <button
          className="xp-btn"
          type="button"
          disabled={session.isLoading}
          onClick={async () => {
            if ('data' in (await logout())) location.replace('/forgot-password');
          }}
        >
          Sign out to reset password
        </button>
        {session.isError && <p role="alert">Sign out failed. Try again.</p>}
        <details>
          <summary>Change password</summary>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (f.get('password') !== f.get('repeat')) {
                setError('New passwords do not match.');
                return;
              }
              setError('');
              if (
                await password.act('account/password', 'PATCH', {
                  currentPassword: f.get('currentPassword'),
                  password: f.get('password'),
                })
              )
                location.assign('/login');
            }}
          >
            <label>
              Current password
              <input type="password" name="currentPassword" autoComplete="current-password" required />
            </label>
            <label>
              New password
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={72}
              />
            </label>
            <p>8–72 characters with a letter and a number.</p>
            <label>
              Repeat new password
              <input
                type="password"
                name="repeat"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={72}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="xp-btn primary" disabled={password.busy}>
              Change password and sign out
            </button>
            {password.status}
          </form>
        </details>
      </section>
      <section className="xp-box">
        <h2>Privacy & data</h2>
        <p>
          Download your profile, preferences, saved items and writing projects. Keep the exported file
          private.
        </p>
        <div className="xp-actions">
          <button className="xp-btn" disabled={archive.busy} onClick={download}>
            Export JSON
          </button>
          <Link to="/privacy">Privacy policy</Link>
          <Link to="/terms">Terms of use</Link>
        </div>
        {archive.status}
      </section>
      <section className="xp-box cp-danger">
        <details>
          <summary>Delete account</summary>
          <p>
            Permanently erase your CreatorPilot profile, preferences, saved items, drafts and conversations.
            Your YouTube channel stays intact.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!confirm('Permanently erase all CreatorPilot data?')) return;
              const result = (await erase.act(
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
            <button className="xp-btn" disabled={erase.busy}>
              Delete permanently
            </button>
            {erase.status}
          </form>
        </details>
      </section>
    </>
  );
}
