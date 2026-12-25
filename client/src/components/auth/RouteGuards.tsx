import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAppSelector } from '../../store/hooks';

function AuthLoading({ retryRequired = false }: { retryRequired?: boolean }) {
  return (
    <main className="grid min-h-screen place-items-center bg-paper px-6 text-ink">
      <p className="font-display text-xl italic text-forest" role="status">
        {retryRequired ? 'Retry the session check above to continue.' : 'Checking your account…'}
      </p>
    </main>
  );
}

export function ProtectedRoute() {
  const { accessToken, initialized, initializationError } = useAppSelector((state) => state.auth);
  const location = useLocation();

  if (!initialized) {
    return <AuthLoading />;
  }

  if (!accessToken && initializationError) {
    return <AuthLoading retryRequired />;
  }

  if (!accessToken) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}

export function GuestRoute() {
  const { accessToken, initialized, initializationError } = useAppSelector((state) => state.auth);

  if (!initialized) {
    return <AuthLoading />;
  }

  if (!accessToken && initializationError) {
    return <AuthLoading retryRequired />;
  }

  return accessToken ? <Navigate to="/dashboard" replace /> : <Outlet />;
}
