import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SourceResponse } from '../src/data/source.ts';

const origin = vi.hoisted(() => ({ next: [] as (SourceResponse | Error)[] }));
vi.mock('../src/data/source.ts', () => ({
  source: {
    mode: 'server',
    get: async () => {
      const r = origin.next.shift();
      if (!r || r instanceof Error) throw r ?? new Error('no response queued');
      return r;
    },
  },
}));

const { fetchScreen, OriginDown } = await import('../src/data/screens.ts');
const { CACHE_STALE_IF_ERROR } = await import('../src/data/demo-state.ts');

const doc = (version: number) => ({ screenKey: 'issue:sol-basket', version, asOf: '2026-12-17T15:00:00.000Z', body: {} });
const ok = (version: number, cacheControl: string | null = CACHE_STALE_IF_ERROR): SourceResponse => ({ status: 200, body: doc(version), cacheControl });
const down = new TypeError('fetch failed');

let n = 0;
let path: string;
beforeEach(() => {
  path = `/v1/screens/issues/case-${n++}`;
  origin.next = [];
});

describe('edge cache in front of the read API', () => {
  it('serves the last good copy as stale when the origin stops answering', async () => {
    origin.next = [ok(3), down];
    expect(await fetchScreen(path)).toMatchObject({ kind: 'fresh', doc: { version: 3 } });
    expect(await fetchScreen(path)).toMatchObject({ kind: 'stale', doc: { version: 3 } });
  });

  it('treats a 5xx like an outage', async () => {
    origin.next = [ok(2), { status: 503, body: null, cacheControl: null }];
    await fetchScreen(path);
    expect(await fetchScreen(path)).toMatchObject({ kind: 'stale', doc: { version: 2 } });
  });

  it('a 410 deletes the copy, so the retracted story cannot come back during an outage', async () => {
    origin.next = [ok(3), { status: 410, body: { retractedAt: '2026-12-17T15:05:00.000Z' }, cacheControl: 'no-store' }, down];
    await fetchScreen(path);
    expect(await fetchScreen(path)).toEqual({ kind: 'retracted', retractedAt: '2026-12-17T15:05:00.000Z' });
    await expect(fetchScreen(path)).rejects.toBeInstanceOf(OriginDown);
  });

  it('keeps nothing when the response does not allow stale-if-error', async () => {
    origin.next = [ok(1, 'no-store'), down];
    await fetchScreen(path);
    await expect(fetchScreen(path)).rejects.toBeInstanceOf(OriginDown);
  });
});
