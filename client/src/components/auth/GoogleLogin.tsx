import { useEffect, useRef, useState } from 'react';

import { authApi } from '../../services/authApi';
import { useAppDispatch } from '../../store/hooks';
import { setCredentials } from '../../features/auth/authSlice';
import { getApiErrorDetails } from '../../utils/apiErrors';
import AuthFeedback from './AuthFeedback';
type Google = {
  accounts: {
    oauth2?: import('../../explorer/Owner').OAuth;
    id: {
      initialize: (options: { client_id: string; callback: (input: { credential: string }) => void }) => void;
      renderButton: (node: HTMLElement, options: { theme: string; size: string }) => void;
    };
  };
};
declare global {
  interface Window {
    google?: Google;
  }
}
export default function GoogleLogin() {
  const root = useRef<HTMLDivElement>(null);
  const config = authApi.useGoogleConfigQuery();
  const [login] = authApi.useGoogleLoginMutation();
  const dispatch = useAppDispatch();
  const [error, setError] = useState('');
  const clientId = config.data?.data.clientId;
  useEffect(() => {
    if (!clientId) return;
    let active = true;
    const show = () => {
      if (!active || !root.current || !window.google?.accounts) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async ({ credential }) => {
          if (!active) return;
          try {
            const response = await login({ credential }).unwrap();
            dispatch(setCredentials(response.data));
          } catch (e) {
            setError(getApiErrorDetails(e, 'Google sign-in failed.').message);
          }
        },
      });
      window.google.accounts.id.renderButton(root.current, { theme: 'outline', size: 'large' });
    };
    const script = document.createElement('script');
    if (window.google?.accounts) show();
    else {
      script.src = 'https://accounts.google.com/gsi/client';
      script.onload = show;
      script.onerror = () => setError('Google sign-in is unavailable. Use email instead.');
      document.head.append(script);
    }
    return () => {
      active = false;
      script.remove();
    };
  }, [clientId, login, dispatch]);
  if (!clientId) return null;
  return (
    <div className="mb-5">
      <div className="xp-google" ref={root} />
      <div className="xp-divider">or use email</div>
      {error && <AuthFeedback kind="error" message={error} />}
    </div>
  );
}
