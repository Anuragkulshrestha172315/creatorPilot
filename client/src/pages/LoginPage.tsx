import GoogleLogin from '../components/auth/GoogleLogin';
import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthFeedback from '../components/auth/AuthFeedback';
import AuthShell from '../components/auth/AuthShell';
import { FormField, PasswordField } from '../components/auth/FormField';
import { primaryButtonClasses, textLinkClasses } from '../components/auth/formStyles';
import { setCredentials } from '../features/auth/authSlice';
import { useAppDispatch } from '../store/hooks';
import { useLoginMutation } from '../services/authApi';
import { getApiErrorDetails } from '../utils/apiErrors';

export default function LoginPage() {
  const dispatch = useAppDispatch();
  const { from, resume } = useLocation().state ?? {};
  const [login, result] = useLoginMutation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [message, setMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const updateField = (field: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: '' }));
    setMessage('');
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    setFieldErrors({});

    try {
      const response = await login(form).unwrap();
      dispatch(setCredentials(response.data));
    } catch (error: unknown) {
      const details = getApiErrorDetails(error, 'We could not log you in.');
      setMessage(details.message);
      setFieldErrors(details.fields);
    }
  };

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Log in"
      description="Sign in to analyze your YouTube channel and save scripts."
    >
      <GoogleLogin />
      <form className="space-y-5" onSubmit={submit} noValidate>
        {message && <AuthFeedback kind="error" message={message} />}
        <FormField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={form.email}
          error={fieldErrors.email}
          onChange={(event) => updateField('email', event.target.value)}
        />
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-4">
            <label className="text-xs font-semibold text-ink" htmlFor="password">
              Password
            </label>
            <Link className={`${textLinkClasses} text-xs`} to="/forgot-password">
              Forgot password?
            </Link>
          </div>
          <PasswordField
            id="password"
            label=""
            autoComplete="current-password"
            required
            value={form.password}
            error={fieldErrors.password}
            onChange={(event) => updateField('password', event.target.value)}
          />
        </div>
        <button className={primaryButtonClasses} type="submit" disabled={result.isLoading}>
          {result.isLoading ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        New to CreatorPilot?{' '}
        <Link className={textLinkClasses} to="/register" state={{ from, resume }}>
          Get started
        </Link>
      </p>
    </AuthShell>
  );
}
