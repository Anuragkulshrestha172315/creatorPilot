import { LoadMore } from './LoadMore';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { explorer } from './api';
import { ChannelCard, Status } from './UI';
import { VideoCard } from './ChannelPage';
import { SaveButton, type Account } from './SaveButton';
import { useStudio } from '../services/studioApi';
function Item({ id }: { id: string }) {
  const channel = id.length === 24;
  const c = explorer.usePublicChannelQuery(id, { skip: !channel });
  const v = explorer.usePublicVideoQuery(id, { skip: channel });
  const result = channel ? c : v;
  return (
    <article className="xp-saved-item">
      {c.currentData ? (
        <ChannelCard item={c.currentData.data.channel} />
      ) : v.currentData ? (
        <VideoCard video={v.currentData.data} />
      ) : (
        <Status shape={channel ? 'profile' : 'thumbnail'} error={result.error} retry={result.refetch} />
      )}
      <Link className="xp-back" to={'/studio?' + (channel ? 'channel' : 'watch') + '=' + id}>
        Open in Studio
      </Link>
      <SaveButton id={id} kind={channel ? 'channel' : 'video'} />
    </article>
  );
}
export function Saved() {
  const { data, status } = useStudio<Account>('account');
  const [filter, set] = useState(0);
  const [limit, more] = useState(6);
  const list = [...(data?.saved ?? [])].reverse().filter((id) => !filter || id.length === filter);
  return (
    <>
      <h1>Saved</h1>
      <div className="xp-row xp-section">
        <div className="xp-tabs">
          {(
            [
              ['All', 0],
              ['Videos', 11],
              ['Channels', 24],
            ] as const
          ).map(([label, n]) => (
            <button
              key={n}
              aria-pressed={filter === n}
              onClick={() => {
                set(n);
                more(6);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <p>{list.length} saved</p>
      </div>
      {status}
      {data && !list.length && (
        <p className="xp-note">
          Save a video or channel from its detail page.{' '}
          <Link className="xp-back" to="/">
            Explore YouTube
          </Link>
        </p>
      )}
      <div className="xp-grid">
        {list.slice(0, limit).map((id) => (
          <Item key={id} id={id} />
        ))}
      </div>
      {list.length > limit && <LoadMore count={limit} label="saved items" load={() => more(limit + 6)} />}
    </>
  );
}
