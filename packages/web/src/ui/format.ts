import { NOW } from '@pulse/worker/world/clock';

export function price(p: number) {
  const digits = p >= 10_000 ? 0 : p >= 1 ? 2 : 4;
  return '$' + p.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export const pct = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(1)}%`;

/** Relative to the demo's fixed "now", so screenshots never age. */
export function ago(iso: string) {
  const mins = Math.round((NOW - Date.parse(iso)) / 60_000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const h = Math.round(mins / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export const hhmm = (iso: string) => `${iso.slice(11, 16)} UTC`;
export const dayTime = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' }) + ' UTC';

export const RELATION_LABEL = { same_industry: 'Same industry', competitor: 'Competitor', supplier: 'Supplier' } as const;
