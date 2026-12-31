import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Video } from '../types/youtube';
import { date, duration, full, Icon, thumb } from './UI';

type Selection = { videos: Video[]; toggle: (v: Video) => void };
const SelectionContext = createContext<Selection | null>(null);
export function CompareButton({ video }: { video: Video }) {
  const selection = useContext(SelectionContext);
  if (!selection) return null;
  const active = selection.videos.some((v) => v.id === video.id);
  return (
    <button
      className="xp-compare"
      aria-pressed={active}
      disabled={!active && selection.videos.length >= 3}
      onClick={() => selection.toggle(video)}
    >
      <Icon name="compare" />
      {active ? 'Added' : 'Compare'}
    </button>
  );
}
const metrics = [
  ['viewCount', 'Views'],
  ['likeCount', 'Likes'],
  ['commentCount', 'Comments'],
] as const;
export function Comparison({ children }: { children: ReactNode }) {
  const [videos, set] = useState<Video[]>([]);
  const modal = useRef<HTMLDialogElement>(null);
  function toggle(video: Video) {
    set((current) =>
      current.some((v) => v.id === video.id)
        ? current.filter((v) => v.id !== video.id)
        : [...current, video].slice(0, 3),
    );
  }
  return (
    <SelectionContext.Provider value={{ videos, toggle }}>
      {children}
      {videos.length > 0 && (
        <aside className="xp-tray" aria-label="Video comparison">
          <div className="xp-tools">
            {videos.map((v) => (
              <button
                key={v.id}
                title={'Remove ' + v.snippet.title}
                aria-label={'Remove ' + v.snippet.title}
                onClick={() => toggle(v)}
              >
                <img src={thumb(v.snippet.thumbnails)} alt="" />
                <span>×</span>
              </button>
            ))}
          </div>
          <button className="xp-btn primary" onClick={() => modal.current?.showModal()}>
            Compare ({videos.length}/3)
          </button>
          <button className="xp-back" onClick={() => set([])}>
            Clear
          </button>
        </aside>
      )}
      <dialog ref={modal} className="xp-comparison" aria-labelledby="comparison-heading">
        <div className="xp-row">
          <h2 id="comparison-heading">Compare videos</h2>
          <button className="xp-btn" onClick={() => modal.current?.close()}>
            Close
          </button>
        </div>
        <p>
          {videos.length === 1
            ? 'Add another video from Discover or a channel to compare.'
            : 'Lifetime totals from YouTube. Older videos have had more time to accumulate views.'}
        </p>
        <div className="xp-table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Video</th>
                {videos.map((v) => (
                  <th key={v.id} scope="col">
                    <Link to={'/video/' + v.id} onClick={() => modal.current?.close()}>
                      <img alt="" src={thumb(v.snippet.thumbnails)} />
                      {v.snippet.title}
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Channel</th>
                {videos.map((v) => (
                  <td key={v.id}>
                    <Link to={'/channel/' + v.snippet.channelId} onClick={() => modal.current?.close()}>
                      {v.snippet.channelTitle}
                    </Link>
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Published</th>
                {videos.map((v) => (
                  <td key={v.id}>{date(v.snippet.publishedAt)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Duration</th>
                {videos.map((v) => (
                  <td key={v.id}>{duration(v.contentDetails.durationSeconds) || '—'}</td>
                ))}
              </tr>
              {metrics.map(([key, label]) => {
                const max = Math.max(0, ...videos.map((v) => v.statistics[key] ?? 0));
                return (
                  <tr key={key}>
                    <th scope="row">{label}</th>
                    {videos.map((v) => (
                      <td key={v.id}>
                        {full(v.statistics[key])}
                        {max > 0 && v.statistics[key] != null && (
                          <progress aria-label={label} max={max} value={v.statistics[key]} />
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </dialog>
    </SelectionContext.Provider>
  );
}
