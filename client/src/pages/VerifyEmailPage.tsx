import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthFeedback from '../components/auth/AuthFeedback';
import AuthShell from '../components/auth/AuthShell';
import { primaryButtonClasses, textLinkClasses } from '../components/auth/formStyles';
import { useVerifyEmailMutation } from '../services/authApi';
import { getApiErrorDetails } from '../utils/apiErrors';

export default function VerifyEmailPage() {
  const location = useLocation();
  const token = new URLSearchParams(location.search).get('token') ?? '';
  const [verifyEmail, result] = useVerifyEmailMutation();
  const [message, setMessage] = useState('');
  const [verified, setVerified] = useState(false);

  const verify = async () => {
    setMessage('');

    try {
      const response = await verifyEmail({ token }).unwrap();
      setMessage(response.message);
      setVerified(true);
    } catch (error: unknown) {
      setMessage(getApiErrorDetails(error, 'We could not verify this email.').message);
    }
  };

  return (
    <AuthShell
      eyebrow="Email verification"
      title="Confirm your address"
      description="When you are ready, verify the email address linked to your CreatorPilot account."
    >
      <div className="space-y-5">
        {message && <AuthFeedback kind={verified ? 'success' : 'error'} message={message} />}
        {!token && (
          <AuthFeedback
            kind="error"
            message="This link is missing its verification token. Request another email to continue."
          />
        )}
        {token && !verified && (
          <button
            className={primaryButtonClasses}
            type="button"
            disabled={result.isLoading}
            onClick={verify}
          >
            {result.isLoading ? 'Verifying…' : 'Verify email address'}
          </button>
        )}
        {verified && (
          <Link className={`${primaryButtonClasses} no-underline`} to="/login">
            Continue to log in
          </Link>
        )}
        {!verified && (
          <p className="text-center text-sm text-muted">
            Need a fresh link?{' '}
            <Link className={textLinkClasses} to="/check-email">
              Request verification
            </Link>
          </p>
        )}
      </div>
    </AuthShell>
  );
}
