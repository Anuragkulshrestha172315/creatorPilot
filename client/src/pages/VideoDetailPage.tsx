import { Link, useParams } from 'react-router-dom';
import { DataState, PageHeading, VideoThumbnail, formatCount, formatDate } from '../components/dashboard/DashboardUI';
import { useChannelData } from '../hooks/useChannelData';

const videoSections = [
  { id: 'comments', label: 'Comments' },
  { id: 'transcript', label: 'Transcript' },
  { id: 'topics', label: 'Topics' },
];

export default function VideoDetailPage() {
  const { videoId } = useParams();
  const { status, error, videos } = useChannelData();
  const video = videos.find((entry) => entry.id === videoId);

  if (status !== 'ready') {
    return <DataState status={status} error={error} />;
  }

  if (!video) {
    return (
      <>
        <PageHeading title="Video not found" />
        <section className="dashboard-empty-state" role="status">
          <h2>This video isn’t available</h2>
          <p>It may have been removed or may not belong to the connected channel.</p>
          <Link className="dashboard-back-link" to="/dashboard/videos">Back to videos</Link>
        </section>
      </>
    );
  }

  return (
    <>
      <Link className="dashboard-back-link" to="/dashboard/videos">← All videos</Link>
      <PageHeading title="Video details" />
      <section className="dashboard-detail-header" aria-labelledby="video-title">
        <VideoThumbnail video={video} />
        <div className="dashboard-detail-copy">
          <h2 id="video-title">{video.snippet.title}</h2>
          <p>Published {formatDate(video.snippet.publishedAt)}</p>
          <dl className="dashboard-detail-stats">
            <div><dt>Views</dt><dd>{formatCount(video.statistics.viewCount)}</dd></div>
            <div><dt>Likes</dt><dd>{formatCount(video.statistics.likeCount)}</dd></div>
            <div><dt>Comments</dt><dd>{formatCount(video.statistics.commentCount)}</dd></div>
          </dl>
        </div>
      </section>
      <nav className="dashboard-tabs" aria-label="Video details sections">
        {videoSections.map((section) => (
          <a key={section.id} href={`#${section.id}`}>{section.label}</a>
        ))}
      </nav>
      {videoSections.map((section) => (
        <section className="dashboard-section" id={section.id} key={section.id}>
          <h2 className="dashboard-section-heading">{section.label}</h2>
          <div className="dashboard-section-empty">No {section.label.toLocaleLowerCase()} data available yet.</div>
        </section>
      ))}
    </>
  );
}
