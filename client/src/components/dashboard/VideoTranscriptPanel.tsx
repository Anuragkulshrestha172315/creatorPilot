import { useEffect, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  useDeleteVideoTranscriptMutation,
  useGetYouTubeOAuthStatusQuery,
  useGetVideoTranscriptQuery,
  useImportVideoCaptionsMutation,
  useSaveVideoTranscriptMutation,
} from '../../services/channelApi';
import { useAppSelector } from '../../store/hooks';
import { getApiErrorDetails } from '../../utils/apiErrors';
import { MAX_TRANSCRIPT_CHARACTERS, normalizeTranscriptText, validateTranscriptText } from '../../utils/transcript';
import { formatDateTime } from './DashboardUI';

export function VideoTranscriptPanel({
  videoId,
  isSampleData,
}: {
  videoId: string;
  isSampleData: boolean;
}) {
  const userId = useAppSelector((state) => state.auth.user?.id ?? '');
  const transcriptQuery = useGetVideoTranscriptQuery(
    { userId, videoId },
    { skip: isSampleData || !userId || !videoId },
  );
  const youtubeStatusQuery = useGetYouTubeOAuthStatusQuery(userId, {
    skip: isSampleData || !userId,
  });
  const [saveTranscript, saveResult] = useSaveVideoTranscriptMutation();
  const [deleteTranscript, deleteResult] = useDeleteVideoTranscriptMutation();
  const [importCaptions, importResult] = useImportVideoCaptionsMutation();
  const transcript = transcriptQuery.currentData?.data.transcript ?? null;
  const [draft, setDraft] = useState('');
  const [format, setFormat] = useState<'text' | 'srt'>('text');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    setDraft(transcript?.text ?? '');
    setFormat('text');
    setError('');
    setSuccess('');
  }, [transcript, videoId]);

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;

    const extension = file.name.split('.').pop()?.toLowerCase();
    if (extension !== 'txt' && extension !== 'srt') {
      setError('Choose a .txt or .srt file.');
      setSuccess('');
      return;
    }

    try {
      const contents = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
      const validationError = validateTranscriptText(contents);
      if (validationError) {
        setError(validationError);
        setSuccess('');
        return;
      }
      const fileFormat = extension === 'srt' ? 'srt' : 'text';
      const normalized = normalizeTranscriptText(contents, fileFormat);
      const normalizedError = validateTranscriptText(normalized);
      if (normalizedError) {
        setError(normalizedError);
        setSuccess('');
        return;
      }
      setDraft(normalized);
      setFormat(fileFormat);
      setError('');
      setSuccess(`${file.name} loaded. Save to store this transcript.`);
    } catch {
      setError('This file could not be read as plain UTF-8 text.');
      setSuccess('');
    }
  };

  const handleSave = async () => {
    const validationError = validateTranscriptText(draft);
    if (validationError) {
      setError(validationError);
      setSuccess('');
      return;
    }

    const normalized = normalizeTranscriptText(draft, format);
    const normalizedError = validateTranscriptText(normalized);
    if (normalizedError) {
      setError(normalizedError);
      setSuccess('');
      return;
    }
    if (transcript && normalized !== transcript.text &&
      !window.confirm('Replace the saved transcript with this text?')) return;

    setError('');
    setSuccess('');
    try {
      const result = await saveTranscript({ userId, videoId, text: normalized, format }).unwrap();
      setDraft(result.data.transcript?.text ?? normalized);
      setFormat('text');
      setSuccess('Transcript saved.');
    } catch (requestError: unknown) {
      setError(getApiErrorDetails(requestError, 'The transcript could not be saved.').message);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this transcript? This cannot be undone.')) return;
    setError('');
    setSuccess('');
    try {
      await deleteTranscript({ userId, videoId }).unwrap();
      setDraft('');
      setFormat('text');
      setSuccess('Transcript deleted.');
    } catch (requestError: unknown) {
      setError(getApiErrorDetails(requestError, 'The transcript could not be deleted.').message);
    }
  };

  const handleImportCaptions = async () => {
    if (transcript && !window.confirm('Replace the saved transcript with YouTube captions?')) return;
    setError('');
    setSuccess('');
    try {
      const result = await importCaptions({ userId, videoId }).unwrap();
      setDraft(result.data.transcript.text);
      setFormat('text');
      setSuccess('YouTube captions imported.');
    } catch (requestError: unknown) {
      setError(getApiErrorDetails(requestError, 'YouTube captions could not be imported.').message);
    }
  };

  const setDraftText = (value: string) => {
    setDraft(value);
    setFormat('text');
    setError(validateTranscriptText(value) ?? '');
    setSuccess('');
  };
  const transcriptIsLoading = transcriptQuery.isLoading || transcriptQuery.isFetching;
  const mutationIsLoading = saveResult.isLoading || deleteResult.isLoading;
  const normalizedDraft = normalizeTranscriptText(draft, format);
  const canSave = Boolean(normalizedDraft) &&
    normalizedDraft !== transcript?.text &&
    !mutationIsLoading &&
    !transcriptIsLoading;

  return (
    <>
      <div className="dashboard-transcript-heading">
        <div>
          <h2 className="dashboard-section-heading">Transcript</h2>
          {transcript ? (
            <p>
              {transcript.text.length.toLocaleString()} characters · Last updated{' '}
              {formatDateTime(transcript.updatedAt)}
            </p>
          ) : (
            <p>Transcript needed · {draft.length.toLocaleString()} characters</p>
          )}
        </div>
        {transcript && (
          <span className="dashboard-transcript-badge">Transcript added</span>
        )}
      </div>

      {isSampleData ? (
        <p className="dashboard-transcript-notice" role="status">
          Transcript editing is available for connected channel videos, not the sample preview.
        </p>
      ) : transcriptIsLoading ? (
        <p className="dashboard-transcript-notice" role="status">Loading transcript…</p>
      ) : transcriptQuery.error ? (
        <p className="dashboard-transcript-error" role="alert">
          {getApiErrorDetails(transcriptQuery.error, 'The transcript could not be loaded.').message}
        </p>
      ) : (
        <>
          {youtubeStatusQuery.isLoading ? (
            <p className="dashboard-transcript-notice" role="status">Checking YouTube authorization…</p>
          ) : youtubeStatusQuery.data?.data.configured && youtubeStatusQuery.data.data.connected ? (
            <button
              className="dashboard-button"
              type="button"
              onClick={() => void handleImportCaptions()}
              disabled={importResult.isLoading || transcriptIsLoading || saveResult.isLoading || deleteResult.isLoading}
            >
              {importResult.isLoading ? 'Importing captions…' : 'Import captions'}
            </button>
          ) : youtubeStatusQuery.error ? (
            <p className="dashboard-transcript-error" role="alert">
              {getApiErrorDetails(youtubeStatusQuery.error, 'YouTube authorization status could not be loaded.').message}
            </p>
          ) : youtubeStatusQuery.data?.data.configured ? (
            <p className="dashboard-transcript-notice">
              Connect with YouTube in <Link to="/dashboard/settings">Settings</Link> using the account that owns this channel.
            </p>
          ) : (
            <p className="dashboard-transcript-notice" role="status">
              Automatic caption import is not configured. Paste or upload a transcript below.
            </p>
          )}
          {!transcript && (
            <div className="dashboard-transcript-needed">
              <strong>Transcript needed</strong>
              <p>
                Add your own script, or download the transcript in YouTube Studio under{' '}
                <strong>Subtitles</strong> &gt; <strong>Download</strong>.
              </p>
            </div>
          )}
          <label className="dashboard-transcript-file">
            <span>Upload a .txt or .srt file</span>
            <input type="file" accept=".txt,.srt,text/plain" onChange={(event) => void handleFile(event)} />
          </label>
          <label className="dashboard-transcript-editor">
            <span>Paste or edit transcript text</span>
            <textarea
              value={draft}
              onChange={(event) => setDraftText(event.target.value)}
              maxLength={MAX_TRANSCRIPT_CHARACTERS}
              rows={12}
              aria-describedby="transcript-character-count"
            />
          </label>
          <div className="dashboard-transcript-footer">
            <span id="transcript-character-count" aria-live="polite">
              {draft.length.toLocaleString()} / {MAX_TRANSCRIPT_CHARACTERS.toLocaleString()} characters
            </span>
            <div>
              <button
                className="dashboard-button"
                type="button"
                onClick={() => void handleSave()}
                disabled={!canSave || Boolean(validateTranscriptText(draft))}
              >
                {saveResult.isLoading ? 'Saving…' : transcript ? 'Save changes' : 'Save transcript'}
              </button>
              {transcript && (
                <button
                  className="dashboard-button dashboard-button-secondary"
                  type="button"
                  onClick={() => void handleDelete()}
                  disabled={mutationIsLoading}
                >
                  {deleteResult.isLoading ? 'Deleting…' : 'Delete transcript'}
                </button>
              )}
            </div>
          </div>
        </>
      )}
      {error && <p className="dashboard-transcript-error" role="alert">{error}</p>}
      {success && <p className="dashboard-transcript-notice" role="status">{success}</p>}
    </>
  );
}
