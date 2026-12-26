import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChannelConnectionEmptyState,
  DataState,
  EmptyState,
  PageHeading,
  StaleChannelState,
  VideoLink,
} from '../components/dashboard/DashboardUI';
import { useChannelData } from '../hooks/useChannelData';

type VideoSort = 'date' | 'views' | 'title';

function getVideoSort(value: string): VideoSort {
  if (value === 'views' || value === 'title') return value;
  return 'date';
}

export default function VideosPage() {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<VideoSort>('date');
  const [page, setPage] = useState(1);
  const { status, error, channel, videos, pagination, stale } = useChannelData({
    page,
    limit: 20,
    search,
    sortBy: sort === 'date' ? 'publishedAt' : sort,
    order: 'desc',
  });

  return (
    <>
      <PageHeading title="Videos" description="Browse and search your published videos." />
      {status !== 'ready' ? (
        <DataState status={status} error={error} />
      ) : stale ? (
        <StaleChannelState />
      ) : !channel ? (
        <ChannelConnectionEmptyState />
      ) : pagination.total === 0 ? (
        <EmptyState
          title={search.trim() ? 'No matching videos' : 'No videos yet'}
          description={search.trim()
            ? 'Try another search to find a video.'
            : 'Published videos from your channel will appear here.'}
          action={<Link className="dashboard-back-link" to="/dashboard/settings">View channel connection</Link>}
        />
      ) : (
        <>
          <div className="dashboard-controls">
            <label className="sr-only" htmlFor="video-search">Search videos</label>
            <input
              className="dashboard-search"
              id="video-search"
              type="search"
              placeholder="Search videos"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
            <label className="sr-only" htmlFor="video-sort">Sort videos</label>
            <select
              className="dashboard-sort"
              id="video-sort"
              value={sort}
              onChange={(event) => {
                setSort(getVideoSort(event.target.value));
                setPage(1);
              }}
            >
              <option value="date">Newest first</option>
              <option value="views">Most views</option>
              <option value="title">Title A–Z</option>
            </select>
          </div>
          <p className="dashboard-result-count" aria-live="polite">
            {pagination.total} {pagination.total === 1 ? 'video' : 'videos'}
            {search.trim() ? ' found' : ''}
          </p>
          {videos.length > 0 ? (
            <div className="dashboard-video-list">
              {videos.map((video) => <VideoLink key={video.id} video={video} />)}
            </div>
          ) : null}
          <nav className="dashboard-pagination" aria-label="Video pages">
            <button
              className="dashboard-button dashboard-button-secondary"
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Previous
            </button>
            <span>Page {pagination.page} of {Math.max(1, pagination.totalPages)}</span>
            <button
              className="dashboard-button dashboard-button-secondary"
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))}
            >
              Next
            </button>
          </nav>
        </>
      )}
    </>
  );
}
