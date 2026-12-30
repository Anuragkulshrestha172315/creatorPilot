import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth } from './authApi';

// A shared cache lets logout clear discovery and private studio data together.
export const channelApi = createApi({
  reducerPath: 'channelApi',
  baseQuery: baseQueryWithReauth,
  endpoints: () => ({}),
});
