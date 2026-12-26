import { ChannelConnectionEmptyState, DataState, PageHeading } from '../components/dashboard/DashboardUI';
import { useChannelData } from '../hooks/useChannelData';
import { useMeQuery } from '../services/authApi';
import { getApiErrorDetails } from '../utils/apiErrors';

export default function SettingsPage() {
  const { data, isLoading, error: accountError } = useMeQuery();
  const { status, error, channel, isSampleData } = useChannelData();
  const user = data?.data.user;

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
        ) : channel ? (
          <dl className="dashboard-account-card">
            <div className="dashboard-account-row"><dt>Channel</dt><dd>{channel.snippet.title}</dd></div>
            <div className="dashboard-account-row"><dt>Channel ID</dt><dd>{channel.id}</dd></div>
            <div className="dashboard-account-row">
              <dt>Connection</dt>
              <dd>{isSampleData ? 'Sample preview only' : 'Connected'}</dd>
            </div>
          </dl>
        ) : (
          <ChannelConnectionEmptyState />
        )}
      </section>
    </>
  );
}
