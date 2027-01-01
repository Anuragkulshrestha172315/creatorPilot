import { Skeleton } from './Skeleton';
import { useEffect, useRef } from 'react';

export function shuffled<T>(list: T[]) {
  const copy = [...list];
  for (let n = copy.length - 1; n > 0; n--) {
    const idx = Math.floor(Math.random() * (n + 1));
    [copy[n], copy[idx]] = [copy[idx], copy[n]];
  }
  return copy;
}

export function unique<T extends { id: string }>(items: T[]) {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

type Props = { label: string; count: number; load: () => void; busy?: boolean; failed?: boolean };
export function LoadMore({ label, count, load, busy, failed }: Props) {
  const button = useRef<HTMLButtonElement>(null);
  const latest = useRef(load);
  const attempted = useRef<number | null>(null);
  useEffect(() => {
    latest.current = load;
  }, [load]);
  useEffect(() => {
    const node = button.current;
    if (
      !node ||
      busy ||
      failed ||
      !count ||
      attempted.current === count ||
      typeof IntersectionObserver === 'undefined'
    )
      return;
    let active = true;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!active || !entries.some((entry) => entry.isIntersecting)) return;
        active = false;
        observer.disconnect();
        // If YouTube returns only duplicates or filtered items, require a click before trying again.
        attempted.current = count;
        latest.current();
      },
      { rootMargin: '0px 0px 320px 0px' },
    );
    observer.observe(node);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [busy, failed, count]);
  return (
    <div aria-live="polite">
      {busy && !failed && (
        <Skeleton
          shape={label === 'videos' ? 'videos' : label === 'channels' ? 'channels' : 'rows'}
          count={label === 'videos' || label === 'channels' ? 3 : 1}
        />
      )}
      {failed && <p role="alert">Could not load more {label}. Your current results are still here.</p>}
      <button
        className="xp-btn xp-more"
        ref={button}
        disabled={busy}
        onClick={() => {
          attempted.current = count;
          load();
        }}
      >
        {busy ? 'Loading…' : failed ? 'Retry' : 'Load more ' + label}
      </button>
    </div>
  );
}
