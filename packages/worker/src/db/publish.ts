import { createHash } from 'node:crypto';
import type { PublishOutcome } from '../docs.ts';
import type { Db } from './open.ts';

/** Stable JSON: object keys sorted, so equal content always hashes equal. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_k, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v,
  );
}

export const contentHash = (body: unknown) => createHash('sha256').update(canonicalJson(body)).digest('hex').slice(0, 16);

export type PublishInput = {
  screenKey: string;
  body: unknown;
  asOf: string;
  runId: string;
  /** Wall-clock time of the publish, recorded on the publish record. */
  at: string;
  /** A generation that produced nothing. The previous publication stays. */
  empty?: string | null;
};

class StaleRun extends Error {
  constructor(readonly currentAsOf: string) {
    super('stale');
  }
}

type PointerRow = { version: number; as_of: Date; content_hash: string; retracted_at: Date | null };

/**
 * Publishes one screen in one transaction: store the body, swap the pointer, write the publish record.
 *
 * - Identical content to the current publication writes nothing (no body, no record) and only moves the
 *   pointer's as-of forward, so a later, older run still loses to it.
 * - The pointer swap is conditional on the new as-of being strictly newer. An older run that finishes
 *   late changes nothing; its body insert rolls back with it.
 */
export async function publish(db: Db, input: PublishInput): Promise<PublishOutcome> {
  const { screenKey, body, asOf, runId, at } = input;

  if (input.empty) {
    const cur = await db.query<{ version: number }>('SELECT version FROM screen_pointers WHERE screen_key = $1', [screenKey]);
    return { outcome: 'kept_previous', version: cur.rows[0]?.version ?? null, reason: input.empty };
  }

  const hash = contentHash(body);
  try {
    return await db.transaction(async (tx) => {
      const cur = (
        await tx.query<PointerRow>(
          'SELECT version, as_of, content_hash, retracted_at FROM screen_pointers WHERE screen_key = $1 FOR UPDATE',
          [screenKey],
        )
      ).rows[0];

      if (cur && cur.content_hash === hash && !cur.retracted_at) {
        await tx.query('UPDATE screen_pointers SET as_of = $2 WHERE screen_key = $1 AND as_of < $2', [screenKey, asOf]);
        return { outcome: 'skipped_identical', version: cur.version } as const;
      }

      const doc = await tx.query<{ id: number }>(
        `INSERT INTO screen_documents (screen_key, content_hash, body, as_of, run_id)
         VALUES ($1, $2, $3::jsonb, $4, $5) RETURNING id`,
        [screenKey, hash, canonicalJson(body), asOf, runId],
      );
      const documentId = doc.rows[0]!.id;

      const swapped = await tx.query<{ version: number }>(
        `INSERT INTO screen_pointers AS p (screen_key, document_id, version, as_of, content_hash)
         VALUES ($1, $2, 1, $3, $4)
         ON CONFLICT (screen_key) DO UPDATE
           SET document_id = EXCLUDED.document_id,
               version = p.version + 1,
               as_of = EXCLUDED.as_of,
               content_hash = EXCLUDED.content_hash,
               retracted_at = NULL
           WHERE p.as_of < EXCLUDED.as_of
         RETURNING version`,
        [screenKey, documentId, asOf, hash],
      );
      const version = swapped.rows[0]?.version;
      if (version === undefined) throw new StaleRun(cur!.as_of.toISOString());

      await tx.query(
        `INSERT INTO publish_records (screen_key, document_id, version, run_id, as_of, published_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [screenKey, documentId, version, runId, asOf, at],
      );
      return { outcome: 'published', version, previousVersion: cur ? cur.version : null } as const;
    });
  } catch (e) {
    if (e instanceof StaleRun) return { outcome: 'rejected_stale', attemptedAsOf: new Date(asOf).toISOString(), currentAsOf: e.currentAsOf };
    throw e;
  }
}

/** Marks the current publication retracted. The read API answers 410 until a newer version is published. */
export async function retract(db: Db, screenKey: string, at: string): Promise<boolean> {
  const res = await db.query('UPDATE screen_pointers SET retracted_at = $2 WHERE screen_key = $1 AND retracted_at IS NULL', [screenKey, at]);
  return (res.affectedRows ?? 0) > 0;
}

export type ReadResult =
  | { status: 'published'; screenKey: string; version: number; asOf: string; publishedAt: string; contentHash: string; body: unknown }
  | { status: 'retracted'; screenKey: string; retractedAt: string }
  | { status: 'missing' };

/** The only read path the API has: through the pointer, to the published body. */
export async function readPublished(db: Db, screenKey: string): Promise<ReadResult> {
  const row = (
    await db.query<{ version: number; as_of: Date; content_hash: string; retracted_at: Date | null; body: unknown; published_at: Date }>(
      `SELECT p.version, p.as_of, p.content_hash, p.retracted_at, d.body, r.published_at
         FROM screen_pointers p
         JOIN screen_documents d ON d.id = p.document_id
         JOIN publish_records r ON r.document_id = p.document_id
        WHERE p.screen_key = $1`,
      [screenKey],
    )
  ).rows[0];
  if (!row) return { status: 'missing' };
  if (row.retracted_at) return { status: 'retracted', screenKey, retractedAt: row.retracted_at.toISOString() };
  return {
    status: 'published',
    screenKey,
    version: row.version,
    asOf: row.as_of.toISOString(),
    publishedAt: row.published_at.toISOString(),
    contentHash: row.content_hash,
    body: row.body,
  };
}

export async function listPublishedKeys(db: Db): Promise<string[]> {
  const res = await db.query<{ screen_key: string }>('SELECT screen_key FROM screen_pointers ORDER BY screen_key');
  return res.rows.map((r) => r.screen_key);
}
