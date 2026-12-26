import { Link } from 'react-router-dom';
import {
  ChannelConnectionEmptyState,
  DataState,
  PageHeading,
  StaleChannelState,
  StatCard,
  VideoLink,
  formatCount,
} from '../components/dashboard/DashboardUI';
import { useChannelData } from '../hooks/useChannelData';

export default function DashboardPage() {
  const { status, error, channel, videos, stale } = useChannelData({
    limit: 3,
    sortBy: 'publishedAt',
    order: 'desc',
  });

  return (
    <>
      <PageHeading title="Overview" description="Your channel at a glance." />
      {status !== 'ready' ? (
        <DataState status={status} error={error} />
      ) : stale ? (
        <StaleChannelState />
      ) : !channel ? (
        <ChannelConnectionEmptyState />
      ) : (
        <>
          <div className="dashboard-stats-grid" aria-label="Channel summary">
            <StatCard
              label="Subscribers"
              value={
                channel.statistics.hiddenSubscriberCount || channel.statistics.subscriberCount === null
                  ? 'Hidden'
                  : formatCount(channel.statistics.subscriberCount)
              }
            />
            <StatCard label="Total views" value={formatCount(channel.statistics.viewCount)} />
            <StatCard label="Videos" value={formatCount(channel.statistics.videoCount)} />
          </div>
          <section className="dashboard-section" aria-labelledby="recent-videos-title">
            <div className="dashboard-section-heading">
              <h2 id="recent-videos-title">Recent videos</h2>
              <Link to="/dashboard/videos">View all videos</Link>
            </div>
            {videos.length > 0 ? (
              <div className="dashboard-video-list">
                {videos
                  .slice()
                  .sort(
                    (a, b) =>
                      new Date(b.snippet.publishedAt).getTime() -
                      new Date(a.snippet.publishedAt).getTime(),
                  )
                  .slice(0, 3)
                  .map((video) => <VideoLink key={video.id} video={video} />)}
              </div>
            ) : (
              <p className="dashboard-section-empty">No videos are available yet.</p>
            )}
          </section>
        </>
      )}
    </>
  );
}
