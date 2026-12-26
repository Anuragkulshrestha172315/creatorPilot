import { useMemo, useState, type FormEvent } from 'react';
import {
  DataState,
  PageHeading,
  StatCard,
  StaleChannelState,
  formatCount,
  formatDate,
} from '../components/dashboard/DashboardUI';
import { useChannelData } from '../hooks/useChannelData';
import type { Video } from '../types/youtube';
import { getApiErrorDetails } from '../utils/apiErrors';

type VideoMetric = 'viewCount' | 'likeCount' | 'commentCount';
type SortDirection = 'asc' | 'desc';

const metricColumns: { key: VideoMetric; label: string }[] = [
  { key: 'viewCount', label: 'Views' },
  { key: 'likeCount', label: 'Likes' },
  { key: 'commentCount', label: 'Comments' },
];

function isYouTubeChannelLink(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;

  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (
      !['youtube.com', 'www.youtube.com'].includes(url.hostname) ||
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.port ||
      url.search ||
      url.hash
    ) {
      return false;
    }

    return /^\/@[A-Za-z0-9._-]+\/?$/.test(url.pathname) ||
      /^\/channel\/UC[A-Za-z0-9_-]{22}\/?$/.test(url.pathname);
  } catch {
    return false;
  }
}

function metricNumber(video: Video, metric: VideoMetric): number | null {
  const value = video.statistics[metric];
  return value !== null && Number.isFinite(value) ? value : null;
}

function totalMetric(videos: Video[], metric: Exclude<VideoMetric, 'viewCount'>): string {
  const visibleValues = videos
    .map((video) => video.statistics[metric])
    .filter((value): value is number => value !== null && Number.isFinite(value));

  if (visibleValues.length === 0 && videos.some((video) => video.statistics[metric] === null)) {
    return 'Hidden';
  }

  const total = visibleValues.reduce((sum, value) => sum + value, 0);

  return formatCount(total);
}

function ProfileConnectionForm() {
  const { connectChannel, isConnecting } = useChannelData({ loadVideos: false });
  const [channelLink, setChannelLink] = useState('');
  const [error, setError] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isYouTubeChannelLink(channelLink)) {
      setError('Enter a YouTube channel link using youtube.com/@handle or youtube.com/channel/ID.');
      return;
    }

    setError('');
    try {
      await connectChannel(channelLink);
      setChannelLink('');
    } catch (requestError: unknown) {
      const details = getApiErrorDetails(requestError, 'The channel could not be connected.');
      setError(details.fields.url ?? details.message);
    }
  };

  return (
    <section className="profile-link-card" aria-labelledby="profile-connect-title">
      <h2 id="profile-connect-title">Paste your YouTube channel link</h2>
      <p>Use a channel handle link or a channel ID link.</p>
      <form className="profile-link-form" onSubmit={(event) => void submit(event)} noValidate>
        <label htmlFor="youtube-channel-link">YouTube channel link</label>
        <div className="profile-link-controls">
          <input
            id="youtube-channel-link"
            autoComplete="url"
            inputMode="url"
            placeholder="youtube.com/@handle"
            value={channelLink}
            onChange={(event) => {
              setChannelLink(event.target.value);
              setError('');
            }}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'profile-link-error' : 'profile-link-help'}
          />
          <button className="dashboard-button" type="submit" disabled={isConnecting || !channelLink.trim()}>
            {isConnecting ? 'Loading channel…' : 'Show channel'}
          </button>
        </div>
        {error ? (
          <p className="profile-form-error" id="profile-link-error" role="alert">{error}</p>
        ) : (
          <p className="profile-form-help" id="profile-link-help">
            Accepted formats: youtube.com/@handle or youtube.com/channel/ID.
          </p>
        )}
      </form>
    </section>
  );
}

function MetricSortButton({
  metric,
  label,
  activeMetric,
  direction,
  onSort,
}: {
  metric: VideoMetric;
  label: string;
  activeMetric: VideoMetric;
  direction: SortDirection;
  onSort: (metric: VideoMetric) => void;
}) {
  const active = metric === activeMetric;

  return (
    <th aria-sort={active ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button
        className="profile-sort-button"
        type="button"
        aria-label={`Sort by ${label}${active ? `, currently ${direction === 'asc' ? 'ascending' : 'descending'}` : ''}`}
        onClick={() => onSort(metric)}
      >
        {label}
        <span aria-hidden="true">{active ? (direction === 'asc' ? ' ↑' : ' ↓') : ''}</span>
      </button>
    </th>
  );
}

function ConnectedProfile() {
  const { channel, videos, isSampleData } = useChannelData();
  const [sortMetric, setSortMetric] = useState<VideoMetric>('viewCount');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const chartVideos = useMemo(
    () =>
      videos
        .slice()
        .sort(
          (a, b) =>
            new Date(a.snippet.publishedAt).getTime() -
            new Date(b.snippet.publishedAt).getTime(),
        ),
    [videos],
  );

  const sortedVideos = useMemo(
    () =>
      videos.slice().sort((a, b) => {
        const aValue = metricNumber(a, sortMetric);
        const bValue = metricNumber(b, sortMetric);
        if (aValue === null) return bValue === null ? 0 : 1;
        if (bValue === null) return -1;
        return (sortDirection === 'desc' ? bValue - aValue : aValue - bValue) ||
          a.snippet.title.localeCompare(b.snippet.title);
      }),
    [sortDirection, sortMetric, videos],
  );

  const rankedVideos = chartVideos
    .filter((video) => metricNumber(video, 'viewCount') !== null)
    .slice()
    .sort((a, b) => (metricNumber(a, 'viewCount') ?? 0) - (metricNumber(b, 'viewCount') ?? 0));
  const lowestVideoId = rankedVideos[0]?.id;
  const bestVideoId = rankedVideos[rankedVideos.length - 1]?.id;
  const maxViews = rankedVideos.reduce(
    (maximum, video) => Math.max(maximum, metricNumber(video, 'viewCount') ?? 0),
    0,
  );
  const hasHiddenLikes = videos.some((video) => video.statistics.likeCount === null);
  const hasHiddenComments = videos.some((video) => video.statistics.commentCount === null);

  const handleSort = (metric: VideoMetric) => {
    if (metric === sortMetric) {
      setSortDirection((direction) => (direction === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortMetric(metric);
      setSortDirection('desc');
    }
  };

  if (!channel) {
    return <DataState status="error" error="Channel data is unavailable." />;
  }

  return (
    <>
      <PageHeading title="Profile" description="Channel overview and video performance." />
      <section className="profile-channel-header" aria-label="Channel profile">
        {channel.snippet.thumbnails?.high?.url || channel.snippet.thumbnails?.default?.url ? (
          <img
            className="profile-channel-avatar"
            src={channel.snippet.thumbnails.high?.url ?? channel.snippet.thumbnails.default?.url}
            alt=""
          />
        ) : (
          <span className="profile-channel-avatar profile-channel-avatar-fallback" aria-hidden="true">
            {channel.snippet.title.trim().charAt(0).toLocaleUpperCase()}
          </span>
        )}
        <div className="profile-channel-copy">
          <h2>{channel.snippet.title}</h2>
          <p>{channel.snippet.customUrl ?? channel.id}</p>
          {import.meta.env.DEV && isSampleData && (
            <span className="profile-sample-label">Sample channel</span>
          )}
        </div>
      </section>

      <section className="profile-metrics-grid" aria-label="Channel and video totals">
        <StatCard
          label="Subscribers"
          value={
            channel.statistics.hiddenSubscriberCount
              ? 'Hidden'
              : formatCount(channel.statistics.subscriberCount)
          }
        />
        <StatCard label="Total views" value={formatCount(channel.statistics.viewCount)} />
        <StatCard label="Videos" value={formatCount(channel.statistics.videoCount)} />
        <StatCard label="Total likes" value={totalMetric(videos, 'likeCount')} />
        <StatCard label="Total comments" value={totalMetric(videos, 'commentCount')} />
      </section>
      {(hasHiddenLikes || hasHiddenComments) && (
        <p className="profile-hidden-note">Totals include visible counts only; hidden counts are excluded.</p>
      )}

      <section className="profile-section" aria-labelledby="profile-chart-heading">
        <h2 id="profile-chart-heading">Views per video by publish date</h2>
        {chartVideos.length === 0 ? (
          <p className="dashboard-section-empty">No videos are available for the chart.</p>
        ) : (
          <div
            className="profile-chart-scroll"
            tabIndex={0}
            role="region"
            aria-label="Scrollable views per video chart"
          >
            <ol className="profile-chart-bars">
              {chartVideos.map((video) => {
                const views = metricNumber(video, 'viewCount');
                const height = views === null || maxViews === 0 ? 0 : Math.max(4, (views / maxViews) * 100);
                const isBest = video.id === bestVideoId;
                const isLowest = video.id === lowestVideoId;

                return (
                  <li
                    className={`profile-chart-item${isBest ? ' is-best' : ''}${isLowest ? ' is-lowest' : ''}`}
                    key={video.id}
                  >
                    <span className="profile-chart-mark">
                      {isBest ? 'Best' : isLowest ? 'Lowest' : ''}
                    </span>
                    <div className="profile-chart-bar-track" aria-hidden="true">
                      <span className="profile-chart-bar" style={{ height: `${height}%` }} />
                    </div>
                    <span className="profile-chart-date">{formatDate(video.snippet.publishedAt)}</span>
                    <span className="profile-chart-title" title={video.snippet.title}>
                      {video.snippet.title}
                    </span>
                    <span className="profile-chart-value">{formatCount(video.statistics.viewCount)} views</span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </section>

      <section className="profile-section" aria-labelledby="profile-video-table-heading">
        <h2 id="profile-video-table-heading">Video performance</h2>
        {videos.length === 0 ? (
          <p className="dashboard-section-empty">No videos are available.</p>
        ) : (
          <div
            className="profile-table-scroll"
            tabIndex={0}
            role="region"
            aria-label="Scrollable video performance table"
          >
            <table className="profile-video-table">
              <thead>
                <tr>
                  <th scope="col">Video</th>
                  <th scope="col">Published</th>
                  {metricColumns.map(({ key, label }) => (
                    <MetricSortButton
                      key={key}
                      metric={key}
                      label={label}
                      activeMetric={sortMetric}
                      direction={sortDirection}
                      onSort={handleSort}
                    />
                  ))}
                </tr>
              </thead>
              <tbody>
                {sortedVideos.map((video) => (
                  <tr key={video.id}>
                    <th scope="row">{video.snippet.title}</th>
                    <td>{formatDate(video.snippet.publishedAt)}</td>
                    <td>{formatCount(video.statistics.viewCount)}</td>
                    <td>{formatCount(video.statistics.likeCount)}</td>
                    <td>{formatCount(video.statistics.commentCount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

export default function ProfilePage() {
  const { status, error, channel, isConnected, stale } = useChannelData({ loadVideos: false });

  if (status !== 'ready') {
    return <DataState status={status} error={error} />;
  }

  if (stale) {
    return (
      <>
        <PageHeading title="Profile" description="Refresh channel data to continue." />
        <StaleChannelState />
      </>
    );
  }

  return isConnected && channel ? (
    <ConnectedProfile />
  ) : (
    <>
      <PageHeading title="Profile" description="Connect a channel link to view its profile." />
      <ProfileConnectionForm />
    </>
  );
}
