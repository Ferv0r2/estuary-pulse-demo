import { Ajv2020 } from 'ajv/dist/2020.js';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { openDb, type Db } from '@pulse/worker/db/open';
import { listPublishedKeys } from '@pulse/worker/db/publish';
import { NO_FAULTS } from '@pulse/worker/docs';
import { runSession } from '@pulse/worker/session';
import { createApp } from '../src/app.ts';
import { openapi } from '../src/openapi.ts';
import { screenPath } from '../src/screens.ts';

const ajv = new Ajv2020({ strict: false, allErrors: true });
ajv.addFormat('date-time', (s: string) => !Number.isNaN(Date.parse(s)) && /T.*Z$/.test(s));
ajv.addSchema(openapi as unknown as object, 'openapi');
function assertMatches(schema: string, body: unknown) {
  const validate = ajv.getSchema(`openapi#/components/schemas/${schema}`)!;
  const ok = validate(body);
  expect(ok, JSON.stringify(validate.errors?.slice(0, 3))).toBe(true);
}
const envelopeFor = (key: string) => ({ home: 'HomeEnvelope', asset: 'AssetEnvelope', category: 'CategoryEnvelope', issue: 'IssueEnvelope' })[key.split(':')[0]!]!;

let db: Db;
let app: ReturnType<typeof createApp>;
beforeAll(async () => {
  // A database that went through the scripted session, with planted faults: blocked issues,
  // a kept-previous home, a stale retry and a retraction all exist in it.
  db = await openDb();
  await runSession(db, { ...NO_FAULTS, paraphraseQuote: true, inventNumber: true, emptyGeneration: true });
  app = createApp(db);
});

describe('responses match the OpenAPI schema', () => {
  it('every published screen validates against its envelope schema', async () => {
    const keys = await listPublishedKeys(db);
    expect(keys.length).toBeGreaterThan(30);
    for (const key of keys) {
      const res = await request(app).get(screenPath(key));
      if (res.status === 410) {
        assertMatches('Retracted', res.body);
        continue;
      }
      expect(res.status, key).toBe(200);
      assertMatches(envelopeFor(key), res.body);
    }
  });

  it('the schema is strict enough to reject a body that drifts from it', () => {
    const validate = ajv.getSchema('openapi#/components/schemas/Quote')!;
    expect(validate({ status: 'ok', price: 1, change24h: 1, spark: [1, 2], extra: true })).toBe(false);
    expect(validate({ status: 'ok', price: '1', change24h: 1, spark: [1, 2] })).toBe(false);
  });

  it('judge eval and console session responses match too', async () => {
    assertMatches('JudgeEval', (await request(app).get('/v1/console/judge')).body);
    const res = await request(app).post('/v1/console/sessions').send({ ...NO_FAULTS, truncateTranslation: true });
    assertMatches('SessionTrace', res.body);
    expect(res.body.runs[3].findings.map((f: { rule: string }) => f.rule)).toContain('translation-complete');
  });

  it('serves the spec it validates against', async () => {
    const res = await request(app).get('/openapi.json');
    expect(res.body.openapi).toBe('3.1.0');
    expect(Object.keys(res.body.paths)).toContain('/v1/screens/home');
  });
});

describe('the API serves only published documents', () => {
  it('a stored body with no publish record and no pointer is not served', async () => {
    await db.query(`INSERT INTO screen_documents (screen_key, content_hash, body, as_of, run_id)
                    VALUES ('asset:ghost', 'abc', '{"coin":{}}', now(), 'draft')`);
    const res = await request(app).get('/v1/screens/assets/ghost');
    expect(res.status).toBe(404);
    assertMatches('NotPublished', res.body);
  });

  it('an issue the quote check blocked exists in the database but is not served', async () => {
    const row = await db.query<{ status: string }>("SELECT status FROM issues WHERE id = 'sui-harborline'");
    expect(row.rows[0]?.status).toBe('blocked');
    expect((await request(app).get('/v1/screens/issues/sui-harborline')).status).toBe(404);
  });

  it('home is the 14:00 publication: the empty 15:00 generation and the stale 13:30 retry were not published', async () => {
    const res = await request(app).get('/v1/screens/home');
    expect(res.body.version).toBe(2);
    expect(res.body.body.movers.length).toBeGreaterThan(0);
    const docs = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM screen_documents WHERE screen_key = 'home' AND run_id = 'r3'");
    expect(docs.rows[0]!.n).toBe(0);
  });

  it('a retracted publication answers 410 and is not cacheable', async () => {
    const res = await request(app).get('/v1/screens/issues/btc-coldridge');
    expect(res.status).toBe(410);
    expect(res.headers['cache-control']).toBe('no-store');
    assertMatches('Retracted', res.body);
  });

  it('published screens carry an ETag and stale-if-error, and revalidate with 304', async () => {
    const first = await request(app).get('/v1/screens/assets/sol');
    expect(first.headers['cache-control']).toContain('stale-if-error=');
    const again = await request(app).get('/v1/screens/assets/sol').set('If-None-Match', first.headers.etag!);
    expect(again.status).toBe(304);
  });

  it('retracting through the console endpoint takes a screen down', async () => {
    expect((await request(app).get('/v1/screens/issues/sol-basket')).status).toBe(200);
    await request(app).post('/v1/console/retractions/sol-basket').expect(200);
    expect((await request(app).get('/v1/screens/issues/sol-basket')).status).toBe(410);
  });
});
