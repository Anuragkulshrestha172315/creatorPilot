import { useAppSelector } from '../store/hooks';
import { createContext, useContext, type ReactNode } from 'react';
import { useStudio } from '../services/studioApi';
import type { defaultBrief } from './Brief';
import type { Account } from './SaveButton';

export const discoveryDefaults = { sort: 'random', duration: 'any', ideas: true, subscriptions: true };
export const recordingDefaults = { speed: 35, size: 36, wpm: 140, mirror: false };
export type Preferences = {
  writing: { brief: typeof defaultBrief; followLanguage: boolean; length: string };
  discovery: typeof discoveryDefaults;
  recording: typeof recordingDefaults;
};
const PreferencesContext = createContext<Partial<Preferences> & { loading?: boolean }>({});
export const usePreferences = () => useContext(PreferencesContext);
export function AccountPreferences({ children }: { children: ReactNode }) {
  const initialized = useAppSelector((s) => s.auth.initialized);
  const { data, busy } = useStudio<Account>('account');
  return (
    <PreferencesContext.Provider value={{ ...data?.preferences, loading: !initialized || busy }}>
      {children}
    </PreferencesContext.Provider>
  );
}
