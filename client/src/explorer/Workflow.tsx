import type { ReactNode } from 'react';
import { getApiErrorDetails } from '../utils/apiErrors';
import './studio.css';
const steps = ['Channel', 'Video', 'Comments', 'Insights', 'Ideas', 'Script', 'Record'];
export function Stage({ step, children }: { step: number; children: ReactNode }) {
  return (
    <>
      <Progress step={step} /> <div className="flow-stage">{children}</div>
    </>
  );
}
export function Problem({ error }: { error: unknown }) {
  return error ? (
    <p role="alert" className="xp-note">
      {getApiErrorDetails(error, 'Something went wrong. Please retry.').message}
    </p>
  ) : null;
}
export function conflict(error: unknown) {
  return !!error && typeof error === 'object' && 'status' in error && error.status === 409;
}
export type Selection = { userId: string; videoId: string; refresh: () => void };
export function Expired({ refresh }: { refresh: () => void }) {
  return (
    <Stage step={0}>
      <h2>Refresh your channel</h2>
      <p>Channel data expires after 30 days. Sync your uploads to continue.</p>
      <button className="xp-btn primary" onClick={refresh}>
        Refresh channel
      </button>
    </Stage>
  );
}

export function Progress({ step }: { step: number }) {
  return (
    <ol className="flow-steps" aria-label="Studio progress">
      {steps.map((name, i) => (
        <li key={name} aria-current={i === step ? 'step' : undefined} className={i < step ? 'done' : ''}>
          <span>{i < step ? '✓' : i + 1}</span>
          {name}
        </li>
      ))}
    </ol>
  );
}
