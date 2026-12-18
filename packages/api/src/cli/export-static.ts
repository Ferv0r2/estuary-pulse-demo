// Writes every published document, exactly as the API would answer for it, to static JSON for the
// web app's static build. Reads through the same function the API's handlers use, so drafts, blocked
// issues and stale runs cannot leak into the export.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openDb } from '@pulse/worker/db/open';
import { listPublishedKeys } from '@pulse/worker/db/publish';
import { dataDir, root } from '@pulse/worker/cli/paths';
import { DEFAULT_THRESHOLD } from '@pulse/worker/llm/judge';
import { recordAllSessions } from '@pulse/worker/record';
import { labeledSet } from '@pulse/worker/world/labeled-set';
import { screenPath, screenResponse } from '../screens.ts';

const outDir = join(root, 'packages/web/static-data');
mkdirSync(outDir, { recursive: true });

const db = await openDb(dataDir);
const keys = await listPublishedKeys(db);
const screens: Record<string, { status: number; body: unknown }> = {};
for (const key of keys) {
  const res = await screenResponse(db, key);
  screens[screenPath(key)] = { status: res.status, body: res.body };
}
await db.close();
writeFileSync(join(outDir, 'screens.json'), JSON.stringify(screens));

const sessions = await recordAllSessions();
writeFileSync(join(outDir, 'sessions.json'), JSON.stringify(sessions));
writeFileSync(join(outDir, 'judge.json'), JSON.stringify({ threshold: DEFAULT_THRESHOLD, items: labeledSet() }));

const byStatus = Object.values(screens).reduce<Record<number, number>>((a, s) => ((a[s.status] = (a[s.status] ?? 0) + 1), a), {});
console.log(`Exported ${keys.length} screens to ${outDir} (${Object.entries(byStatus).map(([s, n]) => `${n} x ${s}`).join(', ')})`);
console.log(`Recorded ${Object.keys(sessions).length} console sessions, one per fault combination.`);
