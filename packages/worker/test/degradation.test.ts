import { beforeAll, describe, expect, it } from 'vitest';
import { readPublished } from '../src/db/publish.ts';
import { openDb, type Db } from '../src/db/open.ts';
import { NO_FAULTS, type AssetBody, type HomeBody } from '../src/docs.ts';
import { runSession } from '../src/session.ts';

describe('price feed down in the 15:00 run', () => {
  let db: Db;
  beforeAll(async () => {
    db = await openDb();
    await runSession(db, { ...NO_FAULTS, priceFeedDown: true });
  });

  it('home still publishes, with every price marked unavailable and the news kept', async () => {
    const home = await readPublished(db, 'home');
    expect(home.status).toBe('published');
    if (home.status !== 'published') return;
    const body = home.body as HomeBody;
    expect(home.asOf).toBe('2026-12-17T15:00:00.000Z');
    expect(body.movers.length).toBeGreaterThan(0);
    expect(body.movers.every((m) => m.quote.status === 'unavailable')).toBe(true);
    expect(body.movers.filter((m) => m.news).length).toBeGreaterThan(0);
  });

  it('an asset with fresh news shows the news without a chart', async () => {
    const sui = await readPublished(db, 'asset:sui');
    expect(sui.status).toBe('published');
    if (sui.status !== 'published') return;
    const body = sui.body as AssetBody;
    expect(body.quote).toEqual({ status: 'unavailable' });
    expect(body.series).toBeNull();
    expect(body.news.map((n) => n.id)).toContain('n-sui-harborline');
  });
});
