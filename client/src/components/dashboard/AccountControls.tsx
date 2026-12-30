import { useStudio } from '../../services/studioApi';
import TestBilling from './TestBilling';
type Counts = { daily: number; monthly: number; chat: number };
export default function AccountControls() {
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
    <section className="studio">
      <article>
        <h2>Usage and privacy</h2>
        <p>AI and import attempts count toward UTC daily and monthly limits, including retries.</p>
        {data && (
          <p>
            Today {data.daily} / {data.limits.daily ?? 'unlimited'} · This month {data.monthly} /{' '}
            {data.limits.monthly ?? 'unlimited'} · Chat today {data.chat} / {data.limits.chat ?? 'unlimited'}
          </p>
        )}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await act('account', 'PATCH', Object.fromEntries(new FormData(e.currentTarget))))
              location.reload();
          }}
        >
          <label>
            Display name
            <input name="name" required maxLength={100} />
          </label>
          <button disabled={busy}>Change name</button>
        </form>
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
      <TestBilling />
    </section>
  );
}
