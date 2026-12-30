import { Link } from 'react-router-dom';
import {
  ChannelConnectionEmptyState,
  DataState,
  PageHeading,
  StaleChannelState,
  formatDate,
  formatDateTime,
} from '../components/dashboard/DashboardUI';
import { useGetAnalyzedVideosQuery } from '../services/channelApi';
import { useAppSelector } from '../store/hooks';

export default function InsightsPage() {
  const userId = useAppSelector((state) => state.auth.user?.id ?? '');
  const query = useGetAnalyzedVideosQuery(userId, { skip: !userId });
  const data = query.data?.data;

  if (query.isLoading) return <DataState status="loading" />;
  if (query.error) return <DataState status="error" error="Analyzed videos could not be loaded." />;
  if (!data?.connected) {
    return (
      <>
        <PageHeading title="Insights" />
        <ChannelConnectionEmptyState />
      </>
    );
  }
  if (data.stale) return <StaleChannelState />;

  return (
    <>
      <PageHeading title="Insights" />
      {data.videos.length === 0 ? (
        <p className="dashboard-section-empty">
          No analyzed videos yet. Open a video and choose “Analyze comments” in the Topics tab.
        </p>
      ) : (
        <ul className="dashboard-insight-video-list" aria-label="Analyzed videos">
          {data.videos.map((video) => (
            <li className="dashboard-insight-video" key={video.videoId}>
              <div className="dashboard-insight-video-heading">
                <div>
                  <h2>
                    <Link to={`/dashboard/videos/${encodeURIComponent(video.videoId)}`}>
                      {video.title}
                    </Link>
                  </h2>
                  <p>
                    {video.publishedAt ? `Published ${formatDate(video.publishedAt)}` : 'Published date unavailable'}
                    {video.analyzedAt ? ` · Analyzed ${formatDateTime(video.analyzedAt)}` : ''}
                  </p>
                </div>
                <Link
                  className="dashboard-watch-link"
                  to={`/dashboard/videos/${encodeURIComponent(video.videoId)}?tab=topics`}
                >
                  View topics
                </Link>
              </div>
              {video.topItems.length > 0 && (
                <ul className="dashboard-insight-top-items">
                  {video.topItems.map((item, index) => (
                    <li key={`${item.kind}-${item.title}-${index}`}>
                      <span>{item.kind === 'question' ? 'Question' : 'Topic'}</span>
                      <strong>{item.title}</strong>
                      <small>{item.count} {item.count === 1 ? 'comment' : 'comments'}</small>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
