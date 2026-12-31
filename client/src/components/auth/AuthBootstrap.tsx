import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import AuthFeedback from './AuthFeedback';
import { authApi } from '../../services/authApi';
import { channelApi } from '../../services/channelApi';
import {
  clearCredentials,
  setAuthInitialized,
  setCredentials,
  setInitializationError,
} from '../../features/auth/authSlice';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import type { AppDispatch } from '../../store/store';
import { getSessionRetryMessage, isUnauthorizedError } from '../../utils/apiErrors';

interface AuthBootstrapProps {
  children: ReactNode;
}

let bootstrapTask: Promise<boolean> | null = null;

const refreshSession = (dispatch: AppDispatch): Promise<boolean> => {
  if (!bootstrapTask) {
    const request = dispatch(
      authApi.endpoints.refresh.initiate(undefined, {
        subscribe: false,
        forceRefetch: true,
      }),
    );

    bootstrapTask = request
      .unwrap()
      .then((response) => {
        dispatch(setCredentials(response.data));
        return true;
      })
      .catch((error: unknown) => {
        if (isUnauthorizedError(error)) {
          dispatch(clearCredentials());
        } else {
          dispatch(setInitializationError(getSessionRetryMessage(error)));
        }
        return false;
      })
      .finally(() => {
        dispatch(setAuthInitialized());
        bootstrapTask = null;
      });
  }

  return bootstrapTask;
};

export default function AuthBootstrap({ children }: AuthBootstrapProps) {
  const dispatch = useAppDispatch();
  const { initializationError, initialized, user } = useAppSelector((state) => state.auth);
  const [retrying, setRetrying] = useState(false);
  const previousUserId = useRef(user?.id ?? null);

  useLayoutEffect(() => {
    const userId = user?.id ?? null;
    if (previousUserId.current === userId) return;
    previousUserId.current = userId;
    dispatch(channelApi.util.resetApiState());
    dispatch(authApi.util.resetApiState());
  }, [dispatch, user?.id]);

  useEffect(() => {
    if (!initialized) {
      void refreshSession(dispatch);
    }
  }, [dispatch, initialized]);

  const retrySession = async () => {
    setRetrying(true);
    try {
      const refreshed = await refreshSession(dispatch);
      if (refreshed) {
        void dispatch(
          authApi.endpoints.me.initiate(undefined, {
            subscribe: false,
            forceRefetch: true,
          }),
        );
      }
    } finally {
      setRetrying(false);
    }
  };

  return (
    <>
      {initializationError && (
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-3 px-4 pt-4 sm:px-6 lg:px-8">
          <AuthFeedback kind="error" message={initializationError} />
          <button
            className="text-xs font-semibold text-forest underline underline-offset-4 hover:text-clay focus-visible:outline focus-visible:outline-2 focus-visible:outline-clay focus-visible:outline-offset-4 disabled:opacity-60"
            type="button"
            disabled={retrying}
            onClick={() => void retrySession()}
          >
            {retrying ? 'Retrying session check…' : 'Retry session check'}
          </button>
        </div>
      )}
      {children}
    </>
  );
}
