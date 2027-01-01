import { Workspace } from './Workspace';
import { AudienceSource, publicSource } from './PublicAudience';
import Writing from './Writing';
import { useCopy, LanguagePicker } from './ScriptLanguage';
import { useEffect, useState, useLayoutEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { channelApi as api, type ChannelSortBy } from '../services/channelApi';
import { useAppSelector } from '../store/hooks';
import { getApiErrorDetails } from '../utils/apiErrors';
import { count, date, Icon, Status, thumb } from './UI';
import { Skeleton } from './Skeleton';
import { VideoCard } from './ChannelPage';
import { AudienceIdeas } from './AudienceIdeas';

import { Stage, Problem, Expired, conflict, type Selection } from './Workflow';
export default function Studio() {
  const userId = useAppSelector((s) => s.auth.user!.id);
  const [params, setParams] = useSearchParams();
  const videoId = params.get('video') || '';
  const external = publicSource(params);
  const section = params.get('section');
  const activeSection =
    section === 'topic' || section === 'ideas' || section === 'scripts'
      ? section
      : external || videoId || params.get('source') === 'primary'
        ? 'audience'
        : 'recent';
  const topic = activeSection === 'topic';
  const audience = activeSection === 'audience';
  const { t } = useCopy();
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [params]);
  const query = api.useGetChannelQuery(userId, { skip: !audience });
  const channel = query.currentData?.data;
  const [url, setUrl] = useState('');
  const [connect, link] = api.useConnectChannelMutation();
  const [sync, update] = api.useRefreshChannelMutation();

  async function refresh() {
    if (update.isLoading) return;
    await sync({ userId });
  }
  const active = channel?.channel;
  return (
    <div className="flow">
      <div className="xp-intro">
        <div>
          <h1>Studio</h1>
          <p>
            {topic
              ? t('Start with a topic. Your scripts are private to your account.')
              : audience
                ? 'Turn audience questions into your next video.'
                : activeSection === 'ideas'
                  ? 'Choose a saved idea to start a script.'
                  : activeSection === 'scripts'
                    ? 'Open a private draft to edit or rehearse.'
                    : 'Pick up a project or start a new script.'}
          </p>
        </div>
        {topic ? (
          <LanguagePicker />
        ) : (
          active &&
          !external && (
            <div className="flow-identity">
              <strong>{active.snippet.title}</strong>
              <span>Synced {date(channel.fetchedAt || '')}</span>
              <button className="xp-btn" disabled={update.isLoading} onClick={refresh}>
                Refresh
              </button>
            </div>
          )
        )}
      </div>
      <div className="workspace-tabs" role="group" aria-label="Studio sections">
        {(
          [
            ['recent', 'Recent projects', '/studio'],
            ['audience', t('From audience'), '/studio?source=primary'],
            ['topic', t('From topic'), '/studio?section=topic'],
            ['ideas', t('Saved ideas'), '/studio?section=ideas'],
            ['scripts', t('My scripts'), '/studio?section=scripts'],
          ] as const
        ).map(([key, label, url]) => (
          <Link key={key} aria-current={activeSection === key ? 'page' : undefined} to={url}>
            {label}
          </Link>
        ))}
      </div>
      {activeSection === 'topic' ? (
        <Writing topicStudio />
      ) : activeSection !== 'audience' ? (
        <Workspace key={activeSection} section={activeSection} userId={userId} />
      ) : (
        <AudienceSource primary={active?.snippet.title}>
          <Problem error={update.error} />
          {query.isError ? (
            <Status error={query.error} retry={query.refetch} />
          ) : !channel || update.isLoading ? (
            <Skeleton />
          ) : channel.stale ? (
            <Expired refresh={refresh} />
          ) : !channel.connected ? (
            <Stage step={0}>
              <form
                className="flow-start"
                onSubmit={(e) => {
                  e.preventDefault();
                  const input = url.trim();
                  void connect({
                    userId,
                    url: input.startsWith('@') ? 'https://youtube.com/' + input : input,
                  });
                }}
              >
                <div className="flow-symbol">
                  <Icon name="channel" />
                </div>
                <h2>Connect a YouTube channel</h2>
                <p>
                  Start with up to 50 recent uploads. Studio reads public videos and comments and never posts
                  to YouTube.
                </p>
                <label htmlFor="channel-link">Channel link or handle</label>
                <input
                  className="xp-input"
                  id="channel-link"
                  placeholder="@yourchannel"
                  required
                  value={url}
                  maxLength={2048}
                  onChange={(e) => setUrl(e.target.value)}
                />
                <Problem error={link.error} />
                <button className="xp-btn primary" disabled={link.isLoading || !url.trim()}>
                  {link.isLoading ? 'Connecting…' : 'Connect channel'}
                  <Icon name="arrow" />
                </button>
              </form>
            </Stage>
          ) : (
            <Uploads
              userId={userId}
              videoId={videoId}
              refresh={refresh}
              select={(id) => setParams(id ? { video: id } : { source: 'primary' })}
            />
          )}
        </AudienceSource>
      )}
    </div>
  );
}
function Uploads({ userId, videoId, select, refresh }: Selection & { select: (id: string) => void }) {
  const [search, filter] = useState('');
  const [sortBy, sort] = useState<ChannelSortBy>('publishedAt');
  const query = api.useGetChannelVideosQuery({ userId, sortBy, page: 1, limit: 50, order: 'desc' });
  const history = api.useGetAnalyzedVideosQuery(userId, { skip: !!videoId });
  const data = query.currentData?.data;
  if (data?.stale || conflict(query.error)) return <Expired refresh={refresh} />;
  if (!data || query.error) return <Status error={query.error} retry={query.refetch} shape="videos" />;
  const video = data.videos.find((v) => v.id === videoId);
  if (video)
    return (
      <>
        <div className="flow-video">
          {thumb(video.snippet.thumbnails) && <img src={thumb(video.snippet.thumbnails)} alt="" />}
          <div>
            <strong>{video.snippet.title}</strong>
            <p>
              {count(video.statistics.commentCount)} comments · {date(video.snippet.publishedAt)}
            </p>
          </div>
          <button className="xp-btn" onClick={() => select('')}>
            Change video
          </button>
        </div>
        <Research key={video.id} userId={userId} videoId={videoId} refresh={refresh} />
      </>
    );
  const results = data.videos.filter((v) =>
    v.snippet.title.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const analyzed = history.currentData?.data.videos;
  return (
    <Stage step={1}>
      {videoId && <p role="alert">This upload is unavailable. Choose another video.</p>}
      <div className="xp-row">
        <h2>Pick a video</h2>
        <div className="xp-tools">
          <input
            type="search"
            className="xp-input"
            aria-label="Search uploads"
            value={search}
            onChange={(e) => filter(e.target.value)}
            placeholder="Search uploads"
          />
          <select
            aria-label="Sort uploads"
            value={sortBy}
            onChange={(e) => sort(e.target.value as ChannelSortBy)}
          >
            <option value="publishedAt">Newest</option>
            <option value="comments">Most discussed</option>
            <option value="views">Most viewed</option>
          </select>
        </div>
      </div>
      {!data.videos.length ? (
        <p>No public uploads yet. Refresh after publishing your first video.</p>
      ) : !results.length ? (
        <p>
          No matching uploads. <button onClick={() => filter('')}>Clear search</button>
        </p>
      ) : (
        <div className="xp-grid">
          {results.map((v) => (
            <div key={v.id}>
              <VideoCard video={v} to={'/studio?video=' + v.id} />
              <small>
                {count(v.statistics.commentCount)} comments{' '}
                {analyzed?.some((i) => i.videoId === v.id) && ' · Insights ready'}
              </small>
            </div>
          ))}
        </div>
      )}
      {history.isError && <Status error={history.error} retry={history.refetch} />}
    </Stage>
  );
}
function Research({ userId, videoId, refresh }: Selection) {
  const key = { userId, videoId };
  const [interval, poll] = useState(0);
  const comments = api.useGetVideoCommentStatusQuery(key, { pollingInterval: interval });
  const info = comments.currentData?.data;
  const [start, job] = api.useImportVideoCommentsMutation();
  const running = info?.isImporting || ['queued', 'running', 'importing'].includes(info?.status ?? '');
  useEffect(() => poll(running && !comments.isError ? 2000 : 0), [running, comments.isError]);
  if (conflict(comments.error) || conflict(job.error)) return <Expired refresh={refresh} />;
  if (!info || comments.error) return <Status error={comments.error} retry={comments.refetch} />;
  const importing = running || job.isLoading;
  const disabled = info.status === 'disabled';
  const retry = () => void start(key);
  if (importing || disabled || info.stale || info.status !== 'completed' || info.totalComments < 5)
    return (
      <Stage step={2}>
        <h2>{importing ? 'Importing comments' : 'Import comments'}</h2>
        {importing ? (
          <Job progress={running ? info.progress : 0} />
        ) : (
          <>
            <p>
              {info.stale
                ? 'These comments have expired. Import again to use fresh responses.'
                : disabled
                  ? 'Comments are disabled. Choose a different video.'
                  : info.status === 'completed'
                    ? info.totalComments +
                      ' comments imported. Analysis needs at least five usable comments. Pick another video or re-import later.'
                    : 'Collect up to 500 public comment threads to find recurring questions and requests.'}
            </p>
            {info.message && <p role="alert">{info.message}</p>}
            <Problem error={job.error} />
            {!disabled && (
              <button
                className="xp-btn primary"
                disabled={comments.isFetching || job.isLoading}
                onClick={retry}
              >
                {info.status === 'error'
                  ? 'Retry import'
                  : info.stale || info.status === 'completed'
                    ? 'Re-import comments'
                    : 'Import comments'}
                <Icon name="arrow" />
              </button>
            )}
          </>
        )}
      </Stage>
    );
  return (
    <>
      <Problem error={job.error} />
      <Insights {...key} refresh={refresh} total={info.totalComments} reimport={retry} />
    </>
  );
}
function Job({ progress }: { progress: number }) {
  return (
    <div role="status">
      <progress value={progress} max={100} />
      <p>{progress ? progress + '% complete' : 'Queued'} · You can return to this video later.</p>
    </div>
  );
}
function Insights({
  userId,
  videoId,
  refresh,
  total,
  reimport,
}: Selection & { total: number; reimport: () => void }) {
  const key = { userId, videoId };
  const [interval, poll] = useState(0);
  const query = api.useGetVideoInsightStatusQuery(key, { pollingInterval: interval });
  const data = query.currentData?.data;
  const [analyze, job] = api.useAnalyzeVideoCommentsMutation();
  const running = data?.status === 'queued' || data?.status === 'running';
  useEffect(() => poll(running && !query.isError ? 2000 : 0), [running, query.isError]);
  if (conflict(query.error)) return <Expired refresh={refresh} />;
  if (!data || query.error) return <Status error={query.error} retry={query.refetch} />;
  const error = getApiErrorDetails(job.error, '').message;
  if (conflict(job.error) && /channel/i.test(error)) return <Expired refresh={refresh} />;
  const insufficient =
    ['no-comments', 'too-few-comments'].includes(data.failureCode || '') || conflict(job.error);
  if (data.status !== 'completed' || !data.items.length)
    return (
      <Stage step={3}>
        <h2>{running ? 'Analyzing audience' : 'Analyze audience'}</h2>
        {running || job.isLoading ? (
          <Job progress={running ? data.progress : 0} />
        ) : (
          <>
            <p>
              {total} comments imported. Gemini will group up to 150 usable comments into questions and
              topics.
            </p>
            {data.status === 'completed' && (
              <p>No recurring topics found. Try another upload or import newer comments.</p>
            )}
            {job.error ? (
              <Problem error={job.error} />
            ) : (
              data.failureMessage && <p role="alert">{data.failureMessage}</p>
            )}
            {insufficient || data.status === 'completed' ? (
              <button className="xp-btn primary" onClick={reimport}>
                Re-import comments
              </button>
            ) : (
              <button className="xp-btn primary" disabled={query.isFetching} onClick={() => analyze(key)}>
                {data.status === 'error' ? 'Retry analysis' : 'Analyze audience'}
                <Icon name="arrow" />
              </button>
            )}
          </>
        )}
      </Stage>
    );
  return (
    <AudienceIdeas
      {...key}
      refresh={refresh}
      reimport={reimport}
      insights={
        <section className="flow-insights">
          <h2>Audience insights</h2>
          <p>
            {total} comments imported · {date(data.analyzedAt || '')}
          </p>
          {data.items.map((item, i) => (
            <details key={i} open={i === 0}>
              <summary>
                <small>
                  {item.inference ? 'Inference' : item.kind === 'topic' ? 'Topic' : 'Question'} · {item.count}{' '}
                  mentions
                </small>
                {item.title}
              </summary>
              <p>{item.summary}</p>
              {item.supportingComments?.length ? (
                item.supportingComments.map((c) => <blockquote key={c.id}>{c.text}</blockquote>)
              ) : (
                <p>No supporting excerpts available.</p>
              )}
            </details>
          ))}
          <Link to={'/video/' + videoId}>View public video ↗</Link>
        </section>
      }
    />
  );
}
