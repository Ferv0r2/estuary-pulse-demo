import { PGlite } from '@electric-sql/pglite';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SCHEMA = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

export type Db = PGlite;

/** Opens an in-process Postgres. No dataDir means in-memory. */
export async function openDb(dataDir?: string): Promise<Db> {
  const fresh = !dataDir || !existsSync(join(dataDir, 'PG_VERSION'));
  const db = new PGlite(dataDir);
  await db.waitReady;
  if (fresh) await db.exec(SCHEMA);
  return db;
}

/** Drops everything and recreates the schema, so one instance can replay many sessions. */
export async function resetDb(db: Db) {
  await db.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await db.exec(SCHEMA);
}
