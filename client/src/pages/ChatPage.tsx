import { useState } from 'react';
import { PageHeading } from '../components/dashboard/DashboardUI';
import { Evidence, useStudio, type Source } from '../services/studioApi';
type Thread = { title: string; _id: string };
type Message = { role: string; text: string; _id: string; sources: Source[] };
const root = 'chat/threads';
function Conversation({ id }: { id: string }) {
  const path = root + '/' + id + '/messages';
  const { data, busy, status, act } = useStudio<Message[]>(path);
  const [question, setQuestion] = useState('');
  return (
    <article>
      {data?.map((m) => (
        <section key={m._id}>
          <strong>{m.role === 'user' ? 'You' : 'CreatorPilot'}</strong>
          <p>{m.text}</p>
          {m.sources?.length > 0 && <Evidence items={m.sources} />}
        </section>
      ))}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act(path, 'POST', { question })) setQuestion('');
        }}
      >
        <label>
          Ask about your audience
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            required
            maxLength={1000}
            placeholder="Which parts of my setup do viewers ask about?"
          />
        </label>
        <button disabled={busy}>Ask</button>
        {status}
      </form>
    </article>
  );
}
export default function ChatPage() {
  const { data, busy, status, act } = useStudio<Thread[]>(root);
  const [id, setId] = useState('');
  const active = data?.find((t) => t._id === id) ?? data?.[0];
  return (
    <div className="studio">
      <PageHeading title="Research chat" />
      <p>
        Search comments, transcripts and audience insights. Only the latest 40 messages per conversation are
        kept.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const row = (await act(root, 'POST', { title: new FormData(form).get('title') })) as Thread | null;
          if (row) {
            setId(row._id);
            form.reset();
          }
        }}
      >
        <label>
          Conversation name
          <input name="title" maxLength={100} required />
        </label>
        <button disabled={busy}>New conversation</button>
      </form>
      {status}
      {data?.map((t) => (
        <button key={t._id} className={active === t ? '' : 'quiet'} onClick={() => setId(t._id)}>
          {t.title}
        </button>
      ))}
      {active && (
        <>
          <Conversation key={active._id} id={active._id} />
          <button
            className="quiet"
            disabled={busy}
            onClick={() => confirm('Delete this conversation?') && act(root + '/' + active._id, 'DELETE')}
          >
            Delete conversation
          </button>
        </>
      )}
    </div>
  );
}
