import type { Faults, LogEntry, SessionTrace } from './docs.ts';
import type { Db } from './db/open.ts';
import { runPipeline, seedReferenceData } from './pipeline.ts';

const at = (hhmmss: string) => `2026-12-17T${hhmmss}.000Z`;

/**
 * The scripted afternoon every demo database goes through:
 *
 *  r1 13:00  full build
 *  r2 14:00  incremental: one hour of news and prices
 *  r3 13:30  a retry that started before r2 and finished after it: rejected as stale
 *  r4 15:00  incremental, where the console's faults apply; also retracts a corrected story
 *  r5 15:00  the r4 documents published again after a lost acknowledgement: all skipped
 */
export async function runSession(db: Db, faults: Faults): Promise<SessionTrace> {
  await seedReferenceData(db);
  const log: LogEntry[] = [];
  const clean = { ...faults, paraphraseQuote: false, inventNumber: false, truncateTranslation: false, priceFeedDown: false, emptyGeneration: false };

  const r1 = await runPipeline(db, { runId: 'r1', label: 'Scheduled run', asOf: at('13:00:00'), since: '2026-12-01T00:00:00Z', scope: 'all', faults: clean, startedAt: at('13:00:02'), finishedAt: at('13:00:19') }, log);
  const r2 = await runPipeline(db, { runId: 'r2', label: 'Scheduled run', asOf: at('14:00:00'), since: at('13:00:00'), scope: 'changed', faults: clean, startedAt: at('14:00:02'), finishedAt: at('14:00:11') }, log);
  const r3 = await runPipeline(
    db,
    { runId: 'r3', label: 'Retry of the 13:30 job', asOf: at('13:30:00'), since: null, scope: { screens: ['home', 'asset:link', 'asset:sol'] }, faults: clean, startedAt: at('13:30:05'), finishedAt: at('14:00:41') },
    log,
  );
  const r4 = await runPipeline(
    db,
    {
      runId: 'r4', label: 'Scheduled run', asOf: at('15:00:00'), since: at('14:00:00'), scope: 'changed', faults, startedAt: at('15:00:02'), finishedAt: at('15:00:14'),
      retract: [{ issueId: 'btc-coldridge', reason: 'source corrected: the sale was 120 BTC, not 1,200' }],
    },
    log,
  );
  const r5 = await runPipeline(
    db,
    { runId: 'r5', label: 'Retry of r4 (lost ack)', asOf: at('15:00:00'), since: null, scope: { screens: [...r4.built.keys()] }, faults, republish: r4.built, startedAt: at('15:01:00'), finishedAt: at('15:01:03') },
    log,
  );
  return { faults, runs: [r1.trace, r2.trace, r3.trace, r4.trace, r5.trace], log };
}
