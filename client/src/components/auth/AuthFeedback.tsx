interface AuthFeedbackProps {
  message: string;
  kind: 'error' | 'success';
}

export default function AuthFeedback({ message, kind }: AuthFeedbackProps) {
  return (
    <p
      className={`border px-3.5 py-3 text-sm leading-6 ${
        kind === 'error'
          ? 'border-clay-line bg-[var(--soft)] text-[var(--danger)]'
          : 'border-forest-line bg-[var(--soft)] text-[var(--ink)]'
      }`}
      role={kind === 'error' ? 'alert' : 'status'}
    >
      {message}
    </p>
  );
}
