import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import AuthFeedback from '../auth/AuthFeedback';
import Brand from '../Brand';
import { useChannelData, ChannelDataProvider } from '../../hooks/useChannelData';
import { clearCredentials } from '../../features/auth/authSlice';
import { useLogoutMutation, useMeQuery } from '../../services/authApi';
import { useAppDispatch } from '../../store/hooks';
import { getApiErrorDetails } from '../../utils/apiErrors';
import { formatDateTime } from './DashboardUI';
import './dashboard.css';

const primaryNavigation = [
  { to: '/dashboard', label: 'Overview', icon: 'overview', end: true },
  { to: '/dashboard/videos', label: 'Videos', icon: 'videos', end: false },
  { to: '/dashboard/insights', label: 'Insights', icon: 'insights', end: false },
  { to: '/dashboard/profile', label: 'Profile', icon: 'profile', end: false },
];

const upcomingNavigation: string[] = [];

function NavigationIcon({ name }: { name: string }) {
  const common = {
    fill: 'none',
    stroke: 'currentColor',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    strokeWidth: 1.6,
  };

  if (name === 'overview') {
    return <svg viewBox="0 0 20 20" aria-hidden="true"><path {...common} d="M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3zM12 12h5v5h-5z" /></svg>;
  }
  if (name === 'videos') {
    return <svg viewBox="0 0 20 20" aria-hidden="true"><path {...common} d="M3 5.5A1.5 1.5 0 0 1 4.5 4h7A1.5 1.5 0 0 1 13 5.5v9a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 14.5zM13 8l4-2v8l-4-2" /></svg>;
  }
  if (name === 'settings') {
    return (
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path {...common} d="M8.2 2.8h3.6l.5 1.8c.5.2.9.4 1.3.8l1.8-.5 1.8 3.1-1.3 1.3v1.5l1.3 1.3-1.8 3.1-1.8-.5c-.4.4-.8.6-1.3.8l-.5 1.8H8.2l-.5-1.8c-.5-.2-.9-.4-1.3-.8l-1.8.5-1.8-3.1 1.3-1.3v-1.5L2.8 8l1.8-3.1 1.8.5c.4-.4.8-.6 1.3-.8z" />
        <circle {...common} cx="10" cy="10" r="2.2" />
      </svg>
    );
  }
  if (name === 'profile') {
    return (
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <circle {...common} cx="10" cy="6.5" r="3" />
        <path {...common} d="M4.2 17c.4-3 2.5-4.7 5.8-4.7s5.4 1.7 5.8 4.7" />
      </svg>
    );
  }
  if (name === 'insights') {
    return (
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path {...common} d="M3 16V9h3v7zM8.5 16V4h3v12zM14 16V7h3v9z" />
      </svg>
    );
  }
  return <svg viewBox="0 0 20 20" aria-hidden="true"><path {...common} d="M10 3.2a6.8 6.8 0 1 0 6.8 6.8M10 6v4l2.5 1.5M13.5 2.8h3.7v3.7" /></svg>;
}

function DashboardLayoutContent() {
  const dispatch = useAppDispatch();
  const { pathname } = useLocation();
  const { data, isLoading: isProfileLoading, error: profileError } = useMeQuery();
  const [logout, logoutResult] = useLogoutMutation();
  const [logoutError, setLogoutError] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const {
    channel,
    fetchedAt,
    isConnected,
    isSampleData,
    setPreviewEnabled,
    stale,
  } = useChannelData({ loadVideos: false });
  const sidebarRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const avatarButtonRef = useRef<HTMLButtonElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const previousPathname = useRef(pathname);
  const user = data?.data.user;

  useEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    setDrawerOpen(false);
    setAccountMenuOpen(false);
    window.requestAnimationFrame(() => mainRef.current?.focus());
  }, [pathname]);

  useEffect(() => {
    if (drawerOpen) {
      sidebarRef.current?.querySelector<HTMLElement>('a[href]')?.focus();
    }
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return;
    const handleDrawerKeys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrawerOpen(false);
        window.requestAnimationFrame(() => menuButtonRef.current?.focus());
        return;
      }

      if (event.key === 'Tab') {
        const focusable = sidebarRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
        const first = focusable?.[0];
        const last = focusable?.[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener('keydown', handleDrawerKeys);
    return () => document.removeEventListener('keydown', handleDrawerKeys);
  }, [drawerOpen]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !accountMenuRef.current?.contains(event.target)) {
        setAccountMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountMenuOpen(false);
        window.requestAnimationFrame(() => avatarButtonRef.current?.focus());
      }
    };
    document.addEventListener('pointerdown', handleOutsidePointer);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointer);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [accountMenuOpen]);

  const closeDrawer = (focusMain = false) => {
    setDrawerOpen(false);
    window.requestAnimationFrame(() =>
      (focusMain ? mainRef.current : menuButtonRef.current)?.focus(),
    );
  };

  const signOut = async () => {
    setLogoutError('');
    try {
      await logout().unwrap();
      dispatch(clearCredentials());
    } catch (error: unknown) {
      setLogoutError(getApiErrorDetails(error, 'We could not log you out.').message);
    }
  };

  return (
    <div className="dashboard-shell">
      {drawerOpen && (
        <button
          className="dashboard-scrim"
          type="button"
          aria-label="Close navigation"
          onClick={() => closeDrawer()}
        />
      )}
      <aside
        className={`dashboard-sidebar${drawerOpen ? ' is-open' : ''}`}
        id="dashboard-navigation"
        ref={sidebarRef}
        role={drawerOpen ? 'dialog' : undefined}
        aria-label={drawerOpen ? 'Dashboard navigation' : undefined}
        aria-modal={drawerOpen ? true : undefined}
      >
        <div className="dashboard-brand"><Brand /></div>
        <nav className="dashboard-nav" aria-label="Dashboard navigation">
          <p className="dashboard-nav-label">Workspace</p>
          {primaryNavigation.map((item) => (
            <NavLink
              className={({ isActive }) => `dashboard-nav-link${isActive ? ' is-active' : ''}`}
              end={item.end}
              key={item.to}
              onClick={() => closeDrawer(true)}
              to={item.to}
            >
              <NavigationIcon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
          <p className="dashboard-nav-label dashboard-nav-label-spaced">Create</p>
          <NavLink className={({isActive})=>'dashboard-nav-link'+(isActive?' is-active':'')} to="/dashboard/ideas"><NavigationIcon name="videos" /><span>Ideas</span></NavLink>
          <NavLink className={({isActive})=>'dashboard-nav-link'+(isActive?' is-active':'')} to="/dashboard/scripts"><NavigationIcon name="videos" /><span>Scripts</span></NavLink>
          <NavLink className={({isActive})=>'dashboard-nav-link'+(isActive?' is-active':'')} to="/dashboard/chat"><NavigationIcon name="videos" /><span>Chat</span></NavLink>
          {upcomingNavigation.map((item) => (
            <div className="dashboard-nav-link dashboard-nav-disabled" aria-disabled="true" key={item}>
              <NavigationIcon name="upcoming" />
              <span>{item}</span>
              <small>Coming soon</small>
            </div>
          ))}
          <div className="dashboard-nav-bottom">
            <NavLink
              className={({ isActive }) => `dashboard-nav-link${isActive ? ' is-active' : ''}`}
              onClick={() => closeDrawer(true)}
              to="/dashboard/settings"
            >
              <NavigationIcon name="settings" />
              <span>Settings</span>
            </NavLink>
          </div>
        </nav>
      </aside>

      <div className="dashboard-workspace" inert={drawerOpen}>
        <header className="dashboard-topbar">
          <button
            className="dashboard-menu-button"
            type="button"
            ref={menuButtonRef}
            aria-controls="dashboard-navigation"
            aria-expanded={drawerOpen}
            aria-label={drawerOpen ? 'Close navigation' : 'Open navigation'}
            onClick={() => {
              if (drawerOpen) closeDrawer();
              else {
                setAccountMenuOpen(false);
                setDrawerOpen(true);
              }
            }}
          >
            <span aria-hidden="true">{drawerOpen ? '×' : '☰'}</span>
          </button>
          <div className="dashboard-topbar-spacer" />
          <div className="dashboard-account-menu" ref={accountMenuRef}>
            <button
              className="dashboard-avatar-button"
              type="button"
              ref={avatarButtonRef}
              aria-controls="dashboard-account-popover"
              aria-expanded={accountMenuOpen}
              aria-label="Account menu"
              onClick={() => setAccountMenuOpen((open) => !open)}
            >
              {(user?.name.trim().charAt(0) || 'C').toLocaleUpperCase()}
            </button>
            <div
              className="dashboard-account-popover"
              id="dashboard-account-popover"
              role="region"
              aria-label="Account menu"
              hidden={!accountMenuOpen}
            >
              <div className="dashboard-account-identity">
                <strong>{user?.name ?? (isProfileLoading ? 'Loading account…' : 'Creator')}</strong>
                <span>{user?.email ?? ''}</span>
              </div>
              <Link
                className="dashboard-account-menu-item"
                to="/dashboard/settings"
              >
                Settings
              </Link>
              <button
                className="dashboard-account-menu-item"
                type="button"
                disabled={logoutResult.isLoading}
                onClick={signOut}
              >
                {logoutResult.isLoading ? 'Logging out…' : 'Log out'}
              </button>
            </div>
          </div>
        </header>

        <main className="dashboard-main" id="dashboard-main" ref={mainRef} tabIndex={-1}>
          {!isSampleData && isConnected && stale && (
            <div className="dashboard-stale-banner" role="status">
              <span>Public data needs a successful refresh before it can be shown.</span>
              <Link to="/dashboard/settings">Open Settings</Link>
            </div>
          )}
          {!isSampleData && isConnected && !stale && channel && fetchedAt && (
            <div className="dashboard-public-banner" role="status">
              <strong>Public data</strong>
              <span>Updated {formatDateTime(fetchedAt)}</span>
            </div>
          )}
          {import.meta.env.DEV && isSampleData && (
            <div className="dashboard-sample-banner" role="status">
              <strong>Sample data preview</strong>
              <span>This is demonstration data, not a connected YouTube channel.</span>
              <button
                className="dashboard-exit-preview"
                type="button"
                onClick={() => setPreviewEnabled(false)}
              >
                Exit preview
              </button>
            </div>
          )}
          {(profileError || logoutError) && (
            <AuthFeedback
              kind="error"
              message={
                logoutError ||
                getApiErrorDetails(profileError, 'Your account details could not be loaded.').message
              }
            />
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default function DashboardLayout() {
  return (
    <ChannelDataProvider>
      <DashboardLayoutContent />
    </ChannelDataProvider>
  );
}
