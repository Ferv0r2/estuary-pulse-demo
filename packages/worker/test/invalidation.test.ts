import { beforeAll, describe, expect, it } from 'vitest';
import { openDb, type Db } from '../src/db/open.ts';
import { NO_FAULTS, type SessionTrace } from '../src/docs.ts';
import { affectedScreens, type ScreenGraph } from '../src/invalidation.ts';
import { runSession } from '../src/session.ts';

const graph: ScreenGraph = {
  categories: new Map([
    ['fast-l1', ['sol', 'sui', 'usdc']],
    ['payments', ['xrp', 'usdc']],
  ]),
  issues: new Map([
    ['sol-basket', ['sol']],
    ['xrp-corridor', ['xrp']],
  ]),
};

describe('invalidation scope', () => {
  it('a price change regenerates price screens and no issue screen', () => {
    const screens = affectedScreens([{ kind: 'price', asset: 'sol' }], graph, 'scoped');
    expect(screens).toEqual(['home', 'asset:sol', 'asset:sui', 'asset:usdc', 'category:fast-l1']);
  });

  it('the old reference-based scope pulled issue screens in through the asset', () => {
    const screens = affectedScreens([{ kind: 'price', asset: 'sol' }], graph, 'legacy');
    expect(screens).toContain('issue:sol-basket');
  });

  it('a new issue regenerates its own screen and the screens that list it', () => {
    const screens = affectedScreens([{ kind: 'issue', issueId: 'xrp-corridor', assets: ['xrp'] }], graph, 'scoped');
    expect(screens).toEqual(['home', 'asset:xrp', 'category:payments', 'issue:xrp-corridor']);
  });

  it('news the judge attached to no coin regenerates nothing', () => {
    expect(affectedScreens([{ kind: 'news', newsId: 'n', assets: [] }], graph, 'scoped')).toEqual([]);
  });
});

describe('incremental publishing over a session', () => {
  let db: Db;
  let session: SessionTrace;
  beforeAll(async () => {
    db = await openDb();
    session = await runSession(db, NO_FAULTS);
  });

  it('hourly price ticks never republish an existing issue screen', async () => {
    const r2 = session.runs.find((r) => r.runId === 'r2')!;
    expect(r2.changes.filter((c) => c.startsWith('price:')).length).toBeGreaterThan(10);

    // sol-basket was published in r1. Two runs of price ticks later it is still on version 1.
    const records = await db.query<{ version: number }>("SELECT version FROM publish_records WHERE screen_key = 'issue:sol-basket'");
    expect(records.rows.map((r) => r.version)).toEqual([1]);
  });

  it('only changed screens are regenerated, and fewer than the old scope would have', () => {
    const r4 = session.runs.find((r) => r.runId === 'r4')!;
    const issueScreens = r4.regenerated.filter((k) => k.startsWith('issue:'));
    // Only the three issues drafted in this run: the price ticks pulled in none.
    expect(issueScreens).toEqual(['issue:avax-lumen', 'issue:doge-kitepay', 'issue:sui-harborline']);
    expect(r4.legacyRegenerated.length).toBeGreaterThan(r4.regenerated.length);
  });

  it('a late retry with an older as-of is rejected for every screen it touched', () => {
    const r3 = session.log.filter((l) => l.runId === 'r3');
    expect(r3.map((l) => l.outcome)).toEqual(['rejected_stale', 'rejected_stale', 'rejected_stale']);
  });

  it('republishing the same documents writes nothing new', () => {
    const r5 = session.log.filter((l) => l.runId === 'r5');
    expect(r5.length).toBeGreaterThan(20);
    expect(new Set(r5.map((l) => l.outcome))).toEqual(new Set(['skipped_identical']));
  });
});
