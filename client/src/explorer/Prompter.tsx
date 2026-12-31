import { useCopy } from './ScriptLanguage';
import { useEffect, useRef, useState } from 'react';

export function Prompter({ content }: { content: string }) {
  const { t } = useCopy();
  const modal = useRef<HTMLDialogElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const [running, play] = useState(false);
  const [speed, setSpeed] = useState(35);
  const [size, setSize] = useState(36);
  const [mirror, flip] = useState(false);
  const [ended, end] = useState(false);
  function reset() {
    play(false);
    end(false);
    if (text.current) text.current.scrollTop = 0;
  }
  useEffect(() => {
    if (!running || !text.current) return;
    const el = text.current;
    let frame = 0;
    let last = performance.now();
    let y = el.scrollTop;
    function advance(now: number) {
      if (Math.abs(el.scrollTop - y) > 1) y = el.scrollTop;
      y += (Math.min(100, now - last) * speed) / 1000;
      last = now;
      el.scrollTop = y;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 1) {
        play(false);
        end(true);
        return;
      }
      frame = requestAnimationFrame(advance);
    }
    frame = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(frame);
  }, [running, speed, size]);
  return (
    <>
      <button
        disabled={!content.trim()}
        onClick={() => {
          modal.current?.showModal();
          reset();
        }}
      >
        {t('Teleprompter')}
      </button>
      <dialog className="xp-prompter" ref={modal} onClose={reset} aria-label={t('Teleprompter')}>
        <div className="xp-row">
          <h2>{t('Teleprompter')}</h2>
          <button onClick={() => modal.current?.close()}>{t('Close')}</button>
        </div>
        <div
          className="xp-reader"
          ref={text}
          style={{ fontSize: size, transform: mirror ? 'scaleX(-1)' : undefined }}
        >
          {content}
        </div>
        <div className="xp-controls">
          <button
            onClick={() => {
              if (ended) reset();
              play(!running);
            }}
          >
            {t(running ? 'Pause' : ended ? 'Replay' : 'Start')}
          </button>
          <button onClick={reset}>{t('Reset')}</button>
          <label>
            {t('Speed')}{' '}
            <input
              type="range"
              min="10"
              max="110"
              value={speed}
              onChange={(e) => setSpeed(+e.target.value)}
            />
          </label>
          <label>
            {t('Text size')}{' '}
            <input type="range" min="22" max="70" value={size} onChange={(e) => setSize(+e.target.value)} />
          </label>
          <label>
            <input type="checkbox" checked={mirror} onChange={(e) => flip(e.target.checked)} /> {t('Mirror')}
          </label>
        </div>
      </dialog>
    </>
  );
}
