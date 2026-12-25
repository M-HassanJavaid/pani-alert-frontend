import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';

const mine = resolve('src/shared');
const theirs = resolve('../backend/src/shared');
const read = (dir) =>
  Object.fromEntries(
    readdirSync(dir, { recursive: true })
      .map(String)
      .filter((f) => f.endsWith('.js'))
      .map((f) => [
        f.replaceAll('\\', '/'),
        readFileSync(join(dir, f), 'utf8').replaceAll('\r\n', '\n'),
      ]),
  );

it.skipIf(!existsSync(theirs))(
  'has the same shared code as the backend (npm run sync:shared)',
  () => {
    expect(read(mine)).toEqual(read(theirs));
  },
);
