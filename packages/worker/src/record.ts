import { type Db, openDb, resetDb } from './db/open.ts';
import { type Faults, NO_FAULTS, type SessionTrace, faultKey } from './docs.ts';
import { runSession } from './session.ts';

export const FAULT_NAMES = Object.keys(NO_FAULTS) as (keyof Faults)[];

export function allFaultCombos(): Faults[] {
  return Array.from({ length: 2 ** FAULT_NAMES.length }, (_, mask) =>
    Object.fromEntries(FAULT_NAMES.map((k, i) => [k, Boolean(mask & (1 << i))])) as Faults,
  );
}

/** Runs the session once per fault combination on a scratch database, so a static build can replay any of them. */
export async function recordAllSessions(): Promise<Record<string, SessionTrace>> {
  const db: Db = await openDb();
  const out: Record<string, SessionTrace> = {};
  for (const faults of allFaultCombos()) {
    await resetDb(db);
    out[faultKey(faults)] = await runSession(db, faults);
  }
  await db.close();
  return out;
}

/** One live session on a scratch database: what the console runs in server mode. */
export async function runScratchSession(faults: Faults): Promise<SessionTrace> {
  const db = await openDb();
  try {
    return await runSession(db, faults);
  } finally {
    await db.close();
  }
}
