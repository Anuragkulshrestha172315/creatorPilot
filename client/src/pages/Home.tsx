import { useEffect, useState } from 'react';
import { getHealth } from '../services/apiClient';

type Status =
  | { kind: 'loading' }
  | { kind: 'connected'; message: string }
  | { kind: 'error'; message: string };

export default function Home() {
  const [status, setStatus] = useState<Status>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();

    getHealth(controller.signal)
      .then((response) => {
        setStatus({ kind: 'connected', message: response.message });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }

        setStatus({
          kind: 'error',
          message: error instanceof Error ? error.message : 'Unable to reach the API.',
        });
      });

    return () => controller.abort();
  }, []);

  const isConnected = status.kind === 'connected';
  const badgeLabel =
    status.kind === 'loading' ? 'Checking' : isConnected ? 'Operational' : 'Unavailable';

  return (
    <main className="relative min-h-screen overflow-hidden bg-ink px-6 py-8 text-zinc-100 sm:px-10 lg:px-16">
      <div className="pointer-events-none absolute -right-40 -top-56 h-[34rem] w-[34rem] rounded-full bg-lime-400/[0.07] blur-[120px]" />

      <div className="relative mx-auto flex min-h-[calc(100vh-4rem)] max-w-7xl flex-col">
        <header className="flex items-center justify-between border-b border-line pb-6">
          <a className="flex items-center gap-3 text-sm font-semibold tracking-wide" href="/">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-ink">
              <span className="text-lg font-black">C</span>
            </span>
            CreatorPilot
          </a>
          <span className="rounded-full border border-line px-3 py-1.5 text-xs text-zinc-400">
            DAY 1 · PROJECT SETUP
          </span>
        </header>

        <section className="grid flex-1 items-center gap-14 py-20 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="max-w-2xl">
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.24em] text-lime-300">
              Your creative command center
            </p>
            <h1 className="text-5xl font-semibold leading-[1.08] tracking-tight sm:text-7xl">
              Make room
              <br />
              for your <span className="text-lime-300">next idea.</span>
            </h1>
            <p className="mt-7 max-w-lg text-base leading-7 text-zinc-400 sm:text-lg">
              A calmer workspace for the people behind the videos. CreatorPilot is getting ready
              for takeoff.
            </p>
            <div className="mt-10 flex items-center gap-3 text-sm text-zinc-400">
              <span className="h-px w-8 bg-lime-300" />
              Built for the next upload
            </div>
          </div>

          <section
            aria-labelledby="system-status-title"
            className="rounded-3xl border border-line bg-panel/90 p-6 shadow-2xl shadow-black/30 sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-zinc-500">
                  System check
                </p>
                <h2 id="system-status-title" className="mt-2 text-2xl font-semibold">
                  All systems
                  <br />
                  <span className="text-zinc-400">start somewhere.</span>
                </h2>
              </div>
              <span
                className={`mt-1 flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs ${
                  isConnected
                    ? 'border-lime-300/20 bg-lime-300/10 text-lime-200'
                    : status.kind === 'error'
                      ? 'border-rose-300/20 bg-rose-300/10 text-rose-200'
                      : 'border-zinc-700 bg-zinc-800/60 text-zinc-300'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isConnected
                      ? 'bg-lime-300'
                      : status.kind === 'error'
                        ? 'bg-rose-300'
                        : 'bg-zinc-400'
                  }`}
                />
                {badgeLabel}
              </span>
            </div>

            <div className="my-7 h-px bg-line" />

            <div className="flex items-center justify-between rounded-2xl border border-line bg-black/20 px-4 py-4">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-zinc-800 text-lg">
                  ◈
                </span>
                <div>
                  <p className="text-sm font-medium">MongoDB</p>
                  <p className="mt-1 text-xs text-zinc-500">Primary database</p>
                </div>
              </div>
              <span className="text-sm text-zinc-300">
                {status.kind === 'loading'
                  ? 'Checking…'
                  : isConnected
                    ? 'Connected'
                    : 'Not connected'}
              </span>
            </div>

            <p aria-live="polite" className="mt-4 min-h-10 text-sm leading-6 text-zinc-400">
              {status.kind === 'loading'
                ? 'Checking the API and database connection…'
                : status.message}
            </p>
          </section>
        </section>

        <footer className="flex items-center justify-between border-t border-line pt-5 text-xs text-zinc-600">
          <span>CreatorPilot</span>
          <span>One step closer to your next great video.</span>
        </footer>
      </div>
    </main>
  );
}
