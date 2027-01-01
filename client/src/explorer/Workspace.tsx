import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { channelApi } from '../services/channelApi';
import { useStudio, type Source } from '../services/studioApi';
import { Draft } from './AudienceIdeas';
import { date, Icon, Status } from './UI';

type SavedIdea = { _id: string; title: string; need: string; evidence: Source[]; updatedAt: string };
type Library = { saved: SavedIdea[]; reviews: { videoId: string; title: string; updatedAt: string }[] };
type Project = { title: string; updatedAt: string; to: string; kind: 'Script' | 'Audience analysis' };
const ideasPath = '/studio?section=ideas';
const topicPath = '/studio?section=topic';
const audiencePath = '/studio?source=primary';

function IdeaList({ items }: { items: SavedIdea[] }) {
  return items.length ? (
    <>
      {items.map((i) => (
        <Link className="work-row" key={i._id} to={ideasPath + '&idea=' + i._id}>
          <span>
            <strong>{i.title}</strong>
            <small>Saved {date(i.updatedAt)}</small>
          </span>
          <Icon name="arrow" />
        </Link>
      ))}
    </>
  ) : (
    <p>
      Save an idea from an <Link to={audiencePath}>audience analysis</Link> to write it later.
    </p>
  );
}

function Ideas() {
  const [params] = useSearchParams();
  const id = params.get('idea');
  const { data, status } = useStudio<Library>('ideas/workspace');
  if (!data) return status;
  const idea = data.saved.find((i) => i._id === id);
  if (!id)
    return (
      <section className="xp-box">
        <h2>Saved ideas</h2>
        <IdeaList items={data.saved} />
      </section>
    );
  const source = idea?.evidence[0];
  return (
    <>
      <Link className="xp-back" to={ideasPath}>
        <Icon name="back" />
        All saved ideas
      </Link>
      {!idea ? (
        <p role="alert">This idea is unavailable or has expired.</p>
      ) : (
        <div className="flow-columns">
          <section>
            <h2>{idea.title}</h2>
            <p>{idea.need}</p>
            <Draft key={idea._id} idea={idea} />
          </section>
          <section>
            <h2>Supporting comments</h2>
            {!idea.evidence.some((e) => e.type === 'comment') && <p>No supporting excerpts available.</p>}
            {idea.evidence
              .filter((e) => e.type === 'comment')
              .map((c) => (
                <blockquote key={c.id}>{c.text}</blockquote>
              ))}
            {source && (
              <Link
                className="xp-back"
                to={'/studio?' + (source.type === 'public-video' ? 'watch' : 'video') + '=' + source.videoId}
              >
                Open analysis <Icon name="arrow" />
              </Link>
            )}
          </section>
        </div>
      )}
    </>
  );
}
function Projects({ items, all = false }: { items: Project[]; all?: boolean }) {
  const [query, search] = useState('');
  const [limit, more] = useState(10);
  const visible = items.filter((item) => item.title.toLowerCase().includes(query.toLowerCase().trim()));
  return (
    <section className="xp-box">
      <div className="xp-row">
        <h2>{all ? 'My scripts' : 'Recent projects'}</h2>
        {all && (
          <Link className="xp-btn primary" to={topicPath}>
            <Icon name="plus" />
            New script
          </Link>
        )}
      </div>
      {all && items.length > 0 && (
        <input
          type="search"
          className="xp-input"
          aria-label="Search scripts"
          placeholder="Search scripts"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            more(10);
          }}
        />
      )}
      {!items.length ? (
        <p>
          {all
            ? 'Your private scripts will appear here.'
            : 'Your saved drafts and completed audience analyses will appear here.'}
        </p>
      ) : (
        !visible.length && <p>No matching scripts.</p>
      )}
      {visible.slice(0, limit).map((item) => (
        <Link key={item.to} to={item.to} className="work-row">
          <span className="work-symbol">
            <Icon name={item.kind === 'Script' ? 'script' : 'graph'} />
          </span>
          <span>
            <strong>{item.title}</strong>
            <small>
              {item.kind} · {date(item.updatedAt)}
            </small>
          </span>
          <Icon name="arrow" />
        </Link>
      ))}
      {visible.length > limit && (
        <button className="xp-btn xp-more" onClick={() => more(limit + 10)}>
          Show more
        </button>
      )}
    </section>
  );
}
function LibraryView({ userId, all }: { userId: string; all: boolean }) {
  const drafts = useStudio<{ _id: string; title: string; updatedAt: string }[]>('scripts');
  const ideas = useStudio<Library>(all ? '' : 'ideas/workspace');
  const history = channelApi.useGetAnalyzedVideosQuery(userId, { skip: all });
  const projects: Project[] = (drafts.data ?? []).map((d) => ({
    ...d,
    to: '/scripts/' + d._id,
    kind: 'Script',
  }));
  if (all) return drafts.data ? <Projects items={projects} all /> : drafts.status;
  for (const r of ideas.data?.reviews ?? [])
    projects.push({ ...r, to: '/studio?watch=' + r.videoId, kind: 'Audience analysis' });
  for (const v of history.currentData?.data.videos ?? [])
    projects.push({
      title: v.title,
      to: '/studio?video=' + v.videoId,
      updatedAt: v.analyzedAt ?? '',
      kind: 'Audience analysis',
    });
  projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <>
      <div className="work-start">
        <Link to={audiencePath}>
          <Icon name="graph" />
          <span>
            <strong>Analyze a video</strong>
            <small>Find questions in your audience’s comments.</small>
          </span>
          <Icon name="arrow" />
        </Link>
        <Link to={topicPath}>
          <Icon name="script" />
          <span>
            <strong>Write a script</strong>
            <small>Start with a topic or paste your own draft.</small>
          </span>
          <Icon name="arrow" />
        </Link>
      </div>
      <div className="work-home">
        <div>
          {history.isError && <Status error={history.error} retry={history.refetch} />}
          {history.currentData?.data.stale && (
            <p>
              <Link to={audiencePath}>Refresh your channel</Link> to see recent analyses.
            </p>
          )}
          {(drafts.busy || drafts.failed) && drafts.status}
          {!drafts.busy && !history.isLoading && !ideas.busy && <Projects items={projects} />}
        </div>
        <aside className="xp-box">
          <div className="xp-row">
            <h2>Saved ideas</h2>
            <Link className="xp-back" to={ideasPath}>
              View all <Icon name="arrow" />
            </Link>
          </div>
          {ideas.data ? <IdeaList items={ideas.data.saved.slice(0, 4)} /> : ideas.status}
        </aside>
      </div>
    </>
  );
}
export function Workspace({ section, userId }: { section: 'ideas' | 'recent' | 'scripts'; userId: string }) {
  return section === 'ideas' ? <Ideas /> : <LibraryView userId={userId} all={section === 'scripts'} />;
}
