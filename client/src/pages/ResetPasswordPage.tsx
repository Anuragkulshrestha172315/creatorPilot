import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthFeedback from '../components/auth/AuthFeedback';
import AuthShell from '../components/auth/AuthShell';
import { PasswordField } from '../components/auth/FormField';
import { primaryButtonClasses, textLinkClasses } from '../components/auth/formStyles';
import { useResetPasswordMutation } from '../services/authApi';
import { getApiErrorDetails } from '../utils/apiErrors';

export default function ResetPasswordPage() {
  const location = useLocation();
  const token = new URLSearchParams(location.search).get('token') ?? '';
  const [resetPassword, result] = useResetPasswordMutation();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmationError, setConfirmationError] = useState('');
  const [complete, setComplete] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    setPasswordError('');
    setConfirmationError('');

    if (password !== confirmation) {
      setConfirmationError('The passwords do not match.');
      return;
    }

    try {
      const response = await resetPassword({ token, password }).unwrap();
      setMessage(response.message);
      setComplete(true);
    } catch (error: unknown) {
      const details = getApiErrorDetails(error, 'We could not reset your password.');
      setMessage(details.message);
      setPasswordError(details.fields.password ?? '');
      setComplete(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Set a new password"
      title="Choose a new password"
      description="Use a strong password you have not used here before."
    >
      <form className="space-y-5" onSubmit={submit} noValidate>
        {message && <AuthFeedback kind={complete ? 'success' : 'error'} message={message} />}
        {!token && (
          <AuthFeedback kind="error" message="This reset link is missing its token. Request another link to continue." />
        )}
        {token && !complete && (
          <>
            <PasswordField
              id="password"
              label="New password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={72}
              value={password}
              error={passwordError}
              onChange={(event) => {
                setPassword(event.target.value);
                setPasswordError('');
              }}
            />
            <PasswordField
              id="confirmation"
              label="Confirm password"
              autoComplete="new-password"
              required
              value={confirmation}
              error={confirmationError}
              onChange={(event) => {
                setConfirmation(event.target.value);
                setConfirmationError('');
              }}
            />
            <p className="-mt-2 text-xs leading-5 text-muted">
              Use 8–72 characters, including at least one letter and one number.
            </p>
            <button className={primaryButtonClasses} type="submit" disabled={result.isLoading}>
              {result.isLoading ? 'Saving…' : 'Reset password'}
            </button>
          </>
        )}
        {complete && (
          <Link className={`${primaryButtonClasses} no-underline`} to="/login">
            Continue to log in
          </Link>
        )}
      </form>

      {!complete && (
        <p className="mt-6 text-center text-sm text-muted">
          Need a different link?{' '}
          <Link className={textLinkClasses} to="/forgot-password">
            Request a reset
          </Link>
        </p>
      )}
    </AuthShell>
  );
}
