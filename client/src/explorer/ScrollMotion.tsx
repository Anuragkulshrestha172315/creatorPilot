import type Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { createContext, useContext, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { useLocation } from 'react-router-dom';
import './motion.css';

const ScrollContext = createContext<RefObject<Lenis | null> | null>(null);

export function useScrollTo() {
  const engine = useContext(ScrollContext);
  return (target: HTMLElement | 0) => {
    const lenis = engine?.current;
    if (lenis) {
      lenis.resize();
      lenis.scrollTo(target, { offset: target ? -20 : 0, duration: 0.8, easing: (t) => 1 - (1 - t) ** 4 });
    } else if (target) target.scrollIntoView();
    else window.scrollTo({ top: 0 });
  };
}

// Register new batches without querying the entire feed on every scroll or render.
const components = [
  '.xp-intro',
  '.xp-section',
  '.xp-pick',
  '.xp-box:not(.xp-follow)',
  '.xp-grid:not(.xp-sk) > *',
  '.xp-follow-grid > a',
  '.xp-follow > .xp-numbers',
  '.xp-chart',
  '.studio > article',
  '.xp-draft',
  '.xp footer',
].join(',');

function observeComponents(root: HTMLElement) {
  if (!window.IntersectionObserver) return;
  const seen = new WeakSet<Element>();
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || !target.isConnected) continue;
      observer.unobserve(target);
      seen.add(target);
      if (!target.matches(':focus-within')) target.classList.add('xp-reveal');
    }
  });
  function watch(node: Element) {
    if (!seen.has(node)) observer.observe(node);
  }
  function visit(node: Node, added: boolean) {
    if (!(node instanceof HTMLElement)) return;
    const handle = added ? watch : (item: Element) => observer.unobserve(item);
    // A removed grid item no longer matches its parent selector.
    if (!added || node.matches(components)) handle(node);
    node.querySelectorAll(components).forEach(handle);
  }
  visit(root, true);
  const changes = new MutationObserver((records) => {
    for (const record of records) {
      record.removedNodes.forEach((node) => visit(node, false));
      record.addedNodes.forEach((node) => visit(node, true));
    }
  });
  changes.observe(root, { subtree: true, childList: true });
  return () => {
    changes.disconnect();
    observer.disconnect();
  };
}

export function ScrollMotion({ children }: { children: ReactNode }) {
  const engine = useRef<Lenis | null>(null);
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let stop = () => {};
    function configure() {
      stop();
      if (motion.matches) return;
      const release = observeComponents(document.getElementById('root')!);
      let active = true;
      stop = () => {
        active = false;
        release?.();
        engine.current?.destroy();
        engine.current = null;
      };
      // Keep scrolling native while the optional animation engine downloads.
      void import('lenis').then(
        ({ default: Lenis }) => {
          if (!active) return;
          engine.current = new Lenis({
            autoRaf: true,
            lerp: 0.125,
            smoothWheel: true,
            syncTouch: false,
            allowNestedScroll: true,
            prevent: (node) => node.matches('dialog, textarea, select, [contenteditable="true"]'),
          });
        },
        () => {
          /* Offline or stale asset. Native scrolling is still available. */
        },
      );
    }
    configure();
    motion.addEventListener('change', configure);
    return () => {
      motion.removeEventListener('change', configure);
      stop();
    };
  }, []);
  useLayoutEffect(() => {
    // Cancel wheel momentum when changing pages, without resetting on pagination.
    if (engine.current) engine.current.scrollTo(0, { immediate: true });
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return <ScrollContext.Provider value={engine}>{children}</ScrollContext.Provider>;
}
