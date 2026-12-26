import { useEffect, useState } from 'react';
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
import { useAppSelector } from '../store/hooks';
import type { Video } from '../types/youtube';

type VideoSort = 'date' | 'views' | 'title';
type VideoPagination = ReturnType<typeof useChannelData>['pagination'];

interface ResultsSnapshot {
  userId: string;
  channelId: string;
  search: string;
  sort: VideoSort;
  page: number;
  videos: Video[];
  pagination: VideoPagination;
}

function getVideoSort(value: string): VideoSort {
  if (value === 'views' || value === 'title') return value;
  return 'date';
}

export default function VideosPage() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sort, setSort] = useState<VideoSort>('date');
  const [page, setPage] = useState(1);
  const [lastSuccessfulResults, setLastSuccessfulResults] = useState<ResultsSnapshot | null>(null);
  const userId = useAppSelector((state) => state.auth.user?.id ?? '');
  const { status, error, channel, videos, pagination, stale, isSampleData } = useChannelData({
    page,
    limit: 20,
    search: debouncedSearch,
    sortBy: sort === 'date' ? 'publishedAt' : sort,
    order: 'desc',
  });

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);
    return () => window.clearTimeout(timeoutId);
  }, [search]);

  useEffect(() => {
    if (status !== 'ready' || !channel || !userId) return;
    setLastSuccessfulResults((previous) => {
      const sameQuery =
        previous?.userId === userId &&
        previous.channelId === channel.id &&
        previous.search === debouncedSearch.trim() &&
        previous.sort === sort &&
        previous.page === page;
      if (
        sameQuery &&
        (isSampleData || (previous.videos === videos && previous.pagination === pagination))
      ) {
        return previous;
      }

      return {
        userId,
        channelId: channel.id,
        search: debouncedSearch.trim(),
        sort,
        page,
        videos,
        pagination,
      };
    });
  }, [channel, debouncedSearch, isSampleData, page, pagination, sort, status, userId, videos]);

  const previousResults =
    lastSuccessfulResults?.userId === userId && lastSuccessfulResults.channelId === channel?.id
      ? lastSuccessfulResults
      : null;
  const showingPreviousResults = status !== 'ready' && previousResults !== null;
  const displayedVideos = showingPreviousResults ? previousResults.videos : videos;
  const displayedPagination = showingPreviousResults ? previousResults.pagination : pagination;
  const searchIsPending =
    search.trim() !== debouncedSearch.trim() ||
    (status === 'loading' &&
      previousResults !== null &&
      previousResults.search !== debouncedSearch.trim());
  const resultsAreUpdating = status === 'loading' && previousResults !== null;
  const isSearching = searchIsPending || resultsAreUpdating;
  const canSearch = Boolean(channel) && !stale;

  return (
    <>
      <PageHeading title="Videos" description="Browse and search your published videos." />
      <div className="dashboard-controls">
        <label className="sr-only" htmlFor="video-search">Search videos</label>
        <input
          className="dashboard-search"
          id="video-search"
          type="search"
          placeholder="Search videos"
          value={search}
          disabled={!canSearch}
          onChange={(event) => {
            setSearch(event.target.value);
          }}
        />
        <label className="sr-only" htmlFor="video-sort">Sort videos</label>
        <select
          className="dashboard-sort"
          id="video-sort"
          value={sort}
          disabled={!canSearch}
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
      {isSearching && (
        <p className="dashboard-result-count" role="status">
          {searchIsPending ||
          (previousResults !== null && previousResults.search !== debouncedSearch.trim())
            ? 'Searching…'
            : 'Updating results…'}
        </p>
      )}
      {status === 'loading' && !previousResults ? (
        <DataState status="loading" />
      ) : status === 'error' && !previousResults ? (
        <DataState status="error" error={error} />
      ) : status === 'ready' && stale ? (
        <StaleChannelState />
      ) : status === 'ready' && !channel ? (
        <ChannelConnectionEmptyState />
      ) : (
        <>
          {status === 'error' && previousResults && <DataState status="error" error={error} />}
          <p className="dashboard-result-count" aria-live="polite">
            {displayedPagination.total} {displayedPagination.total === 1 ? 'video' : 'videos'}
            {!isSearching && debouncedSearch.trim() ? ' found' : ''}
          </p>
          {displayedPagination.total === 0 ? (
            !isSearching && (
              <EmptyState
                title={debouncedSearch.trim() ? 'No videos found' : 'No videos yet'}
                description={debouncedSearch.trim()
                  ? 'Try another search to find a video.'
                  : 'Published videos from your channel will appear here.'}
                action={<Link className="dashboard-back-link" to="/dashboard/settings">View channel connection</Link>}
              />
            )
          ) : (
            <>
              <div className="dashboard-video-list">
                {displayedVideos.map((video) => <VideoLink key={video.id} video={video} />)}
              </div>
              <nav className="dashboard-pagination" aria-label="Video pages">
                <button
                  className="dashboard-button dashboard-button-secondary"
                  type="button"
                  disabled={displayedPagination.page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </button>
                <span>Page {displayedPagination.page} of {Math.max(1, displayedPagination.totalPages)}</span>
                <button
                  className="dashboard-button dashboard-button-secondary"
                  type="button"
                  disabled={displayedPagination.page >= displayedPagination.totalPages}
                  onClick={() => setPage((current) => Math.min(displayedPagination.totalPages, current + 1))}
                >
                  Next
                </button>
              </nav>
            </>
          )}
        </>
      )}
    </>
  );
}
