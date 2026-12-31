import type { Preferences } from './Preferences';
import { useStudio } from '../services/studioApi';
import { useAppSelector } from '../store/hooks';
import { Icon } from './UI';
export type Account = {
  preferences?: Partial<Preferences>;
  name: string;
  bio?: string;
  niche?: string;
  saved?: string[];
};
export function SaveButton({ id, kind }: { id: string; kind: string }) {
  const user = useAppSelector((s) => s.auth.user);
  const { data, act, status, busy } = useStudio<Account>('account');
  if (!user) return null;
  const saved = data?.saved?.includes(id) ?? false;
  return (
    <div className="xp-actions">
      <button
        className="xp-btn"
        aria-pressed={saved}
        disabled={!data || busy}
        onClick={() => act('account/saved', 'PATCH', { id, save: !saved })}
      >
        <Icon name="bookmark" />
        {saved ? 'Remove from saved' : 'Save ' + kind}
      </button>
      {status}
    </div>
  );
}
