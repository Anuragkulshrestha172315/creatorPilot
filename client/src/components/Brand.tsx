import { Link } from 'react-router-dom';

export default function Brand() {
  return (
    <Link
      className="inline-flex items-center gap-2.5 text-ink no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-clay focus-visible:outline-offset-4"
      to="/"
      aria-label="CreatorPilot home"
    >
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
    </Link>
  );
}
