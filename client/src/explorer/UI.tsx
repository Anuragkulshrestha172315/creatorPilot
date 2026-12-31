import { Skeleton, type Shape } from './Skeleton';
import { Link, useLocation } from 'react-router-dom';
import { getApiErrorDetails } from '../utils/apiErrors';
import type { YouTubeThumbnails } from '../types/youtube';
import type { Card } from './api';
export const thumb = (images?: YouTubeThumbnails) =>
  images?.medium?.url || images?.high?.url || images?.default?.url;
export const count = (n?: number | null) =>
  n == null ? '—' : Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
export const full = (n?: number | null) => (n == null ? 'Unavailable' : n.toLocaleString('en-US'));
export const date = (s: string) =>
  s
    ? new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : 'Unknown';
export function duration(s: number | null) {
  if (!s) return '';
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .slice(s >= 3600 ? 0 : 1)
    .map((x, i) => (i ? String(x).padStart(2, '0') : String(x)))
    .join(':');
}
const paths = {
  person: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 7 0 0 1 16 0',
  sliders: 'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  graph: 'M3 3v18h18M8 16v-5m5 5V5m5 11V9',
  shield: 'M12 2l8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5zM8 12l3 3 5-6',
  exit: 'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
  compare: 'M3 5h7v14H3z M14 5h7v14h-7z',
  bookmark: 'M5 3h14v18l-7-5-7 5z',
  search: 'M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  discover: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M16 8l-2.5 5.5L8 16l2.5-5.5z',
  channel: 'M3 6h18v14H3z M7 3h10 M10 10l5 3-5 3z',
  script: 'M14 3H5v18h14V8z M14 3v5h5 M9 12h6 M9 16h4',
  shuffle: 'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3 M3 18h2c2 0 3-1 5-3m4-6c1-2 3-3 5-3h2m-3-3 3 3-3 3',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  back: 'M19 12H5m6 6-6-6 6-6',
  up: 'M6 18 18 6M7 6h11v11',
  spark: 'm10 4 2.3 6.6L19 13l-6.7 2.3L10 22l-2.3-6.7L1 13l6.7-2.4zM19 2v6m-3-3h6',
  plus: 'M5 12h14M12 5v14',
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Status({ error, retry, shape }: { shape?: Shape; error?: unknown; retry?: () => void }) {
  return error ? (
    <div className="xp-note" role="alert">
      {getApiErrorDetails(error, 'Unable to load YouTube.').message}{' '}
      {retry && <button onClick={retry}>Retry</button>}
    </div>
  ) : (
    <Skeleton shape={shape} />
  );
}
export function Login({ label = 'Sign in', resume }: { label?: string; resume?: unknown }) {
  const loc = useLocation();
  return (
    <Link className="xp-btn primary" state={{ from: loc.pathname + loc.search, resume }} to="/login">
      {label}
      <Icon name="arrow" />
    </Link>
  );
}
export function Portrait({ url, title }: { url?: string; title: string }) {
  return (
    <div className="xp-avatar">
      {url ? (
        <img
          src={url}
          alt=""
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.hidden = true;
          }}
        />
      ) : null}
      <span aria-hidden="true">{title.slice(0, 1)}</span>
    </div>
  );
}
export function CoverImage({ src, eager = false }: { src: string; eager?: boolean }) {
  return (
    <span key={src} className="xp-image" aria-hidden="true">
      <img
        loading={eager ? 'eager' : 'lazy'}
        src={src}
        alt=""
        referrerPolicy="no-referrer"
        onLoad={(e) => {
          e.currentTarget.dataset.ready = 'true';
        }}
        onError={(e) => {
          e.currentTarget.hidden = true;
        }}
      />
    </span>
  );
}
export function ChannelCard({ item }: { item: Card }) {
  const s = item.statistics;
  return (
    <Link to={'/channel/' + item.id} className="xp-card">
      <div className="xp-cover">{item.banner && <CoverImage src={item.banner} />}</div>
      <div className="xp-identity">
        <Portrait url={thumb(item.snippet.thumbnails)} title={item.snippet.title} />
        <div>
          <h3>{item.snippet.title}</h3>
          <p>{item.snippet.customUrl || 'YouTube channel'}</p>
        </div>
        <Icon name="up" />
      </div>
      <div className="xp-numbers">
        {[
          ['Subscribers', s.subscriberCount],
          ['Views', s.viewCount],
          ['Videos', s.videoCount],
        ].map(([k, n]) => (
          <div key={k} title={full(n as number)}>
            <strong>{count(n as number)}</strong>
            {k}
          </div>
        ))}
      </div>
    </Link>
  );
}
export function Chart({
  points,
  label,
}: {
  points: { label: string; value: number | null }[];
  label: string;
}) {
  const filtered = points.filter((d): d is { label: string; value: number } => d.value != null);
  if (!filtered.length) return <p className="xp-note">No {label.toLowerCase()} data available.</p>;
  const values = filtered.map((d) => d.value);
  const max = Math.max(...values),
    min = Math.min(...values);
  const scaled = filtered.map((d, i) => ({
    x: filtered.length === 1 ? 300 : 8 + (584 * i) / (filtered.length - 1),
    y: max === min ? 65 : 120 - ((d.value - min) * 106) / (max - min),
  }));
  const line = scaled.map((p) => p.x + ',' + p.y).join(' ');
  return (
    <div className="xp-chart">
      <div className="xp-row">
        <strong>{label}</strong>
        <span>
          {count(min)} – {count(max)}
        </span>
      </div>
      <svg viewBox="0 0 600 140" role="img" aria-label={label + ' by date'}>
        {[15, 50, 85, 120].map((y) => (
          <line key={y} x1={0} x2={600} y1={y} y2={y} stroke="var(--edge)" strokeDasharray="4 4" />
        ))}
        {scaled.length > 1 && (
          <>
            <polygon points={'8,135 ' + line + ' 592,135'} fill="#6955eb" opacity=".08" />
            <polyline
              points={line}
              fill="none"
              stroke="var(--purple)"
              strokeWidth={2.6}
              strokeLinejoin="round"
            />
          </>
        )}
        {scaled.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={scaled.length > 50 ? 2 : 3.6} fill="var(--purple)">
            <title>{filtered[i].label + ' · ' + full(filtered[i].value)}</title>
          </circle>
        ))}
      </svg>
      <div className="xp-row">
        <span>{filtered[0].label}</span>
        <span>{filtered.at(-1)?.label}</span>
      </div>
      <details>
        <summary>View data</summary>
        {filtered.map((item, i) => (
          <div key={i} className="xp-row">
            <span>{item.label}</span>
            <b>{full(item.value)}</b>
          </div>
        ))}
      </details>
    </div>
  );
}
