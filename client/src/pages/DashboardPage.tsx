import { useState } from 'react';
import AuthFeedback from '../components/auth/AuthFeedback';
import AuthShell from '../components/auth/AuthShell';
import { primaryButtonClasses } from '../components/auth/formStyles';
import { clearCredentials } from '../features/auth/authSlice';
import { useLogoutMutation, useMeQuery } from '../services/authApi';
import { useAppDispatch } from '../store/hooks';
import { getApiErrorDetails } from '../utils/apiErrors';

export default function DashboardPage() {
  const dispatch = useAppDispatch();
  const { data, isLoading, error: profileError } = useMeQuery();
  const [logout, logoutResult] = useLogoutMutation();
  const [message, setMessage] = useState('');
  const user = data?.data.user;

  const signOut = async () => {
    setMessage('');

    try {
      await logout().unwrap();
      dispatch(clearCredentials());
    } catch (error: unknown) {
      setMessage(getApiErrorDetails(error, 'We could not log you out.').message);
    }
  };

  return (
    <AuthShell
      eyebrow="Your creative space"
      title={isLoading ? 'A moment, please.' : `Welcome, ${user?.name ?? 'creator'}.`}
      description="Your account is ready. CreatorPilot is being built to make the work behind each video feel more considered."
    >
      <div className="space-y-5">
        {message && <AuthFeedback kind="error" message={message} />}
        {profileError && (
          <AuthFeedback
            kind="error"
            message={getApiErrorDetails(profileError, 'Your profile could not be loaded.').message}
          />
        )}
        {user && (
          <div className="border-y border-line py-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
              Account
            </p>
            <p className="mt-2 text-sm font-semibold text-ink">{user.email}</p>
            <p className="mt-2 text-xs text-forest">
              {user.emailVerified ? 'Email verified' : 'Email not verified'}
            </p>
          </div>
        )}
        <p className="font-display text-lg italic text-forest">
          Good ideas take the time they take.
        </p>
        <button
          className={primaryButtonClasses}
          type="button"
          disabled={logoutResult.isLoading}
          onClick={signOut}
        >
          {logoutResult.isLoading ? 'Logging out…' : 'Log out'}
        </button>
      </div>
    </AuthShell>
  );
}
