import { useState } from 'react';
import {
  ChannelConnectionEmptyState,
  DataState,
  PageHeading,
  StaleChannelState,
} from '../components/dashboard/DashboardUI';
import { useChannelData } from '../hooks/useChannelData';
import { useMeQuery } from '../services/authApi';
import { getApiErrorDetails } from '../utils/apiErrors';

export default function SettingsPage() {
  const { data, isLoading, error: accountError } = useMeQuery();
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
    if (!window.confirm(
      'Disconnect this YouTube channel and delete its saved data, including all saved transcripts?',
    )) return;
    setActionError('');
    setActionMessage('');
    try {
      await disconnectChannel();
      setActionMessage('Channel disconnected.');
    } catch (requestError: unknown) {
      setActionError(getApiErrorDetails(requestError, 'The channel could not be disconnected.').message);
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
        {actionError && <p className="dashboard-status dashboard-status-error" role="alert">{actionError}</p>}
        {actionMessage && <p className="dashboard-status" role="status">{actionMessage}</p>}
      </section>
    </>
  );
}
