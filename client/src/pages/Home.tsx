import { useEffect, useState } from 'react';
import { getHealth } from '../services/apiClient';

type Status =
  | { kind: 'loading' }
  | { kind: 'connected'; message: string; db: 'connected' }
  | { kind: 'error'; message: string };

const principles = [
  {
    number: '01',
    title: 'Find the thread',
    description: 'Give an early idea a little room to become something clear.',
  },
  {
    number: '02',
    title: 'Shape the story',
    description: 'Bring structure to the thinking behind every video.',
  },
  {
    number: '03',
    title: 'Keep your pace',
    description: 'Make a creative practice that feels possible to return to.',
  },
];

const statusStyles = {
  loading: {
    badge: 'border-line text-muted',
    dot: 'bg-muted',
  },
  connected: {
    badge: 'border-forest-line text-forest',
    dot: 'bg-forest',
  },
  error: {
    badge: 'border-clay-line text-clay-dark',
    dot: 'bg-clay-dark',
  },
};

export default function Home() {
  const [status, setStatus] = useState<Status>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();

    getHealth(controller.signal)
      .then((response) => {
        setStatus({
          kind: 'connected',
          message: response.message,
          db: response.data.db,
        });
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

  const badgeLabel =
    status.kind === 'loading' ? 'Checking' : status.kind === 'connected' ? 'Available' : 'Unavailable';
  const statusStyle = statusStyles[status.kind];

  return (
    <main className="min-h-screen min-w-[320px] bg-paper text-ink antialiased" id="top">
      <div className="mx-auto w-full max-w-6xl px-[17px] sm:px-[26px] lg:px-[34px]">
        <header className="flex min-h-[76px] items-center justify-between border-b border-line sm:min-h-[94px]">
          <a className="inline-flex items-center gap-2.5 no-underline" href="/" aria-label="CreatorPilot home">
            <span className="grid h-[31px] w-[31px] place-items-center rounded-full bg-forest text-paper sm:h-[35px] sm:w-[35px]">
              <svg className="h-[23px] w-[23px]" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                <path d="M7 23.5V8.5h8.4a7.5 7.5 0 0 1 0 15H7Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
                <path d="M17 16h8" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
                <path d="m21.5 12 4 4-4 4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
              </svg>
            </span>
            <span className="font-display text-[19px] font-semibold tracking-[-0.045em] sm:text-[21px]">
              CreatorPilot
            </span>
          </a>

          <nav className="flex items-center gap-3 sm:gap-[35px]" aria-label="Main navigation">
            <a className="text-[9px] font-semibold tracking-wide text-[#55594f] no-underline hover:text-clay sm:text-xs" href="#approach">
              Our approach
            </a>
            <a className="text-[9px] font-semibold tracking-wide text-[#55594f] no-underline hover:text-clay sm:text-xs" href="#status">
              System status
            </a>
          </nav>
        </header>

        <section
          className="grid min-h-0 grid-cols-1 items-center gap-10 py-14 sm:gap-[52px] sm:py-[67px] lg:min-h-[615px] lg:grid-cols-[minmax(0,1fr)_minmax(380px,0.89fr)] lg:gap-[70px] lg:py-[77px] xl:gap-[112px]"
          aria-labelledby="hero-title"
        >
          <div className="max-w-[590px] pb-2">
            <p className="flex items-center gap-2.5 text-[10px] font-bold uppercase leading-relaxed tracking-[0.15em] text-forest before:h-px before:w-[21px] before:bg-clay before:content-['']">
              For the work behind the work
            </p>
            <h1 id="hero-title" className="mt-[25px] font-display text-[clamp(52px,13vw,64px)] font-normal leading-[0.99] tracking-[-0.055em] sm:text-[clamp(58px,8vw,82px)] lg:text-[clamp(58px,7.1vw,92px)]">
              Ideas deserve
              <br />
              a clearer way
              <br />
              <em className="text-clay">forward.</em>
            </h1>
            <p className="mt-[27px] max-w-[475px] text-sm leading-[1.85] text-muted sm:text-[15px]">
              CreatorPilot is being built to help independent creators move from a first spark to
              a considered plan—with practical AI support that keeps the creative direction yours.
            </p>
            <a
              className="mt-[30px] inline-flex items-center gap-[18px] border-b border-[#9b9b8e] pb-[7px] text-xs font-bold text-ink no-underline hover:border-clay"
              href="#approach"
            >
              A little about the idea
              <span className="text-base text-clay" aria-hidden="true">↘</span>
            </a>
          </div>

          <figure
            className="mx-auto w-full max-w-[520px] bg-paper-deep px-[15px] pt-[15px] sm:px-5 sm:pt-5 lg:mx-0"
            aria-label="An illustrated landscape representing a creative journey"
          >
            <div className="flex min-h-[27px] items-center justify-between text-[9px] font-bold tracking-[0.15em] text-[#696c60]">
              <span>CREATIVE FIELDNOTES</span>
              <span>№ 01</span>
            </div>
            <svg
              className="mt-3 block h-auto w-full"
              viewBox="0 0 600 530"
              role="img"
              aria-labelledby="landscape-title"
              xmlns="http://www.w3.org/2000/svg"
            >
              <title id="landscape-title">A quiet landscape with a path leading toward the horizon</title>
              <rect width="600" height="530" fill="#e8e4d8" />
              <circle cx="417" cy="151" r="67" fill="#c47b58" />
              <path d="M0 315c85-41 142-32 222 2 76 33 130 8 206-24 67-28 116-21 172 6v231H0V315Z" fill="#a9ae91" />
              <path d="M0 380c87-51 167-48 257-7 74 34 139 28 214-12 57-30 93-31 129-19v198H0V380Z" fill="#687762" />
              <path d="M0 465c91-45 169-45 255-13 104 39 190 17 264-20 33-16 60-22 81-21v116H0V465Z" fill="#354a3c" />
              <path d="M257 530c31-53 53-96 67-133 19-50 13-84-5-112" fill="none" stroke="#e8e4d8" strokeLinecap="round" strokeWidth="23" />
              <path d="M258 530c31-53 53-96 67-133 19-50 13-84-5-112" fill="none" stroke="#bd9b73" strokeDasharray="2 12" strokeLinecap="round" strokeWidth="2" />
              <path d="M0 305h600" stroke="#354a3c" strokeOpacity=".18" />
              <path d="M46 81h91M46 91h51" stroke="#354a3c" strokeLinecap="round" strokeOpacity=".35" />
              <path d="M521 415h37" stroke="#e8e4d8" strokeLinecap="round" strokeOpacity=".62" />
              <circle cx="73" cy="436" r="3" fill="#e8e4d8" fillOpacity=".75" />
              <circle cx="103" cy="426" r="2" fill="#e8e4d8" fillOpacity=".65" />
              <circle cx="482" cy="337" r="3" fill="#e8e4d8" fillOpacity=".65" />
            </svg>
            <figcaption className="flex min-h-12 items-center justify-between gap-3 text-xs italic text-[#65675e]">
              <span className="font-display">A practice, not a race.</span>
              <span className="text-[8px] not-italic tracking-wide sm:text-[9px]">Take the long view&nbsp; ↗</span>
            </figcaption>
          </figure>
        </section>

        <section
          className="grid grid-cols-1 gap-8 border-t border-line py-[58px] sm:gap-10 sm:py-[72px] lg:grid-cols-[minmax(250px,0.9fr)_minmax(0,1.1fr)] lg:gap-[100px] xl:gap-[145px]"
          id="approach"
          aria-labelledby="approach-title"
        >
          <div>
            <p className="text-[10px] font-bold uppercase leading-relaxed tracking-[0.15em] text-forest">
              A more thoughtful toolkit
            </p>
            <h2 id="approach-title" className="mt-[25px] font-display text-[clamp(37px,4.5vw,54px)] font-normal leading-[1.08] tracking-[-0.055em]">
              Good work takes
              <br />
              <em className="text-clay">more than an upload.</em>
            </h2>
            <p className="mt-5 max-w-[370px] text-[13px] leading-[1.8] text-muted">
              We imagine a calmer way to handle the many small decisions that surround making
              something worth sharing.
            </p>
          </div>

          <div className="self-center border-t border-line">
            {principles.map((principle) => (
              <article
                className="grid grid-cols-[35px_minmax(0,1fr)_20px] items-start gap-[15px] border-b border-line py-5"
                key={principle.number}
              >
                <span className="pt-[3px] font-display text-sm italic text-clay">{principle.number}</span>
                <div>
                  <h3 className="m-0 font-display text-[21px] font-medium tracking-[-0.025em]">
                    {principle.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">{principle.description}</p>
                </div>
                <span className="justify-self-end text-[13px] text-[#8d8a7f]" aria-hidden="true">↗</span>
              </article>
            ))}
          </div>
        </section>

        <section
          className="grid grid-cols-1 items-center gap-8 border-t border-line py-[58px] sm:gap-10 sm:py-[68px] lg:grid-cols-[minmax(250px,0.9fr)_minmax(0,1.1fr)] lg:gap-[100px] xl:gap-[145px]"
          id="status"
          aria-labelledby="status-title"
        >
          <div>
            <p className="text-[10px] font-bold uppercase leading-relaxed tracking-[0.15em] text-forest">
              The foundations
            </p>
            <h2 id="status-title" className="mt-[25px] font-display text-[clamp(37px,4.5vw,54px)] font-normal leading-[1.08] tracking-[-0.055em]">
              Thoughtfully made,
              <br />
              <em className="text-clay">from the ground up.</em>
            </h2>
            <p className="mt-5 max-w-[370px] text-[13px] leading-[1.8] text-muted">
              A small live check of the service supporting this page. Its status comes directly
              from the CreatorPilot API.
            </p>
          </div>

          <div className="border border-paper-line bg-white/30 p-[21px] sm:p-[27px_29px_24px]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="m-0 text-[9px] font-bold uppercase tracking-[0.14em] text-muted">
                  Live connection
                </p>
                <h3 className="mt-[7px] font-display text-[25px] font-medium tracking-[-0.035em]">
                  System status
                </h3>
              </div>
              <span
                className={`mt-0.5 inline-flex items-center gap-[7px] whitespace-nowrap border px-2.5 py-[7px] text-[10px] font-bold ${statusStyle.badge}`}
                aria-live="polite"
              >
                <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`} aria-hidden="true" />
                {badgeLabel}
              </span>
            </div>

            <div className="mt-[23px] flex items-center gap-3 border-y border-line py-[15px]">
              <span className="grid h-[31px] w-[31px] flex-none place-items-center bg-[#e6e3d8] text-forest" aria-hidden="true">
                <svg className="h-[19px] w-[19px]" viewBox="0 0 24 24" fill="none">
                  <ellipse cx="12" cy="5.5" rx="7.5" ry="3" stroke="currentColor" strokeWidth="1.35" />
                  <path d="M4.5 5.5v13c0 1.65 3.36 3 7.5 3s7.5-1.35 7.5-3v-13" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.35" />
                  <path d="M4.5 12c0 1.65 3.36 3 7.5 3s7.5-1.35 7.5-3" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.35" />
                </svg>
              </span>
              <span className="text-xs font-bold">MongoDB</span>
              <span
                className={`ml-auto text-[11px] capitalize ${
                  status.kind === 'connected' ? 'text-forest' : status.kind === 'error' ? 'text-clay-dark' : 'text-muted'
                }`}
              >
                {status.kind === 'loading'
                  ? 'Checking…'
                  : status.kind === 'connected'
                    ? status.db
                    : 'Unavailable'}
              </span>
            </div>

            <p className="mt-[15px] min-h-5 text-[11px] leading-relaxed text-muted" aria-live="polite">
              {status.kind === 'loading'
                ? 'Checking the API and database connection…'
                : status.message}
            </p>
          </div>
        </section>

        <footer className="flex min-h-[76px] flex-wrap items-center justify-between gap-x-4 gap-y-[7px] border-t border-line py-[17px] text-[#72746b] sm:gap-6">
          <a className="font-display text-[17px] font-semibold tracking-[-0.045em] text-ink no-underline" href="/">
            CreatorPilot
          </a>
          <span className="basis-full font-display text-[13px] italic sm:basis-auto">
            Make room for the work that matters.
          </span>
          <a className="text-[10px] font-semibold text-[#565a51] no-underline hover:text-clay" href="#top">
            Back to top ↑
          </a>
        </footer>
      </div>
    </main>
  );
}
