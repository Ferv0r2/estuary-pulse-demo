// A deterministic stand-in for the LLM that decides whether a text is about a coin.
// It is wrong in the same way the real one was: a ticker that is also an English word
// ("near-term", "a ton of", "op-ed") gets a middling score, higher still when the text is about crypto.

import { hashString } from '../world/random.ts';

export type JudgeCoin = { id: string; symbol: string; name: string };

const CRYPTO_CONTEXT = /\b(token|tokens|staking|stake|chain|on-chain|wallet|exchange|exchanges|validators?|crypto|defi|liquidity|listings?|stablecoin|swaps?|desk|desks|spot|futures|perps?|gas|rollups?|hashrate|mining|lending)\b/gi;

// Market words that make an upper-case ticker read as a ticker, though they say nothing about crypto.
const MARKET_CONTEXT = /\b(fund|position|filing|traders?|holders?|rally|price|developers|upgrade|client|open interest|mainnet|tipping|payouts|corridor)\b/i;

export const DEFAULT_THRESHOLD = 0.7;

/** Confidence that `text` is about `coin`, or null when the coin is not even a candidate. */
export function judgeMention(text: string, coin: JudgeCoin): number | null {
  const escaped = coin.symbol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const cashtag = new RegExp(`\\$${escaped}\\b`).test(text);
  const byName = coin.name.length > 3 && new RegExp(`\\b${coin.name}\\b`).test(text);
  const upper = new RegExp(`\\b${escaped}\\b`).test(text);
  const anyCase = new RegExp(`\\b${escaped}\\b`, 'i').test(text);
  if (!cashtag && !byName && !anyCase) return null;

  const context = Math.min(3, text.match(CRYPTO_CONTEXT)?.length ?? 0);
  const jitter = ((hashString(text + coin.id) % 1000) / 1000 - 0.5) * 0.1;

  let score: number;
  if (cashtag) score = 0.93;
  else if (byName) score = 0.86 + context * 0.02;
  else if (upper) score = context > 0 ? 0.76 + context * 0.04 : MARKET_CONTEXT.test(text) ? 0.78 : 0.56;
  else {
    // Lower-case ticker: usually a word, sometimes shorthand in a crypto text.
    const hyphenated = new RegExp(`\\b${escaped}-`, 'i').test(text);
    score = 0.3 + context * 0.1 - (hyphenated ? 0.04 : 0);
    score = Math.min(score, 0.64);
  }
  return Math.round(Math.max(0.02, Math.min(0.99, score + jitter)) * 100) / 100;
}

export type LabeledItem = { id: string; text: string; coin: string; label: boolean; confidence: number };

export type ThresholdStats = { threshold: number; tp: number; fp: number; fn: number; tn: number; precision: number; recall: number };

export function statsAt(items: LabeledItem[], threshold: number): ThresholdStats {
  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (const it of items) {
    const predicted = it.confidence >= threshold;
    if (predicted && it.label) tp++;
    else if (predicted) fp++;
    else if (it.label) fn++;
    else tn++;
  }
  return { threshold, tp, fp, fn, tn, precision: tp + fp ? tp / (tp + fp) : 1, recall: tp + fn ? tp / (tp + fn) : 1 };
}
