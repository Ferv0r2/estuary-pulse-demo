// Builds the demo database the API serves: runs the scripted session with no faults
// into a file-backed PGlite at <repo>/.data/pglite.
import { mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { openDb } from '../db/open.ts';
import { NO_FAULTS } from '../docs.ts';
import { runSession } from '../session.ts';
import { dataDir } from './paths.ts';

rmSync(dataDir, { recursive: true, force: true });
mkdirSync(dirname(dataDir), { recursive: true });
const db = await openDb(dataDir);
const session = await runSession(db, NO_FAULTS);
const counts = session.log.reduce<Record<string, number>>((acc, l) => ((acc[l.outcome] = (acc[l.outcome] ?? 0) + 1), acc), {});
await db.close();
console.log(`Seeded ${dataDir}`);
console.log(`  ${session.runs.length} runs, publish log: ${Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(', ')}`);
