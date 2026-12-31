import { createApi, fetchBaseQuery, type BaseQueryFn, type FetchArgs, type FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
import { Mutex } from 'async-mutex';
import {
  clearCredentials,
  setCredentials,
  setInitializationError,
} from '../features/auth/authSlice';
import { getSessionRetryMessage } from '../utils/apiErrors';
import type {
  ApiResponse,
  AuthTokenData,
  AuthUser,
  LoginInput,
  RegisterInput,
} from '../types/auth';

type UserResponse = ApiResponse<{ user: AuthUser }>;
type AuthResponse = ApiResponse<AuthTokenData>;
type MessageResponse = ApiResponse<Record<string, never>>;

const mutex = new Mutex();
const rawBaseQuery = fetchBaseQuery({
  baseUrl: '/api/v1',
  credentials: 'include',
  prepareHeaders: (headers, { getState }) => {
    const state = getState();
    const token = getAccessToken(state);

    if (token) {
      headers.set('authorization', `Bearer ${token}`);
    }

    return headers;
  },
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const getAccessToken = (state: unknown): string | null => {
  if (!isRecord(state) || !isRecord(state.auth)) {
    return null;
  }

  return typeof state.auth.accessToken === 'string' ? state.auth.accessToken : null;
};

const isAuthUser = (value: unknown): value is AuthUser =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.name === 'string' &&
  typeof value.email === 'string' &&
  typeof value.emailVerified === 'boolean' &&
  typeof value.createdAt === 'string';

const isAuthResponse = (value: unknown): value is AuthResponse =>
  isRecord(value) &&
  isRecord(value.data) &&
  typeof value.data.accessToken === 'string' &&
  isAuthUser(value.data.user);

const endpointPath = (args: string | FetchArgs): string =>
  typeof args === 'string' ? args : args.url;

const endpointsWithoutRefresh = ['auth/google','auth/login', 'auth/register', 'auth/refresh'];

export const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions,
) => {
  await mutex.waitForUnlock();
  let result = await rawBaseQuery(args, api, extraOptions);
  const url = endpointPath(args);
  const shouldRefresh =
    result.error?.status === 401 &&
    !endpointsWithoutRefresh.some((endpoint) => url.endsWith(endpoint));

  if (shouldRefresh && !mutex.isLocked()) {
    const release = await mutex.acquire();

    try {
      const refreshResult = await rawBaseQuery(
        { url: 'auth/refresh', method: 'POST' },
        api,
        extraOptions,
      );

      if (isAuthResponse(refreshResult.data)) {
        api.dispatch(setCredentials(refreshResult.data.data));
        result = await rawBaseQuery(args, api, extraOptions);
      } else if (refreshResult.error?.status === 401) {
        api.dispatch(clearCredentials());
      } else {
        api.dispatch(
          setInitializationError(getSessionRetryMessage(refreshResult.error ?? refreshResult.data)),
        );
      }
    } finally {
      release();
    }
  } else if (shouldRefresh) {
    await mutex.waitForUnlock();
    result = await rawBaseQuery(args, api, extraOptions);
  }

  return result;
};

export const authApi = createApi({
  reducerPath: 'authApi',
  baseQuery: baseQueryWithReauth,
  endpoints: (builder) => ({
    register: builder.mutation<UserResponse, RegisterInput>({
      query: (body) => ({ url: 'auth/register', method: 'POST', body }),
    }),
    verifyEmail: builder.mutation<UserResponse, { token: string }>({
      query: (body) => ({ url: 'auth/verify-email', method: 'POST', body }),
    }),
    resendVerification: builder.mutation<MessageResponse, { email: string }>({
      query: (body) => ({ url: 'auth/resend-verification', method: 'POST', body }),
    }),
    googleConfig: builder.query<ApiResponse<{clientId:string}>,void>({query:()=> 'auth/google'}),
    googleLogin: builder.mutation<AuthResponse,{credential:string}>({
      query:body=>({url:'auth/google',method:'POST',body}),
    }),
    login: builder.mutation<AuthResponse, LoginInput>({
      query: (body) => ({ url: 'auth/login', method: 'POST', body }),
    }),
    refresh: builder.query<AuthResponse, void>({
      query: () => ({ url: 'auth/refresh', method: 'POST' }),
      keepUnusedDataFor: 0,
    }),
    logout: builder.mutation<MessageResponse, void>({
      query: () => ({ url: 'auth/logout', method: 'POST' }),
    }),
    me: builder.query<UserResponse, void>({
      query: () => 'auth/me',
    }),
    forgotPassword: builder.mutation<MessageResponse, { email: string }>({
      query: (body) => ({ url: 'auth/forgot-password', method: 'POST', body }),
    }),
    resetPassword: builder.mutation<UserResponse, { token: string; password: string }>({
      query: (body) => ({ url: 'auth/reset-password', method: 'POST', body }),
    }),
  }),
});

export const {
  useForgotPasswordMutation,
  useLoginMutation,
  useLogoutMutation,
  useMeQuery,
  useRegisterMutation,
  useResendVerificationMutation,
  useResetPasswordMutation,
  useVerifyEmailMutation,
} = authApi;
