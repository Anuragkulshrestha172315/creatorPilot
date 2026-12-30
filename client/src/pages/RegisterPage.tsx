import GoogleLogin from '../components/auth/GoogleLogin';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthFeedback from '../components/auth/AuthFeedback';
import AuthShell from '../components/auth/AuthShell';
import { FormField, PasswordField } from '../components/auth/FormField';
import { primaryButtonClasses, textLinkClasses } from '../components/auth/formStyles';
import { useRegisterMutation } from '../services/authApi';
import { getApiErrorDetails } from '../utils/apiErrors';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [register, result] = useRegisterMutation();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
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
      await register(form).unwrap();
      navigate('/check-email', { state: { email: form.email } });
    } catch (error: unknown) {
      const details = getApiErrorDetails(error, 'We could not create your account.');
      setMessage(details.message);
      setFieldErrors(details.fields);
    }
  };

  return (
    <AuthShell
      eyebrow="Start with an idea"
      title="Create your account"
      description="A place for the work behind your next video."
    >
      <GoogleLogin/>
      <form className="space-y-5" onSubmit={submit} noValidate>
        {message && <AuthFeedback kind="error" message={message} />}
        <FormField
          id="name"
          label="Name"
          autoComplete="name"
          required
          maxLength={100}
          value={form.name}
          error={fieldErrors.name}
          onChange={(event) => updateField('name', event.target.value)}
        />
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
        <PasswordField
          id="password"
          label="Password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
          value={form.password}
          error={fieldErrors.password}
          onChange={(event) => updateField('password', event.target.value)}
        />
        <p className="-mt-2 text-xs leading-5 text-muted">
          Use 8–72 characters, including at least one letter and one number.
        </p>
        <button className={primaryButtonClasses} type="submit" disabled={result.isLoading}>
          {result.isLoading ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link className={textLinkClasses} to="/login">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
