import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Video } from '../../types/youtube';
import { useChannelData } from '../../hooks/useChannelData';
import { getApiErrorDetails } from '../../utils/apiErrors';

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

export function formatCount(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'Hidden';
  return Number.isFinite(value) ? new Intl.NumberFormat('en-US').format(value) : 'Hidden';
}

export function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
}

export function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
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
  const { setPreviewEnabled } = useChannelData({ loadVideos: false });

  return (
    <EmptyState
      title="Connect your YouTube channel"
      description="Connect a public channel link to load its latest public data."
      action={
        <>
          <ChannelConnectionForm />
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

export function ChannelConnectionForm({ buttonLabel = 'Connect channel' }: { buttonLabel?: string }) {
  const { connectChannel, isConnecting } = useChannelData({ loadVideos: false });
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    try {
      await connectChannel(url);
      setUrl('');
    } catch (requestError: unknown) {
      const details = getApiErrorDetails(requestError, 'The channel could not be connected.');
      setError(details.fields.url ?? details.message);
    }
  };

  return (
    <form className="dashboard-connect-form" onSubmit={(event) => void submit(event)} noValidate>
      <label htmlFor="dashboard-channel-link">YouTube channel link</label>
      <div className="dashboard-connect-controls">
        <input
          id="dashboard-channel-link"
          type="text"
          autoComplete="url"
          inputMode="url"
          placeholder="youtube.com/@handle"
          value={url}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'dashboard-channel-error' : 'dashboard-channel-hint'}
          onChange={(event) => {
            setUrl(event.target.value);
            setError('');
          }}
        />
        <button className="dashboard-button" type="submit" disabled={isConnecting || !url.trim()}>
          {isConnecting ? 'Loading channel…' : buttonLabel}
        </button>
      </div>
      {error ? (
        <p className="dashboard-connect-error" id="dashboard-channel-error" role="alert">{error}</p>
      ) : (
        <p className="dashboard-connect-hint" id="dashboard-channel-hint">
          Use youtube.com/@handle or youtube.com/channel/UC… .
        </p>
      )}
    </form>
  );
}

export function StaleChannelState({ showSettingsLink = true }: { showSettingsLink?: boolean } = {}) {
  return (
    <section className="dashboard-status" role="status">
      <p>Channel data is older than 30 days and is hidden until a refresh succeeds.</p>
      {showSettingsLink && (
        <Link className="dashboard-back-link" to="/dashboard/settings">Refresh channel data in Settings</Link>
      )}
    </section>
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
        {video.hasTranscript === false && (
          <span className="video-transcript-needed">Transcript needed</span>
        )}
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
