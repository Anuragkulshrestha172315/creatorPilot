import type * as account from '../dao/account.dao.js';
import { endpoint, field } from './studio.controller.js';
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
    rename: endpoint((u, b) => dao.rename(u, field(b.name, 100))),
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
