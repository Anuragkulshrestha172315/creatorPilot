import { preferenceUpdate } from '../services/preferences.service.js';
import { AppError } from '../utils/AppError.js';
import { channelPattern, videoPattern } from '../services/explore.service.js';
import type * as account from '../dao/account.dao.js';
import { endpoint, field } from './studio.controller.js';
const optional = (v: unknown, max: number) => (v === undefined ? undefined : v === '' ? '' : field(v, max));
export function createAccountController({
  dao,
  revoke,
  cancel,
}: {
  dao: typeof account;
  revoke: (id: string) => Promise<boolean>;
  cancel: (id: string) => Promise<void>;
}) {
  return {
    usage: endpoint((u) => dao.usage(u)),
    export: endpoint((u) => dao.exportAccount(u)),
    profile: endpoint((u) => dao.profile(u)),
    preferences: endpoint((u, b) => dao.updatePreferences(u, preferenceUpdate(b))),
    bookmark: endpoint((u, b) => {
      if (
        typeof b.id !== 'string' ||
        (!channelPattern.test(b.id) && !videoPattern.test(b.id)) ||
        typeof b.save !== 'boolean'
      )
        throw new AppError(400, 'Invalid bookmark.');
      return dao.bookmark(u, b.id, b.save);
    }),
    rename: endpoint((u, b) =>
      dao.rename(u, field(b.name, 100), optional(b.bio, 400), optional(b.niche, 80)),
    ),
    password: endpoint(async (u, b) =>
      dao.changePassword(u, await dao.confirm(u, b.currentPassword), b.password as string),
    ),
    erase: endpoint(async (u, b) => {
      const hash = await dao.confirm(u, b.password);
      await cancel(u);
      const revoked = await revoke(u);
      await dao.erase(u, hash);
      return { deleted: true, revoked };
    }),
  };
}
