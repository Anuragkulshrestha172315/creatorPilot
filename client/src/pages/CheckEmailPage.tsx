import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthFeedback from '../components/auth/AuthFeedback';
import AuthShell from '../components/auth/AuthShell';
import { FormField } from '../components/auth/FormField';
import { primaryButtonClasses, textLinkClasses } from '../components/auth/formStyles';
import { useResendVerificationMutation } from '../services/authApi';
import { getApiErrorDetails } from '../utils/apiErrors';

const routeEmail = (state: unknown): string => {
  if (typeof state === 'object' && state !== null && 'email' in state) {
    return typeof state.email === 'string' ? state.email : '';
  }
  return '';
};

export default function CheckEmailPage() {
  const location = useLocation();
  const [resendVerification, result] = useResendVerificationMutation();
  const [email, setEmail] = useState(() => routeEmail(location.state));
  const [message, setMessage] = useState('');
  const [messageKind, setMessageKind] = useState<'error' | 'success'>('success');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');

    try {
      const response = await resendVerification({ email }).unwrap();
      setMessage(response.message);
      setMessageKind('success');
    } catch (error: unknown) {
      const details = getApiErrorDetails(error, 'We could not request another email.');
      setMessage(details.message);
      setMessageKind('error');
    }
  };

  return (
    <AuthShell
      eyebrow="One small next step"
      title="Check your email"
      description="If the address can be verified, a link is on its way. Open it, then confirm from the verification page."
    >
      <form className="space-y-5" onSubmit={submit} noValidate>
        {message && <AuthFeedback kind={messageKind} message={message} />}
        <FormField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setMessage('');
          }}
        />
        <button className={primaryButtonClasses} type="submit" disabled={result.isLoading}>
          {result.isLoading ? 'Sending…' : 'Resend verification email'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Ready to continue?{' '}
        <Link className={textLinkClasses} to="/login">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
