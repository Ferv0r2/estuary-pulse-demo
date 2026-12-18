import type { Quote } from '../docs.ts';
import type { Db } from '../db/open.ts';
import { HOUR } from '../world/clock.ts';

/** A price older than this at the run's as-of counts as unavailable. */
const MAX_AGE = 90 * 60_000;

export const roundPrice = (p: number) => {
  const decimals = p >= 1000 ? 0 : p >= 100 ? 1 : p >= 1 ? 2 : 4;
  return Number(p.toFixed(decimals));
};
export const roundPct = (n: number) => Math.round(n * 10) / 10;

export type PriceLookup = (assetIds: string[]) => Promise<Map<string, Quote>>;

/** Reads the last 25 hourly closes per asset and turns them into quotes. */
export function sqlPriceLookup(db: Db, asOf: string): PriceLookup {
  return async (assetIds) => {
    const res = await db.query<{ asset_id: string; ts: Date; price: number }>(
      `SELECT asset_id, ts, price FROM prices
        WHERE asset_id = ANY($1) AND ts <= $2 AND ts > $2::timestamptz - interval '25 hours'
        ORDER BY asset_id, ts`,
      [assetIds, asOf],
    );
    const byAsset = new Map<string, { ts: number; price: number }[]>();
    for (const r of res.rows) {
      const list = byAsset.get(r.asset_id) ?? [];
      list.push({ ts: r.ts.getTime(), price: r.price });
      byAsset.set(r.asset_id, list);
    }
    const asOfMs = Date.parse(asOf);
    const out = new Map<string, Quote>();
    for (const id of assetIds) {
      const pts = byAsset.get(id) ?? [];
      const last = pts.at(-1);
      const dayAgo = last ? pts.find((p) => p.ts >= last.ts - 24 * HOUR) : undefined;
      if (!last || !dayAgo || asOfMs - last.ts > MAX_AGE) {
        out.set(id, { status: 'unavailable' });
        continue;
      }
      out.set(id, {
        status: 'ok',
        price: roundPrice(last.price),
        change24h: roundPct((last.price / dayAgo.price - 1) * 100),
        spark: pts.slice(-25).map((p) => roundPrice(p.price)),
      });
    }
    return out;
  };
}

/** What the screens see when the price service times out. */
export const failedPriceLookup: PriceLookup = async () => {
  throw new Error('price service timed out after 3000 ms');
};
