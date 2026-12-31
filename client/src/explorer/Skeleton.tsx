import './skeleton.css';

export type Shape = 'rows' | 'videos' | 'channels' | 'video' | 'channel' | 'thumbnail' | 'profile';
function Lines({ avatar = false }: { avatar?: boolean }) {
  return (
    <div className="xp-sk-row">
      {avatar && <i className="xp-sk-avatar" />}
      <div>
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
export function Skeleton({
  shape = 'rows',
  count = shape === 'rows' ? 2 : 6,
}: {
  shape?: Shape;
  count?: number;
}) {
  const grid = shape === 'videos' || shape === 'channels';
  const items = grid || shape === 'rows' ? count : 1;
  return (
    <div
      role="status"
      aria-label={grid ? 'Loading results' : 'Loading content'}
      className={'xp-sk xp-sk-' + shape + (grid ? ' xp-grid' : '')}
    >
      {Array.from({ length: items }, (_, i) => (
        <div key={i} aria-hidden="true" className={shape === 'video' ? 'xp-columns' : undefined}>
          {shape === 'channel' || shape === 'channels' || shape === 'profile' ? (
            <>
              <i className="xp-sk-banner" />
              <Lines avatar />
              <div className="xp-sk-stats">
                <i />
                <i />
                <i />
              </div>
            </>
          ) : shape === 'rows' ? (
            <Lines avatar />
          ) : (
            <>
              <i className="xp-sk-media" />
              <div>
                <Lines />
                <Lines />
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
