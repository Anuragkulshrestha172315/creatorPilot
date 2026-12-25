interface AuthFeedbackProps {
  message: string;
  kind: 'error' | 'success';
}

export default function AuthFeedback({ message, kind }: AuthFeedbackProps) {
  return (
    <p
      className={`border px-3.5 py-3 text-sm leading-6 ${
        kind === 'error'
          ? 'border-clay-line bg-[#f7ebe5] text-clay-dark'
          : 'border-forest-line bg-[#edf1e8] text-forest'
      }`}
      role={kind === 'error' ? 'alert' : 'status'}
    >
      {message}
    </p>
  );
}
