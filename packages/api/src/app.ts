import express, { type Request, type Response } from 'express';
import type { Db } from '@pulse/worker/db/open';
import { type Faults, NO_FAULTS } from '@pulse/worker/docs';
import { DEFAULT_THRESHOLD } from '@pulse/worker/llm/judge';
import { runScratchSession } from '@pulse/worker/record';
import { labeledSet } from '@pulse/worker/world/labeled-set';
import { openapi } from './openapi.ts';
import { ROUTES, screenResponse } from './screens.ts';

export function createApp(db: Db) {
  const app = express();
  app.use(express.json());
  app.set('etag', false);

  app.get('/openapi.json', (_req, res) => {
    res.json(openapi);
  });

  for (const route of ROUTES) {
    app.get(route.path, async (req: Request, res: Response) => {
      const id = typeof req.params.id === 'string' ? req.params.id : '';
      const out = await screenResponse(db, route.key(id));
      res.set(out.headers);
      if (out.status === 200 && req.headers['if-none-match'] === out.headers.ETag) {
        res.status(304).end();
        return;
      }
      res.status(out.status).json(out.body);
    });
  }

  app.get('/v1/console/judge', (_req, res) => {
    res.json({ threshold: DEFAULT_THRESHOLD, items: labeledSet() });
  });

  app.post('/v1/console/sessions', async (req, res) => {
    const faults: Faults = { ...NO_FAULTS };
    for (const k of Object.keys(NO_FAULTS) as (keyof Faults)[]) faults[k] = req.body?.[k] === true;
    res.json(await runScratchSession(faults));
  });

  app.post('/v1/console/retractions/:id', async (req, res) => {
    const screenKey = `issue:${req.params.id}`;
    const at = new Date().toISOString();
    const updated = await db.query('UPDATE screen_pointers SET retracted_at = $2 WHERE screen_key = $1 RETURNING screen_key', [screenKey, at]);
    if (updated.rows.length === 0) {
      res.status(404).json({ error: 'not_published', screenKey });
      return;
    }
    await db.query("UPDATE issues SET status = 'retracted' WHERE id = $1", [req.params.id]);
    res.json({ error: 'retracted', screenKey, retractedAt: at });
  });

  return app;
}
