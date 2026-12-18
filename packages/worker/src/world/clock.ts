/** The demo's fixed "now". Every run, price and headline is placed relative to it. */
export const NOW = Date.parse('2026-12-17T15:00:00Z');
export const HOUR = 3_600_000;
export const hoursAgo = (h: number) => new Date(NOW - h * HOUR).toISOString();
export const iso = (ms: number) => new Date(ms).toISOString();
