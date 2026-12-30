import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AuthTokenData, AuthUser } from '../../types/auth';

interface AuthState {
  accessToken: string | null;
  user: AuthUser | null;
  initialized: boolean;
  initializationError: string | null;
}

const initialState: AuthState = {
  accessToken: null,
  user: null,
  initialized: false,
  initializationError: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action: PayloadAction<AuthTokenData>) => {
      state.accessToken = action.payload.accessToken;
      state.user = action.payload.user;
      state.initialized = true;
      state.initializationError = null;
    },
    updateName: (state, action: PayloadAction<{ id: string; name: string }>) => {
      if (state.user?.id === action.payload.id) state.user.name = action.payload.name;
    },
    clearCredentials: (state) => {
      state.accessToken = null;
      state.user = null;
      state.initializationError = null;
    },
    setAuthInitialized: (state) => {
      state.initialized = true;
    },
    setInitializationError: (state, action: PayloadAction<string>) => {
      state.initializationError = action.payload;
    },
  },
});

export const { updateName, clearCredentials, setAuthInitialized, setCredentials, setInitializationError } =
  authSlice.actions;
export default authSlice.reducer;
