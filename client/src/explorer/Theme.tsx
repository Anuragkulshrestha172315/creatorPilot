import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import './theme.css';

function subscribe(refresh: () => void) {
  window.addEventListener('creatorpilot-theme', refresh);
  return () => window.removeEventListener('creatorpilot-theme', refresh);
}
export function ThemeToggle() {
  const root = document.documentElement;
  const dark = useSyncExternalStore(subscribe, () => root.dataset.theme === 'dark');
  function toggle(button: HTMLButtonElement) {
    const theme = dark ? 'light' : 'dark';
    function apply() {
      root.dataset.theme = theme;
      root.style.colorScheme = theme;
      root.style.backgroundColor = theme === 'dark' ? '#10121d' : '#f7f8fc';
      flushSync(() => {
        window.dispatchEvent(new Event('creatorpilot-theme'));
      });
      try {
        localStorage.setItem('creatorpilot.theme', theme);
      } catch {
        /* Session-only theme. */
      }
    }
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      apply();
      return;
    }
    const rect = button.getBoundingClientRect();
    const x = rect.left + rect.width / 2,
      y = rect.top + rect.height / 2;
    const distance = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.style.setProperty('--wave-x', x + 'px');
    root.style.setProperty('--wave-y', y + 'px');
    root.style.setProperty('--wave-end', distance + 64 + 'px');
    document.startViewTransition(apply);
  }
  return (
    <button
      type="button"
      className="xp-theme"
      role="switch"
      aria-label="Dark mode"
      aria-checked={dark}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={(e) => toggle(e.currentTarget)}
    >
      <svg
        width="21"
        height="21"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
          </>
        ) : (
          <path d="M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z" />
        )}
      </svg>
    </button>
  );
}
