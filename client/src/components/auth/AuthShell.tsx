import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Brand from '../Brand';

interface AuthShellProps {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}

export default function AuthShell({
  eyebrow,
  title,
  description,
  children,
}: AuthShellProps) {
  return (
    <div className="min-h-screen bg-paper text-ink antialiased">
      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-[17px] sm:px-[26px] lg:px-[34px]">
        <header className="flex min-h-[76px] items-center justify-between border-b border-line sm:min-h-[94px]">
          <Brand />
          <Link
            className="text-xs font-semibold text-muted no-underline hover:text-clay focus-visible:outline focus-visible:outline-2 focus-visible:outline-clay focus-visible:outline-offset-4"
            to="/"
          >
            Back to home
          </Link>
        </header>

        <main className="grid flex-1 grid-cols-1 items-stretch lg:grid-cols-[minmax(0,1fr)_minmax(380px,0.82fr)]">
          <section className="flex flex-col justify-center border-b border-line py-10 lg:border-b-0 lg:border-r lg:py-16 lg:pr-16 xl:pr-24">
            <p className="flex items-center gap-2.5 text-[10px] font-bold uppercase leading-relaxed tracking-[0.15em] text-forest before:h-px before:w-[21px] before:bg-clay before:content-['']">
              The work before the work
            </p>
            <h1 className="mt-6 max-w-xl font-display text-4xl font-normal leading-[1.05] tracking-[-0.05em] sm:text-5xl xl:text-6xl">
              Make room for
              <br />
              <em className="text-clay">what&apos;s next.</em>
            </h1>
            <p className="mt-6 max-w-md text-sm leading-7 text-muted">
              CreatorPilot is being built to help independent creators bring early ideas into
              focus, with practical AI support that leaves the creative direction in your hands.
            </p>
            <p className="mt-8 font-display text-sm italic text-forest">
              A practice, not a race.
            </p>
          </section>

          <section className="flex items-center py-12 lg:py-16 lg:pl-14 xl:pl-20">
            <div className="mx-auto w-full max-w-md">
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-forest">
                {eyebrow}
              </p>
              <h2 className="mt-3 font-display text-3xl font-normal tracking-[-0.04em] sm:text-4xl">
                {title}
              </h2>
              <p className="mt-3 text-sm leading-6 text-muted">{description}</p>
              <div className="mt-8">{children}</div>
            </div>
          </section>
        </main>

        <footer className="flex min-h-[68px] items-center justify-between gap-4 border-t border-line text-xs text-muted">
          <span className="font-display italic">Make room for the work that matters.</span>
          <Link
            className="font-semibold text-muted no-underline hover:text-clay focus-visible:outline focus-visible:outline-2 focus-visible:outline-clay focus-visible:outline-offset-4"
            to="/"
          >
            CreatorPilot
          </Link>
        </footer>
      </div>
    </div>
  );
}
