import { cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// The backend owns the shared schemas, constants and formatters. This copies them here so the
// two projects stay independent. test/shared-sync.test.js fails if the copies differ.
const from = fileURLToPath(new URL('../../backend/src/shared/', import.meta.url));
const to = fileURLToPath(new URL('../src/shared/', import.meta.url));
await rm(to, { recursive: true, force: true });
await cp(from, to, { recursive: true });
