import { Link } from 'react-router-dom';
import Brand from '../components/Brand';

const principles = [
  {
    number: '01',
    title: 'Video ideas',
    description: 'We’re building tools to help explore ideas for your next YouTube video.',
  },
  {
    number: '02',
    title: 'Scripts',
    description: 'Script support is being planned to help shape each story.',
  },
  {
    number: '03',
    title: 'Titles & descriptions',
    description: 'Tools for writing titles and descriptions are in development.',
  },
];

export default function Home() {
  return (
    <main className="min-h-screen min-w-[320px] bg-paper text-ink antialiased" id="top">
      <div className="mx-auto w-full max-w-6xl px-[17px] sm:px-[26px] lg:px-[34px]">
        <header className="flex min-h-[76px] items-center justify-between border-b border-line sm:min-h-[94px]">
          <Brand />

          <nav className="flex items-center gap-2 sm:gap-4 lg:gap-[35px]" aria-label="Main navigation">
            <a className="hidden text-xs font-semibold tracking-wide text-[#55594f] no-underline hover:text-clay focus-visible:outline focus-visible:outline-2 focus-visible:outline-clay focus-visible:outline-offset-4 lg:inline" href="#approach">
              Our approach
            </a>
            <Link
              className="px-2 py-2 text-[10px] font-semibold text-forest no-underline hover:text-clay focus-visible:outline focus-visible:outline-2 focus-visible:outline-clay focus-visible:outline-offset-2 sm:px-2.5 sm:text-xs"
              to="/login"
            >
              Log in
            </Link>
            <Link
              className="border border-forest bg-forest px-2.5 py-2 text-[10px] font-semibold text-paper no-underline hover:border-clay hover:bg-clay focus-visible:outline focus-visible:outline-2 focus-visible:outline-clay focus-visible:outline-offset-2 sm:px-3.5 sm:text-xs"
              to="/register"
            >
              Get started
            </Link>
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
              AI assistant
              <br />
              for YouTube
              <br />
              <em className="text-clay">creators.</em>
            </h1>
            <p className="mt-[27px] max-w-[475px] text-sm leading-[1.85] text-muted sm:text-[15px]">
              CreatorPilot is being built as an AI assistant for YouTube creators, with planned
              support for video ideas, scripts, titles and descriptions.
            </p>
            <a
              className="mt-[30px] inline-flex items-center gap-[18px] border-b border-[#9b9b8e] pb-[7px] text-xs font-bold text-ink no-underline hover:border-clay focus-visible:outline focus-visible:outline-2 focus-visible:outline-clay focus-visible:outline-offset-4"
              href="#approach"
            >
              What we’re building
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
              What we’re building
            </p>
            <h2 id="approach-title" className="mt-[25px] font-display text-[clamp(37px,4.5vw,54px)] font-normal leading-[1.08] tracking-[-0.055em]">
              Plan each
              <br />
              <em className="text-clay">YouTube video.</em>
            </h2>
            <p className="mt-5 max-w-[370px] text-[13px] leading-[1.8] text-muted">
              CreatorPilot is being built to help with the steps behind a video: finding an idea,
              shaping a script, and preparing its title and description.
            </p>
          </div>

          <div className="self-center border-t border-line">
            {principles.map((principle) => (
              <article
                className="grid grid-cols-[35px_minmax(0,1fr)] items-start gap-[15px] border-b border-line py-5"
                key={principle.number}
              >
                <span className="pt-[3px] font-display text-sm italic text-clay">{principle.number}</span>
                <div>
                  <h3 className="m-0 font-display text-[21px] font-medium tracking-[-0.025em]">
                    {principle.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">{principle.description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <footer className="flex min-h-[76px] flex-wrap items-center justify-between gap-x-4 gap-y-[7px] border-t border-line py-[17px] text-[#72746b] sm:gap-6">
          <a className="font-display text-[17px] font-semibold tracking-[-0.045em] text-ink no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-clay focus-visible:outline-offset-4" href="/">
            CreatorPilot
          </a>
          <span className="basis-full font-display text-[13px] italic sm:basis-auto">
            Make room for the work that matters.
          </span>
          <a className="text-[10px] font-semibold text-[#565a51] no-underline hover:text-clay focus-visible:outline focus-visible:outline-2 focus-visible:outline-clay focus-visible:outline-offset-4" href="#top">
            Back to top ↑
          </a>
        </footer>
      </div>
    </main>
  );
}
