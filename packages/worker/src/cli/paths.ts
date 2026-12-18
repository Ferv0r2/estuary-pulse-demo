import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';

/** The repository root: the nearest folder up from here that holds pnpm-workspace.yaml. */
function repoRoot() {
  let dir = dirname(fileURLToPath(import.meta.url));
  while (!existsSync(join(dir, 'pnpm-workspace.yaml'))) {
    const up = resolve(dir, '..');
    if (up === dir) throw new Error('pnpm-workspace.yaml not found');
    dir = up;
  }
  return dir;
}

export const root = repoRoot();
export const dataDir = process.env.PULSE_DATA_DIR ?? join(root, '.data/pglite');
