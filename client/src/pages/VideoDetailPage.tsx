import { useEffect, useState, type KeyboardEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ChannelConnectionEmptyState,
  DataState,
  PageHeading,
  StaleChannelState,
  formatCount,
  formatDate,
  formatDateTime,
} from '../components/dashboard/DashboardUI';
import { useChannelData } from '../hooks/useChannelData';
import {
  useGetVideoCommentStatusQuery,
  useGetVideoCommentsQuery,
  useImportVideoCommentsMutation,
  useAnalyzeVideoCommentsMutation,
  useGetVideoInsightStatusQuery,
} from '../services/channelApi';
import { useAppSelector } from '../store/hooks';
import { getApiErrorDetails } from '../utils/apiErrors';
import { VideoTranscriptPanel } from '../components/dashboard/VideoTranscriptPanel';

const videoSections = [
  { id: 'comments', label: 'Comments' },
  { id: 'transcript', label: 'Transcript' },
  { id: 'topics', label: 'Topics' },
] as const;

type VideoSection = (typeof videoSections)[number]['id'];

export default function VideoDetailPage() {
  const { videoId } = useParams();
  const {
    status,
    error,
    isConnected,
    isSampleData,
    stale,
    video,
    videoError,
    videoLoading,
  } = useChannelData({ videoId, loadVideos: false });
  const userId = useAppSelector((state) => state.auth.user?.id ?? '');
  const [activeSection, setActiveSection] = useState<VideoSection>('comments');
  const [commentSearch, setCommentSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [commentPage, setCommentPage] = useState(1);
  const [sortBy, setSortBy] = useState<'time' | 'likes'>('time');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const [importComments, importResult] = useImportVideoCommentsMutation();
  const [analyzeComments, analyzeResult] = useAnalyzeVideoCommentsMutation();

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(commentSearch.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [commentSearch]);

  useEffect(() => {
    setCommentPage(1);
  }, [debouncedSearch, sortBy, order]);

  useEffect(() => {
    setActiveSection('comments');
    setCommentSearch('');
    setDebouncedSearch('');
    setCommentPage(1);
  }, [videoId]);

  const shouldLoadComments =
    activeSection === 'comments' &&
    status === 'ready' &&
    isConnected &&
    !stale &&
    !isSampleData &&
    Boolean(video && videoId && userId);
  const commentStatusQuery = useGetVideoCommentStatusQuery(
    { userId, videoId: videoId ?? '' },
    {
      skip: !shouldLoadComments,
      refetchOnMountOrArgChange: true,
    },
  );
  const commentStatus = commentStatusQuery.currentData?.data;
  const hasFreshCommentData = Boolean(commentStatus?.fetchedAt) && !commentStatus?.stale;
  const commentListQuery = useGetVideoCommentsQuery(
    {
      userId,
      videoId: videoId ?? '',
      page: commentPage,
      limit: 20,
      search: debouncedSearch,
      sortBy,
      order,
    },
    { refetchOnMountOrArgChange:true, skip: !shouldLoadComments || !hasFreshCommentData || !!commentStatus?.isImporting },
  );
  const cooldownUntil = Date.parse(commentStatus?.cooldownUntil ?? '');
  const [cooldownClock, setCooldownClock] = useState(Date.now());

  useEffect(() => {
    if (!Number.isFinite(cooldownUntil) || cooldownUntil <= cooldownClock) return;
    const timer = window.setTimeout(
      () => setCooldownClock(Date.now()),
      cooldownUntil - cooldownClock + 20,
    );
    return () => window.clearTimeout(timer);
  }, [cooldownClock, cooldownUntil]);

  const isCoolingDown = Number.isFinite(cooldownUntil) && cooldownUntil > cooldownClock;
  const comments = commentListQuery.currentData?.data.comments ?? [];
  const commentPagination = commentListQuery.currentData?.data.pagination;
  const shouldLoadInsights =
    activeSection === 'topics' &&
    status === 'ready' &&
    isConnected &&
    !stale &&
    !isSampleData &&
    Boolean(video && videoId && userId);
  const insightStatusQuery = useGetVideoInsightStatusQuery(
    { userId, videoId: videoId ?? '' },
    {
      skip: !shouldLoadInsights,
      refetchOnMountOrArgChange: true,
    },
  );

  useEffect(() => {
    if (commentStatusQuery.isUninitialized || commentStatusQuery.isFetching || commentStatusQuery.isError || !(commentStatus?.isImporting)) return;
    const timer = window.setTimeout(() => commentStatusQuery.refetch(), 2000);
    return () => window.clearTimeout(timer);
  }, [commentStatusQuery, commentStatus]);

  useEffect(() => {
    if (insightStatusQuery.isUninitialized || insightStatusQuery.isFetching || insightStatusQuery.isError || !(['queued', 'running'].includes(insightStatusQuery.currentData?.data.status ?? ''))) return;
    const timer = window.setTimeout(() => insightStatusQuery.refetch(), 2000);
    return () => window.clearTimeout(timer);
  }, [insightStatusQuery]);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % videoSections.length;
    if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + videoSections.length) % videoSections.length;
    }
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = videoSections.length - 1;
    if (nextIndex === null) return;

    event.preventDefault();
    setActiveSection(videoSections[nextIndex].id);
    event.currentTarget.parentElement
      ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
      [nextIndex]?.focus();
  };

  const handleImportComments = async () => {
    if (!videoId || !userId) return;
    importResult.reset();
    try {
      await importComments({ userId, videoId }).unwrap();
    } catch {
      // The mutation error is rendered below; RTK Query retains the server message.
    }
  };

  const handleAnalyzeComments = async () => {
    if (!videoId || !userId) return;
    analyzeResult.reset();
    try {
      await analyzeComments({ userId, videoId }).unwrap();
    } catch {
      // The mutation error is rendered below.
    }
  };

  if (status !== 'ready') {
    return <DataState status={status} error={error} />;
  }

  if (stale) return <StaleChannelState />;

  if (!isConnected) {
    return (
      <>
        <PageHeading title="Video details" />
        <ChannelConnectionEmptyState />
      </>
    );
  }

  if (videoLoading) {
    return <DataState status="loading" />;
  }

  const notFound =
    typeof videoError === 'object' &&
    videoError !== null &&
    'status' in videoError &&
    videoError.status === 404;

  if (videoError && !notFound) {
    return (
      <DataState
        status="error"
        error={getApiErrorDetails(videoError, 'Video details could not be loaded.').message}
      />
    );
  }

  if (notFound || !video) {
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

  const importResultBelongsToVideo = importResult.originalArgs?.videoId === videoId;
  const importError = importResultBelongsToVideo && importResult.error
    ? getApiErrorDetails(importResult.error, 'Comments could not be imported.').message
    : null;
  const statusError = commentStatusQuery.error
    ? getApiErrorDetails(commentStatusQuery.error, 'Comment import status could not be loaded.').message
    : null;
  const commentsError = commentListQuery.error
    ? getApiErrorDetails(commentListQuery.error, 'Comments could not be loaded.').message
    : null;
  const insightData = insightStatusQuery.currentData?.data;
  const insightError = analyzeResult.error
    ? getApiErrorDetails(analyzeResult.error, 'Audience insights could not be generated.').message
    : insightStatusQuery.error
      ? getApiErrorDetails(insightStatusQuery.error, 'Audience insights could not be loaded.').message
      : null;
  const isImporting =
    (importResultBelongsToVideo && importResult.isLoading) || Boolean(commentStatus?.isImporting);
  const canRetryComments = commentStatus?.status === 'error' && commentStatus.retryable;
  const importButtonLabel = isImporting
    ? `Importing comments… ${commentStatus?.progress ? `${commentStatus.progress}%` : ''}`
    : canRetryComments
      ? 'Retry import'
    : commentStatus?.fetchedAt
      ? 'Re-import comments'
      : 'Import comments';
  const importedCommentCount = commentStatus
    ? commentStatus.stale
      ? 'Hidden'
      : formatCount(commentStatus.totalComments)
    : '—';

  return (
    <>
      <Link className="dashboard-back-link" to="/dashboard/videos">← All videos</Link>
      <PageHeading title="Video details" />
      <section className="dashboard-detail-header" aria-labelledby="video-title">
        <div className="dashboard-player">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.id)}`}
            title={`${video.snippet.title} YouTube video player`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>
        <div className="dashboard-detail-copy">
          <h2 id="video-title">{video.snippet.title}</h2>
          <p>
            Published {formatDate(video.snippet.publishedAt)}
            {isSampleData && <span className="dashboard-sample-label"> · Sample data</span>}
          </p>
          <dl className="dashboard-detail-stats">
            <div><dt>Views</dt><dd>{formatCount(video.statistics.viewCount)}</dd></div>
            <div><dt>Likes</dt><dd>{formatCount(video.statistics.likeCount)}</dd></div>
            <div><dt>Comments</dt><dd>{formatCount(video.statistics.commentCount)}</dd></div>
          </dl>
          <a
            className="dashboard-watch-link"
            href={`https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`}
            target="_blank"
            rel="noreferrer"
          >
            Watch on YouTube
          </a>
        </div>
      </section>

      <div className="dashboard-tabs" role="tablist" aria-label="Video details sections">
        {videoSections.map((section, index) => (
          <button
            key={section.id}
            id={`video-tab-${section.id}`}
            className="dashboard-tab"
            type="button"
            role="tab"
            aria-selected={activeSection === section.id}
            aria-controls={`video-panel-${section.id}`}
            tabIndex={activeSection === section.id ? 0 : -1}
            onClick={() => setActiveSection(section.id)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
          >
            {section.label}
          </button>
        ))}
      </div>

      {videoSections.map((section) => (
        <section
          className="dashboard-section"
          id={`video-panel-${section.id}`}
          role="tabpanel"
          aria-labelledby={`video-tab-${section.id}`}
          tabIndex={0}
          key={section.id}
          hidden={activeSection !== section.id}
        >
          {section.id === 'transcript' ? (
            <VideoTranscriptPanel
              videoId={video.id}
              isSampleData={isSampleData}
            />
          ) : section.id === 'topics' ? (
            <>
              <div className="dashboard-comments-heading">
                <div>
                  <h2 className="dashboard-section-heading">{section.label}</h2>
                  <p>
                    {insightData?.analyzedAt
                      ? `Analyzed ${formatDateTime(insightData.analyzedAt)}`
                      : 'Recurring questions and topics from imported comments'}
                  </p>
                </div>
                <button
                  className="dashboard-button"
                  type="button"
                  onClick={() => void handleAnalyzeComments()}
                  disabled={
                    isSampleData ||
                    !videoId ||
                    !userId ||
                    analyzeResult.isLoading ||
                    insightData?.status === 'queued' ||
                    insightData?.status === 'running'
                  }
                >
                  {isSampleData
                    ? 'Analyze on real data'
                    : insightData?.status === 'queued' || insightData?.status === 'running'
                      ? `Analyzing… ${insightData.progress}%`
                      : insightData?.status === 'completed'
                        ? 'Re-analyze comments'
                        : 'Analyze comments'}
                </button>
              </div>
              {isSampleData && (
                <p className="dashboard-section-empty">
                  Audience insights are not included in the sample preview.
                </p>
              )}
              {insightError && (
                <p className="dashboard-comments-error" role="alert">{insightError}</p>
              )}
              {insightData?.failureMessage && (
                <p className="dashboard-comments-error" role="alert">{insightData.failureMessage}</p>
              )}
              {insightStatusQuery.isLoading && (
                <p className="dashboard-comments-notice" role="status">Loading audience insights…</p>
              )}
              {insightData?.status === 'completed' && insightData.items.length === 0 && (
                <p className="dashboard-section-empty">No recurring topics or questions were found.</p>
              )}
              {insightData?.status === 'completed' && insightData.items.length > 0 && (
                <ul className="dashboard-insight-list" aria-label="Recurring audience topics">
                  {insightData.items.map((item, index) => (
                    <li className="dashboard-insight-item" key={`${item.kind}-${item.title}-${index}`}>
                      <div className="dashboard-insight-heading">
                        <span className="dashboard-insight-kind">{item.kind === 'question' ? 'Question' : 'Topic'}</span>
                        <strong>{item.title}</strong>
                        <span>{item.count} {item.count === 1 ? 'comment' : 'comments'}</span>
                      </div>
                      {item.summary && <p>{item.summary}</p>}
                      {(item.answeredInTranscript || item.inference) && (
                        <p className="dashboard-insight-labels">
                          {item.answeredInTranscript && <span>Answered in video</span>}
                          {item.inference && <span>Inference</span>}
                        </p>
                      )}
                      {item.supportingComments && item.supportingComments.length > 0 && (
                        <ul className="dashboard-insight-comments" aria-label="Supporting comments">
                          {item.supportingComments.slice(0, 3).map((comment) => (
                            <li key={comment.id}>{comment.text}</li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <>
              <div className="dashboard-comments-heading">
                <div>
                  <h2 className="dashboard-section-heading">Comments</h2>
                  <p>
                    Imported comments: {importedCommentCount}
                    {commentStatus?.fetchedAt && (
                      <> · Last imported {formatDateTime(commentStatus.fetchedAt)}</>
                    )}
                  </p>
                </div>
                <button
                  className="dashboard-button"
                  type="button"
                  onClick={() => void handleImportComments()}
                  disabled={
                    isSampleData ||
                    !videoId ||
                    !userId ||
                    isImporting ||
                    (isCoolingDown && !canRetryComments) ||
                    commentStatusQuery.isLoading
                  }
                >
                  {isSampleData ? 'Import on real data' : importButtonLabel}
                </button>
              </div>

              {isSampleData && (
                <p className="dashboard-section-empty">
                  Comments are not included in the sample preview. Exit preview to import real public comments.
                </p>
              )}
              {commentStatus?.isImporting && (
                <p className="dashboard-comments-notice" role="status">
                  Importing comments… {commentStatus.progress}%{commentStatus.attempts > 0 ? ` · attempt ${commentStatus.attempts + 1}` : ''}
                </p>
              )}
              {isCoolingDown && (
                <p className="dashboard-comments-notice" role="status">
                  You can import comments again after {formatDateTime(new Date(cooldownUntil).toISOString())}.
                </p>
              )}
              {(statusError || commentsError || importError) && (
                <p className="dashboard-comments-error" role="alert">
                  {importError ?? statusError ?? commentsError}
                </p>
              )}
              {commentStatus?.message && commentStatus.message !== importError && (
                <p
                  className={commentStatus.status === 'disabled' ? 'dashboard-comments-notice' : 'dashboard-comments-error'}
                  role={commentStatus.status === 'disabled' ? 'status' : 'alert'}
                >
                  {commentStatus.message}
                </p>
              )}
              {commentStatus?.stale && (
                <p className="dashboard-comments-notice" role="status">
                  Imported comments are older than 30 days and are hidden. Import again to refresh them.
                </p>
              )}
              {shouldLoadComments && commentStatusQuery.isLoading && (
                <p className="dashboard-comments-notice" role="status">Loading comment import status…</p>
              )}
              {!isSampleData &&
                !commentStatusQuery.isLoading && !commentStatus?.fetchedAt &&
                !commentStatus?.stale &&
                (!commentStatus || commentStatus.status === 'not-imported' || commentStatus.status === 'importing') && (
                <p className="dashboard-section-empty">
                  Import the latest public comment threads to view them here. Imports include up to 500 threads.
                </p>
                )}

              {hasFreshCommentData && !isSampleData && (
                <>
                  <div className="dashboard-comment-controls">
                    <label className="dashboard-comment-search">
                      <span>Search imported comments</span>
                      <input
                        type="search"
                        value={commentSearch}
                        onChange={(event) => setCommentSearch(event.target.value)}
                        maxLength={100}
                      />
                    </label>
                    <label>
                      <span>Sort by</span>
                      <select
                        value={sortBy}
                        onChange={(event) => setSortBy(event.target.value === 'likes' ? 'likes' : 'time')}
                      >
                        <option value="time">Published time</option>
                        <option value="likes">Likes</option>
                      </select>
                    </label>
                    <label>
                      <span>Order</span>
                      <select
                        value={order}
                        onChange={(event) => setOrder(event.target.value === 'asc' ? 'asc' : 'desc')}
                      >
                        <option value="desc">Newest / highest</option>
                        <option value="asc">Oldest / lowest</option>
                      </select>
                    </label>
                  </div>
                  {commentListQuery.isFetching && debouncedSearch && (
                    <p className="dashboard-comments-notice" role="status">Searching…</p>
                  )}
                  {commentListQuery.isFetching && !commentListQuery.currentData ? (
                    <div className="comment-placeholder" role="status" aria-label="Loading comments"><span /><span /><span /></div>
                  ) : commentsError && comments.length === 0 ? null : comments.length === 0 ? (
                    <p className="dashboard-section-empty">
                      {debouncedSearch ? 'No comments found.' : 'No comments available for this video.'}
                    </p>
                  ) : (
                    <ul className="dashboard-comment-list" aria-label="Imported comments">
                      {comments.map((comment) => (
                        <li key={comment.id} className="dashboard-comment">
                          <div className="dashboard-comment-meta">
                            <strong>{comment.authorDisplayName}</strong>
                            <time dateTime={comment.publishedAt}>{formatDateTime(comment.publishedAt)}</time>
                          </div>
                          <p>{comment.text}</p>
                          <span>
                            {formatCount(comment.likeCount)} likes · {formatCount(comment.replyCount)} replies
                            {comment.hasOwnerReply ? ' · Channel owner replied' : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {commentPagination && commentPagination.totalPages > 1 && (
                    <nav className="dashboard-comment-pagination" aria-label="Comment pages">
                      <button
                        type="button"
                        disabled={commentPage <= 1}
                        onClick={() => setCommentPage((page) => page - 1)}
                      >
                        Previous
                      </button>
                      <span>Page {commentPagination.page} of {commentPagination.totalPages}</span>
                      <button
                        type="button"
                        disabled={commentPage >= commentPagination.totalPages}
                        onClick={() => setCommentPage((page) => page + 1)}
                      >
                        Next
                      </button>
                    </nav>
                  )}
                </>
              )}
            </>
          )}
        </section>
      ))}
    </>
  );
}
