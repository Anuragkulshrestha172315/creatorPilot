import { LoadMore, unique } from './LoadMore';
import { CompareButton } from './Compare';
import { SaveButton } from './SaveButton';
import { OwnerAnalytics } from './Owner';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { explorer, type Snapshot } from './api';
import { CoverImage, Chart, count, date, duration, full, Icon, Portrait, Status, thumb } from './UI';
import type { Video } from '../types/youtube';

export function VideoCard({ video: v, to }: { video: Video; to?: string }) {
  const image = v.snippet.thumbnails?.high?.url || thumb(v.snippet.thumbnails);
  return (
    <Link to={to ?? '/video/' + v.id} className="xp-video">
      <div>
        {image && <CoverImage src={image} />}
        <small>{duration(v.contentDetails.durationSeconds)}</small>
      </div>
      <h3>{v.snippet.title}</h3>
      <p>
        {count(v.statistics.viewCount)} views · {date(v.snippet.publishedAt)}
      </p>
    </Link>
  );
}
function Library({ id }: { id: string }) {
  const [sort, setSort] = useState('latest');

  const [metric, setMetric] = useState<'viewCount' | 'likeCount' | 'commentCount'>('viewCount');
  const query = explorer.useUploadsInfiniteQuery({ id, sort });
  const data = query.currentData;
  const videos = unique(data?.pages.flatMap((p) => p.data.videos) ?? []);
  return (
    <>
      <div className="xp-row xp-section" id="videos">
        <h2>Videos</h2>
        <div className="xp-tabs">
          {['latest', 'top'].map((s) => (
            <button
              key={s}
              aria-pressed={sort === s}
              onClick={() => {
                setSort(s);
              }}
            >
              {s === 'latest' ? 'All uploads' : 'Top videos'}
            </button>
          ))}
        </div>
      </div>
      {!data ? (
        <Status shape="videos" error={query.error} retry={query.refetch} />
      ) : (
        <>
          {videos.length ? (
            <>
              <div className="xp-box">
                <div className="xp-row">
                  <h3>Performance by upload</h3>
                  <select
                    aria-label="Chart metric"
                    value={metric}
                    onChange={(e) => setMetric(e.target.value as typeof metric)}
                  >
                    <option value="viewCount">Views</option>
                    <option value="likeCount">Likes</option>
                    <option value="commentCount">Comments</option>
                  </select>
                </div>
                <Chart
                  points={[...videos]
                    .sort((a, b) => a.snippet.publishedAt.localeCompare(b.snippet.publishedAt))
                    .map((v) => ({ label: date(v.snippet.publishedAt), value: v.statistics[metric] }))}
                  label={'Lifetime totals · ' + videos.length + ' loaded videos'}
                />
              </div>
              <div className="xp-grid videos">
                {videos.map((v) => (
                  <article key={v.id}>
                    <VideoCard video={v} />
                    <CompareButton video={v} />
                  </article>
                ))}
              </div>
            </>
          ) : (
            <p>No public uploads on this page.</p>
          )}
          {(query.hasNextPage || query.isFetchNextPageError) && (
            <LoadMore
              label="uploads"
              count={videos.length}
              busy={query.isFetching}
              failed={query.isFetchNextPageError}
              load={() => void query.fetchNextPage()}
            />
          )}
        </>
      )}
    </>
  );
}
function Growth({ history }: { history: Snapshot[] }) {
  const [metric, choose] = useState<'subscribers' | 'views' | 'uploads'>('subscribers');
  return (
    <section className="xp-box">
      <div className="xp-row">
        <h3>Channel growth</h3>
        <select
          value={metric}
          aria-label="Growth metric"
          onChange={(e) => choose(e.target.value as typeof metric)}
        >
          <option value="subscribers">Subscribers</option>
          <option value="views">Views</option>
          <option value="uploads">Uploads</option>
        </select>
      </div>
      {history.length > 1 ? (
        <Chart
          label="Recorded public totals · last 30 days"
          points={history.map((h) => ({ label: date(h.day.slice(0, 10) + 'T12:00:00'), value: h[metric] }))}
        />
      ) : (
        <p>
          First public snapshot recorded. Visit on another day to see changes. Sign in as the owner to explore
          historical growth.
        </p>
      )}
    </section>
  );
}
export default function ChannelPage() {
  const { id = '' } = useParams();
  const query = explorer.usePublicChannelQuery(id);
  const data = query.currentData?.data;
  if (!data) return <Status shape="channel" error={query.error} retry={query.refetch} />;
  const { channel: c } = data;
  return (
    <>
      <Link className="xp-back" to="/?tab=channels">
        <Icon name="back" />
        Discover channels
      </Link>
      <section className="xp-box channel">
        <div className="xp-cover">{c.banner && <CoverImage src={c.banner} eager />}</div>
        <div className="xp-identity">
          <Portrait title={c.snippet.title} url={thumb(c.snippet.thumbnails)} />
          <div>
            <h1>{c.snippet.title}</h1>
            <SaveButton id={id} kind="channel" />
            <p>
              {[
                c.snippet.customUrl,
                c.snippet.country,
                c.snippet.publishedAt && 'Joined ' + date(c.snippet.publishedAt),
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <a
            className="xp-btn"
            href={'https://www.youtube.com/channel/' + id}
            target="_blank"
            rel="noreferrer"
          >
            YouTube <Icon name="up" />
          </a>
        </div>
        {c.snippet.description && (
          <details>
            <summary>About this channel</summary>
            <p className="xp-text">{c.snippet.description}</p>
          </details>
        )}
        <div className="xp-numbers">
          <div>
            <strong>
              {c.statistics.hiddenSubscriberCount ? 'Hidden' : full(c.statistics.subscriberCount)}
            </strong>
            Subscribers
          </div>
          <div>
            <strong>{full(c.statistics.viewCount)}</strong>Channel views
          </div>
          <div>
            <strong>{full(c.statistics.videoCount)}</strong>Public videos
          </div>
        </div>
      </section>
      <OwnerAnalytics channelId={id} />
      <Growth history={data.history} />
      <Library id={id} />
    </>
  );
}
