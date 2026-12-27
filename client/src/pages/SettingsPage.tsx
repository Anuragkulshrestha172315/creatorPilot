import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ChannelConnectionEmptyState,
  DataState,
  PageHeading,
  StaleChannelState,
} from '../components/dashboard/DashboardUI';
import { useChannelData } from '../hooks/useChannelData';
import { useMeQuery } from '../services/authApi';
import {
  useDisconnectYouTubeOAuthMutation,
  useGetYouTubeOAuthStatusQuery,
  useStartYouTubeOAuthMutation,
} from '../services/channelApi';
import { useAppSelector } from '../store/hooks';
import { getApiErrorDetails } from '../utils/apiErrors';

const oauthCallbackMessages: Record<string, { message: string; isError: boolean }> = {
  connected: { message: 'YouTube captions access is connected.', isError: false },
  'permission-denied': {
    message: 'YouTube access was not granted. Grant the requested YouTube permission to import captions.',
    isError: true,
  },
  'channel-mismatch': {
    message: 'The Google account you authorized does not own the channel connected to CreatorPilot. Reconnect with the channel owner account.',
    isError: true,
  },
  'state-invalid': {
    message: 'YouTube authorization expired or failed its security check. Start again from Settings.',
    isError: true,
  },
  'channel-missing': {
    message: 'The connected channel is no longer available. Connect a channel and try again.',
    isError: true,
  },
  'quota-exceeded': {
    message: 'YouTube API quota is exceeded. Try again later.',
    isError: true,
  },
  'access-expired': {
    message: 'YouTube access expired or was revoked. Connect with YouTube again in Settings.',
    isError: true,
  },
  'configuration-missing': {
    message: 'YouTube authorization is not configured on the server.',
    isError: true,
  },
  'authorization-error': {
    message: 'YouTube authorization could not be completed. Try again.',
    isError: true,
  },
};

export default function SettingsPage() {
  const { data, isLoading, error: accountError } = useMeQuery();
  const userId = useAppSelector((state) => state.auth.user?.id ?? '');
  const [searchParams, setSearchParams] = useSearchParams();
  const youtubeStatusQuery = useGetYouTubeOAuthStatusQuery(userId, { skip: !userId });
  const [startYouTubeOAuth, startOAuthResult] = useStartYouTubeOAuthMutation();
  const [disconnectYouTubeOAuth, disconnectOAuthResult] = useDisconnectYouTubeOAuthMutation();
  const {
    status,
    error,
    channel,
    fetchedAt,
    isSampleData,
    stale,
    refreshChannel,
    disconnectChannel,
    isRefreshing,
    isDisconnecting,
  } = useChannelData({ loadVideos: false });
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const user = data?.data.user;

  useEffect(() => {
    const outcome = searchParams.get('youtubeOAuth');
    if (!outcome) return;
    const result = oauthCallbackMessages[outcome];
    if (result) {
      if (result.isError) setActionError(result.message);
      else setActionMessage(result.message);
    }
    const cleanParams = new URLSearchParams(searchParams);
    cleanParams.delete('youtubeOAuth');
    setSearchParams(cleanParams, { replace: true });
  }, [searchParams, setSearchParams]);

  const refresh = async () => {
    setActionError('');
    setActionMessage('');
    try {
      await refreshChannel();
      setActionMessage('Channel data refreshed.');
    } catch (requestError: unknown) {
      setActionError(getApiErrorDetails(requestError, 'Channel data could not be refreshed.').message);
    }
  };

  const disconnect = async () => {
    if (!window.confirm('Disconnect this YouTube channel, revoke YouTube authorization, and delete saved data including all saved transcripts?')) return;
    setActionError('');
    setActionMessage('');
    try {
      const result = await disconnectChannel();
      setActionMessage(result.message);
    } catch (requestError: unknown) {
      setActionError(getApiErrorDetails(requestError, 'The channel could not be disconnected.').message);
    }
  };

  const connectYouTube = async () => {
    if (!userId) return;
    setActionError('');
    setActionMessage('');
    try {
      const result = await startYouTubeOAuth({ userId }).unwrap();
      window.location.assign(result.data.authorizationUrl);
    } catch (requestError: unknown) {
      setActionError(getApiErrorDetails(requestError, 'YouTube authorization could not be started.').message);
    }
  };

  const disconnectYouTube = async () => {
    if (!window.confirm('Disconnect YouTube caption access and revoke its saved authorization?')) return;
    setActionError('');
    setActionMessage('');
    try {
      const result = await disconnectYouTubeOAuth({ userId }).unwrap();
      setActionMessage(result.message);
    } catch (requestError: unknown) {
      setActionError(getApiErrorDetails(requestError, 'YouTube access could not be disconnected.').message);
    }
  };

  return (
    <>
      <PageHeading title="Settings" description="Manage your account and channel connection." />
      <section className="dashboard-settings-section" aria-labelledby="account-details-title">
        <h2 id="account-details-title">Account details</h2>
        {isLoading ? (
          <p className="dashboard-status" role="status">Loading account details…</p>
        ) : accountError ? (
          <p className="dashboard-status dashboard-status-error" role="alert">
            {getApiErrorDetails(accountError, 'Your account details could not be loaded.').message}
          </p>
        ) : user ? (
          <dl className="dashboard-account-card">
            <div className="dashboard-account-row"><dt>Name</dt><dd>{user.name}</dd></div>
            <div className="dashboard-account-row"><dt>Email</dt><dd>{user.email}</dd></div>
            <div className="dashboard-account-row"><dt>Email status</dt><dd>{user.emailVerified ? 'Verified' : 'Not verified'}</dd></div>
            <div className="dashboard-account-row"><dt>Account created</dt><dd>{new Date(user.createdAt).toLocaleDateString()}</dd></div>
          </dl>
        ) : null}
      </section>

      <section className="dashboard-settings-section" aria-labelledby="channel-connection-title">
        <h2 id="channel-connection-title">Channel connection</h2>
        {status !== 'ready' ? (
          <DataState status={status} error={error} />
        ) : stale ? (
          <>
            <StaleChannelState showSettingsLink={false} />
            <button className="dashboard-button" type="button" onClick={refresh} disabled={isRefreshing}>
              {isRefreshing ? 'Refreshing…' : 'Refresh channel'}
            </button>
          </>
        ) : channel ? (
          <>
            <dl className="dashboard-account-card">
              <div className="dashboard-account-row"><dt>Channel</dt><dd>{channel.snippet.title}</dd></div>
              <div className="dashboard-account-row"><dt>Channel ID</dt><dd>{channel.id}</dd></div>
              <div className="dashboard-account-row">
                <dt>Connection</dt>
                <dd>{import.meta.env.DEV && isSampleData ? 'Sample preview only' : 'Connected'}</dd>
              </div>
              {!isSampleData && fetchedAt && (
                <div className="dashboard-account-row">
                  <dt>Last refreshed</dt>
                  <dd>{new Date(fetchedAt).toLocaleString()}</dd>
                </div>
              )}
            </dl>
            {!isSampleData && (
              <div className="dashboard-channel-actions">
                <button className="dashboard-button" type="button" onClick={refresh} disabled={isRefreshing || isDisconnecting}>
                  {isRefreshing ? 'Refreshing…' : 'Refresh channel'}
                </button>
                <button
                  className="dashboard-button dashboard-button-secondary"
                  type="button"
                  onClick={() => void disconnect()}
                  disabled={isRefreshing || isDisconnecting}
                >
                  {isDisconnecting ? 'Disconnecting…' : 'Disconnect channel'}
                </button>
              </div>
            )}
          </>
        ) : (
          <ChannelConnectionEmptyState />
        )}
      </section>

      <section className="dashboard-settings-section" aria-labelledby="youtube-oauth-title">
        <h2 id="youtube-oauth-title">YouTube captions access</h2>
        <p className="dashboard-settings-description">
          Authorize YouTube caption access for the connected channel. This is separate from signing in to CreatorPilot.
        </p>
        {youtubeStatusQuery.isLoading ? (
          <p className="dashboard-status" role="status">Checking YouTube authorization…</p>
        ) : youtubeStatusQuery.error ? (
          <p className="dashboard-status dashboard-status-error" role="alert">
            {getApiErrorDetails(youtubeStatusQuery.error, 'YouTube authorization status could not be loaded.').message}
          </p>
        ) : stale ? (
          <p className="dashboard-status">
            Refresh channel data before authorizing YouTube caption access.
          </p>
        ) : !channel || isSampleData ? (
          <p className="dashboard-status">
            Connect a real YouTube channel before authorizing caption access.
          </p>
        ) : youtubeStatusQuery.data?.data.connected ? (
          <div className="dashboard-channel-actions">
            <p className="dashboard-status" role="status">YouTube caption access is connected.</p>
            <button
              className="dashboard-button dashboard-button-secondary"
              type="button"
              onClick={() => void disconnectYouTube()}
              disabled={disconnectOAuthResult.isLoading}
            >
              {disconnectOAuthResult.isLoading ? 'Disconnecting…' : 'Disconnect YouTube'}
            </button>
          </div>
        ) : (
          <>
            <p className="dashboard-status">
              {youtubeStatusQuery.data?.data.configured
                ? 'Connect the Google account that owns this channel to import captions on demand.'
                : 'Google YouTube authorization is not configured on the server. Paste or upload transcripts as a fallback.'}
            </p>
            <button
              className="dashboard-button"
              type="button"
              onClick={() => void connectYouTube()}
              disabled={startOAuthResult.isLoading || !youtubeStatusQuery.data?.data.configured}
            >
              {startOAuthResult.isLoading ? 'Opening Google…' : 'Connect with YouTube'}
            </button>
          </>
        )}
      </section>
      {actionError && <p className="dashboard-status dashboard-status-error" role="alert">{actionError}</p>}
      {actionMessage && <p className="dashboard-status" role="status">{actionMessage}</p>}
    </>
  );
}
