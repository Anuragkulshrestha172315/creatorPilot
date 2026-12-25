import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import AuthFeedback from '../components/auth/AuthFeedback';
import AuthShell from '../components/auth/AuthShell';
import { FormField } from '../components/auth/FormField';
import { primaryButtonClasses, textLinkClasses } from '../components/auth/formStyles';
import { useForgotPasswordMutation } from '../services/authApi';
import { getApiErrorDetails } from '../utils/apiErrors';

export default function ForgotPasswordPage() {
  const [forgotPassword, result] = useForgotPasswordMutation();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');

    try {
      const response = await forgotPassword({ email }).unwrap();
      setMessage(response.message);
      setSent(true);
    } catch (error: unknown) {
      setMessage(getApiErrorDetails(error, 'We could not request a reset link.').message);
      setSent(false);
    }
  };

  return (
    <AuthShell
      eyebrow="A fresh start"
      title="Reset your password"
      description="Enter the email address you use for CreatorPilot. We will send a reset link if an account is associated with it."
    >
      <form className="space-y-5" onSubmit={submit} noValidate>
        {message && <AuthFeedback kind={sent ? 'success' : 'error'} message={message} />}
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
            setSent(false);
          }}
        />
        <button className={primaryButtonClasses} type="submit" disabled={result.isLoading}>
          {result.isLoading ? 'Sending…' : 'Send reset link'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Remember your password?{' '}
        <Link className={textLinkClasses} to="/login">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
