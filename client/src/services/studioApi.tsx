import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { channelApi } from './channelApi';
import { useAppSelector, useAppDispatch } from '../store/hooks';
import { getApiErrorDetails } from '../utils/apiErrors';

type Read = { userId: string; url: string };
type Write = Read & { method: string; body?: unknown };
type Response = { data: unknown };
const api = channelApi.enhanceEndpoints({ addTagTypes: ['Studio'] }).injectEndpoints({
  endpoints: (build) => ({
    studio: build.query<Response, Read>({
      query: ({ url }) => url,
      providesTags: (_, __, a) => [{ type: 'Studio', id: a.userId }],
      keepUnusedDataFor: 0,
    }),
    changeStudio: build.mutation<Response, Write>({
      query: ({ url, method, body }) => ({ url, method, body }),
      invalidatesTags: (_, error, a) => (error ? [] : [{ type: 'Studio', id: a.userId }]),
    }),
  }),
});
export function useStudio<T>(url: string) {
  const userId = useAppSelector((s) => s.auth.user?.id ?? '');
  const read = api.useStudioQuery({ userId, url }, { skip: !userId || !url });
  const [write, result] = api.useChangeStudioMutation();
  const [job, setJob] = useState('');
  const [failure, setFailure] = useState('');
  const [output, setOutput] = useState<Record<string, string>>({});
  const poll = api.useStudioQuery(
    { userId, url: 'writing-jobs/' + job },
    { skip: !job, pollingInterval: job ? 2000 : 0 },
  );
  const task = poll.currentData?.data as
    | { status: string; message: string; result: Record<string, string> }
    | undefined;
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (!job) return;
    if (task?.status === 'completed') {
      setOutput(task.result);
      setJob('');
      setNotice('Saved.');
      dispatch(api.util.invalidateTags([{ type: 'Studio', id: userId }]));
    } else if (task?.status === 'failed' || poll.isError) {
      setJob('');
      setFailure(task?.message || 'Could not check progress. Refresh and retry.');
    }
  }, [task, job, poll.isError, dispatch, userId]);
  const [notice, setNotice] = useState('');
  async function act(path: string, method = 'POST', body?: unknown) {
    setNotice('');
    setFailure('');
    setOutput({});
    try {
      const response = await write({ userId, url: path, method, body }).unwrap();
      const queued = response.data as { jobId?: string };
      if (queued.jobId) setJob(queued.jobId);
      else setNotice('Done.');
      return response.data;
    } catch {
      return null;
    }
  }
  const error = result.error || read.error;
  const busy = !!job || result.isLoading || read.isLoading;
  const status = failure ? (
    <p role="alert">{failure}</p>
  ) : error ? (
    <p role="alert">{getApiErrorDetails(error, 'Please try again.').message}</p>
  ) : (
    <p role="status">
      {job ? (task?.status === 'running' ? 'Writing…' : 'Queued…') : busy ? 'Working…' : notice}
    </p>
  );
  return { output, data: read.currentData?.data as T | undefined, act, busy, status };
}
export type Source = { type: string; id: string; videoId: string; text: string };
export function Evidence({ items }: { items: Source[] }) {
  return (
    <details>
      <summary>View sources</summary>
      {items.map((s) => (
        <blockquote key={s.type + s.id}>
          {s.text} <Link to={'/dashboard/videos/' + s.videoId}>Open video ↗</Link>
        </blockquote>
      ))}
    </details>
  );
}
export type Ideas = {
  ideas: {
    _id: string;
    title: string;
    need: string;
    angle: string;
    hypothesis: boolean;
    count: number;
    coverage: string;
    state: string;
    evidence: Source[];
  }[];
  questions: { title: string; coverage: string; videoId: string }[];
};
