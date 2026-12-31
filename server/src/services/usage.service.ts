import { reserve } from '../dao/account.dao.js';

export async function measure<T>(
  userId: string,
  feature: string,
  model: string,
  run: (report: (input: number, output: number) => void) => Promise<T>,
) {
  const finish = await reserve(userId, feature, model);
  let input = 0,
    output = 0,
    ok = false;
  try {
    const result = await run((i, o) => {
      input = i;
      output = o;
    });
    ok = true;
    return result;
  } finally {
    await finish(ok, input, output);
  }
}
