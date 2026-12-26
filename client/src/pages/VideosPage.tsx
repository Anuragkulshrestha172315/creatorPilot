import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChannelConnectionEmptyState,
  DataState,
  EmptyState,
  PageHeading,
  VideoLink,
} from '../components/dashboard/DashboardUI';
import { useChannelData } from '../hooks/useChannelData';
import type { Video } from '../types/youtube';

type VideoSort = 'date' | 'views' | 'title';

function getVideoSort(value: string): VideoSort {
  if (value === 'views' || value === 'title') return value;
  return 'date';
}

function sortVideos(videos: Video[], sort: VideoSort): Video[] {
  return videos.slice().sort((a, b) => {
    if (sort === 'title') return a.snippet.title.localeCompare(b.snippet.title);
    if (sort === 'views') {
      return Number(b.statistics.viewCount ?? 0) - Number(a.statistics.viewCount ?? 0);
    }
    return new Date(b.snippet.publishedAt).getTime() - new Date(a.snippet.publishedAt).getTime();
  });
}

export default function VideosPage() {
  const { status, error, channel, videos } = useChannelData();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<VideoSort>('date');

  const visibleVideos = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return sortVideos(
      videos.filter((video) => video.snippet.title.toLocaleLowerCase().includes(query)),
      sort,
    );
  }, [search, sort, videos]);

  return (
    <>
      <PageHeading title="Videos" description="Browse and search your published videos." />
      {status !== 'ready' ? (
        <DataState status={status} error={error} />
      ) : !channel ? (
        <ChannelConnectionEmptyState />
      ) : videos.length === 0 ? (
        <EmptyState
          title="No videos yet"
          description="Published videos from your channel will appear here."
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
              onChange={(event) => setSearch(event.target.value)}
            />
            <label className="sr-only" htmlFor="video-sort">Sort videos</label>
            <select
              className="dashboard-sort"
              id="video-sort"
              value={sort}
              onChange={(event) => setSort(getVideoSort(event.target.value))}
            >
              <option value="date">Newest first</option>
              <option value="views">Most views</option>
              <option value="title">Title A–Z</option>
            </select>
          </div>
          <p className="dashboard-result-count" aria-live="polite">
            {visibleVideos.length} {visibleVideos.length === 1 ? 'video' : 'videos'}
            {search.trim() ? ' found' : ''}
          </p>
          {visibleVideos.length > 0 ? (
            <div className="dashboard-video-list">
              {visibleVideos.map((video) => <VideoLink key={video.id} video={video} />)}
            </div>
          ) : (
            <EmptyState
              title="No matching videos"
              description="Try another search to find a video."
            />
          )}
        </>
      )}
    </>
  );
}
