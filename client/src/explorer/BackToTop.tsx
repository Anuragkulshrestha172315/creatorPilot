import { useScrollTo } from './ScrollMotion';
import { useEffect, useState } from 'react';
export function BackToTop() {
  const scrollTo = useScrollTo();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const update = () => setVisible(window.scrollY > Math.min(480, window.innerHeight));
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  return visible ? (
    <button
      className="xp-top xp-btn"
      type="button"
      aria-label="Back to top"
      onClick={() => {
        document.querySelector<HTMLElement>('.xp-brand')?.focus({ preventScroll: true });
        scrollTo(0);
      }}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M5 11l7-7 7 7M12 4v16" />
      </svg>
    </button>
  ) : null;
}
