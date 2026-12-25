import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

/**
 * Fails when a role has to download too much JavaScript (spec 12.7). Run after `npm run build`.
 * The map loads on its own, only on screens that show one.
 */
const LIMIT_KB = 200;
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const manifest = JSON.parse(readFileSync(`${dist}.vite/manifest.json`, 'utf8'));

function files(key, seen = new Set()) {
  if (!seen.has(key)) {
    seen.add(key);
    for (const next of manifest[key].imports ?? []) files(next, seen);
  }
  return seen;
}
const sizeKb = (keys) =>
  [...keys].reduce(
    (sum, k) => sum + gzipSync(readFileSync(dist + manifest[k].file)).length / 1024,
    0,
  );

let failed = false;
for (const role of ['customer', 'owner', 'admin']) {
  const kb = sizeKb(new Set([...files('index.html'), ...files(`src/app/${role}Routes.jsx`)]));
  failed ||= kb > LIMIT_KB;
  process.stdout.write(`${role.padEnd(9)} ${kb.toFixed(1)} kB of ${LIMIT_KB} kB gzip\n`);
}
if (failed) process.exitCode = 1;
