import { beforeEach, describe, expect, it } from 'vitest';
import { openDb, resetDb, type Db } from '../src/db/open.ts';
import { publish, readPublished, retract } from '../src/db/publish.ts';

let db: Db;
beforeEach(async () => {
  db ??= await openDb();
  await resetDb(db);
});

const T1 = '2026-12-17T13:00:00.000Z';
const T2 = '2026-12-17T14:00:00.000Z';
const T15 = '2026-12-17T13:30:00.000Z';
const at = '2026-12-17T14:00:30.000Z';

const count = async (table: string) => (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`)).rows[0]!.n;

describe('conditional pointer swap', () => {
  it('a newer as-of replaces the current publication', async () => {
    await publish(db, { screenKey: 'home', body: { v: 'first' }, asOf: T1, runId: 'r1', at });
    const out = await publish(db, { screenKey: 'home', body: { v: 'second' }, asOf: T2, runId: 'r2', at });

    expect(out).toEqual({ outcome: 'published', version: 2, previousVersion: 1 });
    const read = await readPublished(db, 'home');
    expect(read).toMatchObject({ status: 'published', version: 2, asOf: T2, body: { v: 'second' } });
  });

  it('an older run that finishes late cannot overwrite a newer publication', async () => {
    await publish(db, { screenKey: 'home', body: { v: 'newer' }, asOf: T2, runId: 'r2', at });
    const late = await publish(db, { screenKey: 'home', body: { v: 'older' }, asOf: T15, runId: 'r3', at });

    expect(late).toEqual({ outcome: 'rejected_stale', attemptedAsOf: T15, currentAsOf: T2 });
    expect(await readPublished(db, 'home')).toMatchObject({ version: 1, body: { v: 'newer' } });
    // The rejected run left no body and no publish record behind.
    expect(await count('screen_documents')).toBe(1);
    expect(await count('publish_records')).toBe(1);
  });

  it('a run with the same as-of and different content does not replace the publication', async () => {
    await publish(db, { screenKey: 'home', body: { v: 'a' }, asOf: T2, runId: 'r2', at });
    const out = await publish(db, { screenKey: 'home', body: { v: 'b' }, asOf: T2, runId: 'r2-retry', at });
    expect(out.outcome).toBe('rejected_stale');
  });

  it('concurrent publishes converge on the newest as-of, whichever finishes first', async () => {
    const runs = [
      publish(db, { screenKey: 'asset:sol', body: { p: 3 }, asOf: T2, runId: 'r2', at }),
      publish(db, { screenKey: 'asset:sol', body: { p: 1 }, asOf: T1, runId: 'r1', at }),
      publish(db, { screenKey: 'asset:sol', body: { p: 2 }, asOf: T15, runId: 'r3', at }),
    ];
    await Promise.all(runs);
    expect(await readPublished(db, 'asset:sol')).toMatchObject({ asOf: T2, body: { p: 3 } });
  });
});

describe('idempotent publish', () => {
  it('identical content writes no new body and no new publish record', async () => {
    await publish(db, { screenKey: 'home', body: { a: 1, b: [1, 2] }, asOf: T1, runId: 'r1', at });
    const again = await publish(db, { screenKey: 'home', body: { b: [1, 2], a: 1 }, asOf: T2, runId: 'r2', at });

    expect(again).toEqual({ outcome: 'skipped_identical', version: 1 });
    expect(await count('screen_documents')).toBe(1);
    expect(await count('publish_records')).toBe(1);
  });

  it('a skipped identical publish still moves the as-of forward, so an older run still loses', async () => {
    await publish(db, { screenKey: 'home', body: { v: 'same' }, asOf: T1, runId: 'r1', at });
    await publish(db, { screenKey: 'home', body: { v: 'same' }, asOf: T2, runId: 'r2', at });
    const late = await publish(db, { screenKey: 'home', body: { v: 'from 13:30' }, asOf: T15, runId: 'r3', at });

    expect(late.outcome).toBe('rejected_stale');
    expect(await readPublished(db, 'home')).toMatchObject({ body: { v: 'same' } });
  });

  it('an empty generation keeps the previous publication', async () => {
    await publish(db, { screenKey: 'home', body: { movers: ['sol'] }, asOf: T1, runId: 'r1', at });
    const out = await publish(db, { screenKey: 'home', body: { movers: [] }, asOf: T2, runId: 'r2', at, empty: 'no movers' });

    expect(out).toEqual({ outcome: 'kept_previous', version: 1, reason: 'no movers' });
    expect(await readPublished(db, 'home')).toMatchObject({ version: 1, body: { movers: ['sol'] } });
  });
});

describe('retraction', () => {
  it('a retracted publication is no longer readable', async () => {
    await publish(db, { screenKey: 'issue:x', body: { t: 1 }, asOf: T1, runId: 'r1', at });
    await retract(db, 'issue:x', at);
    expect(await readPublished(db, 'issue:x')).toEqual({ status: 'retracted', screenKey: 'issue:x', retractedAt: at });
  });
});
