import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Video } from '../../types/youtube';
import { useChannelData } from '../../hooks/useChannelData';

export function PageHeading({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="dashboard-page-heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function formatCount(value: string | null | undefined): string {
  if (value === null || value === undefined || value === '') return 'Hidden';
  const count = Number(value);
  return Number.isFinite(count) ? new Intl.NumberFormat('en-US').format(count) : value;
}

export function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
}

export function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <article className="dashboard-stat-card">
      <p>{label}</p>
      <strong>{value}</strong>
    </article>
  );
}

export function VideoThumbnail({ video }: { video: Video }) {
  const thumbnail =
    video.snippet.thumbnails?.maxres ??
    video.snippet.thumbnails?.standard ??
    video.snippet.thumbnails?.high ??
    video.snippet.thumbnails?.medium ??
    video.snippet.thumbnails?.default;

  return thumbnail ? (
    <img className="video-thumbnail" src={thumbnail.url} alt="" loading="lazy" />
  ) : (
    <span className="video-thumbnail video-thumbnail-placeholder" aria-hidden="true">
      Video
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <section className="dashboard-empty-state" aria-labelledby="empty-state-title">
      <span className="dashboard-empty-mark" aria-hidden="true">
        +
      </span>
      <h2 id="empty-state-title">{title}</h2>
      <p>{description}</p>
      {action}
    </section>
  );
}

export function ChannelConnectionEmptyState() {
  const { setPreviewEnabled } = useChannelData();

  return (
    <EmptyState
      title="Connect your YouTube channel"
      description="Your channel summary and videos will appear here after channel connection is available."
      action={
        <>
          <button className="dashboard-button" type="button" disabled>
            Connect YouTube channel <span>Coming next</span>
          </button>
          {import.meta.env.DEV && (
            <button
              className="dashboard-preview-button"
              type="button"
              onClick={() => setPreviewEnabled(true)}
            >
              Preview sample data
            </button>
          )}
        </>
      }
    />
  );
}

export function VideoLink({ video }: { video: Video }) {
  return (
    <Link
      className="video-row"
      to={`/dashboard/videos/${encodeURIComponent(video.id)}`}
      aria-label={`View ${video.snippet.title}`}
    >
      <VideoThumbnail video={video} />
      <span className="video-row-copy">
        <strong>{video.snippet.title}</strong>
        <span>Published {formatDate(video.snippet.publishedAt)}</span>
      </span>
      <span className="video-row-metric">
        <strong>{formatCount(video.statistics.viewCount)}</strong>
        <span>views</span>
      </span>
      <span className="video-row-metric">
        <strong>{formatCount(video.statistics.likeCount)}</strong>
        <span>likes</span>
      </span>
      <span className="video-row-metric">
        <strong>{formatCount(video.statistics.commentCount)}</strong>
        <span>comments</span>
      </span>
      <span className="video-row-arrow" aria-hidden="true">
        →
      </span>
    </Link>
  );
}

export function DataState({
  status,
  error,
}: {
  status: 'loading' | 'error';
  error?: string | null;
}) {
  if (status === 'loading') {
    return (
      <p className="dashboard-status" role="status">
        Loading channel data…
      </p>
    );
  }

  return (
    <p className="dashboard-status dashboard-status-error" role="alert">
      {error || 'Channel data could not be loaded.'}
    </p>
  );
}
