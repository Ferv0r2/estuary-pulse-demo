import { beforeAll, describe, expect, it } from 'vitest';
import { readPublished } from '../src/db/publish.ts';
import { openDb, type Db } from '../src/db/open.ts';
import { NO_FAULTS, type AssetBody } from '../src/docs.ts';
import { runSession } from '../src/session.ts';

describe('related assets are described from the viewed asset', () => {
  let sol: AssetBody;
  beforeAll(async () => {
    const db: Db = await openDb();
    await runSession(db, NO_FAULTS);
    const doc = await readPublished(db, 'asset:sol');
    if (doc.status !== 'published') throw new Error('asset:sol not published');
    sol = doc.body as AssetBody;
  });

  const relationOf = (id: string) => sol.related.find((r) => r.coin.id === id)?.relation;

  it('rollups are competitors of SOL, not its peers', () => {
    expect(relationOf('arb')).toBe('competitor');
    expect(relationOf('op')).toBe('competitor');
  });

  it('other fast L1s are its industry peers and its primary category comes first', () => {
    expect(relationOf('sui')).toBe('same_industry');
    expect(sol.categories[0]?.name).toBe('High-throughput L1s');
  });

  it('suppliers stay suppliers', () => {
    expect(relationOf('eth')).toBe('supplier');
  });
});
