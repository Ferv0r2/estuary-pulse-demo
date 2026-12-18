import { describe, expect, it } from 'vitest';
import { openDb } from '../src/db/open.ts';
import { DEFAULT_THRESHOLD, statsAt } from '../src/llm/judge.ts';
import { runPipeline, seedReferenceData } from '../src/pipeline.ts';
import { NO_FAULTS } from '../src/docs.ts';
import { labeledSet } from '../src/world/labeled-set.ts';

const items = labeledSet();

describe('mention judge threshold on the labeled set', () => {
  it('has 100 human-labeled items with both classes', () => {
    expect(items).toHaveLength(100);
    expect(items.some((i) => i.label) && items.some((i) => !i.label)).toBe(true);
  });

  it('raising the threshold from 0.4 to 0.7 removes every false positive', () => {
    expect(statsAt(items, 0.4).fp).toBeGreaterThan(10);
    expect(statsAt(items, DEFAULT_THRESHOLD).fp).toBe(0);
  });

  it('pays for it in misses, never in new false positives', () => {
    let prev = statsAt(items, 0);
    for (let t = 0.05; t <= 1; t += 0.05) {
      const s = statsAt(items, t);
      expect(s.fp).toBeLessThanOrEqual(prev.fp);
      expect(s.fn).toBeGreaterThanOrEqual(prev.fn);
      prev = s;
    }
    expect(statsAt(items, 0.7).fn).toBeGreaterThan(statsAt(items, 0.4).fn);
  });

  it('in ingest, a low threshold attaches "near-term" news to NEAR, the default does not', async () => {
    const accepted = async (threshold: number) => {
      const db = await openDb();
      await seedReferenceData(db);
      await runPipeline(db, { runId: 'r', label: '', asOf: '2026-12-17T15:00:00Z', since: '2026-12-17T14:00:00Z', scope: 'changed', faults: NO_FAULTS, startedAt: '', finishedAt: '2026-12-17T15:00:10Z', threshold }, []);
      const r = await db.query<{ accepted: boolean }>("SELECT accepted FROM mentions WHERE news_id = 'n-options-expiry' AND asset_id = 'near'");
      return r.rows[0]?.accepted;
    };
    expect(await accepted(0.3)).toBe(true);
    expect(await accepted(DEFAULT_THRESHOLD)).toBe(false);
  });
});
