import { tokenHashesMatch } from './authTokens.js';

export interface RefreshTokenState {
  currentHash: string | null;
  currentExpiresAt: Date | null;
  previousHash: string | null;
  previousExpiresAt: Date | null;
}

export type RefreshTokenMatch = 'current' | 'previous' | 'expired' | 'reuse';

export const classifyRefreshToken = (
  presentedHash: string,
  state: RefreshTokenState,
  now: Date,
): RefreshTokenMatch => {
  if (!state.currentHash || !state.currentExpiresAt || state.currentExpiresAt <= now) {
    return 'expired';
  }

  if (tokenHashesMatch(presentedHash, state.currentHash)) {
    return 'current';
  }

  if (
    state.previousHash &&
    state.previousExpiresAt &&
    state.previousExpiresAt > now &&
    tokenHashesMatch(presentedHash, state.previousHash)
  ) {
    return 'previous';
  }

  return 'reuse';
};
