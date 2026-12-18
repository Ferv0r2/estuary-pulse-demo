import { HOUR, NOW } from './clock.ts';
import { COINS } from './coins.ts';
import { NEWS } from './news.ts';
import { gaussian, hashString, mulberry32 } from './random.ts';

const HOURS = 7 * 24;
export const SERIES_START = NOW - HOURS * HOUR;

/** Hours in which the feed has no data for an asset. APT drops out for the last 3 hours. */
const FEED_GAPS: Record<string, (hoursBeforeNow: number) => boolean> = {
  apt: (h) => h < 3,
};

/** The fictional price feed: hourly closes for every coin over the last 7 days, NOW included. */
export function worldPrices(): { asset: string; ts: number; price: number }[] {
  const out: { asset: string; ts: number; price: number }[] = [];
  for (const coin of COINS) {
    const rand = mulberry32(hashString(coin.id) ^ 0x5eed);
    const shocks = new Map<number, number>();
    for (const n of NEWS) {
      for (const hit of n.impact ?? []) {
        if (hit.asset !== coin.id) continue;
        const firstHour = Math.ceil((NOW - n.at * HOUR - SERIES_START) / HOUR);
        shocks.set(firstHour, (shocks.get(firstHour) ?? 0) + (n.at < 1 ? 1 : 0.7) * hit.pct);
        if (n.at >= 1) shocks.set(firstHour + 1, (shocks.get(firstHour + 1) ?? 0) + 0.3 * hit.pct);
      }
    }
    let p: number = coin.base;
    for (let i = 0; i <= HOURS; i++) {
      if (i > 0) {
        const drift = Math.sin((i + hashString(coin.symbol) % 40) / 13) * 0.0006;
        p *= Math.exp(coin.vol * gaussian(rand) + drift * (coin.vol > 0 ? 1 : 0));
        p *= 1 + (shocks.get(i) ?? 0) / 100;
      }
      const hoursBeforeNow = HOURS - i;
      if (FEED_GAPS[coin.id]?.(hoursBeforeNow)) continue;
      out.push({ asset: coin.id, ts: SERIES_START + i * HOUR, price: p });
    }
  }
  return out;
}
