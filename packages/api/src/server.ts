import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { openDb } from '@pulse/worker/db/open';
import { dataDir } from '@pulse/worker/cli/paths';
import { createApp } from './app.ts';

if (!existsSync(join(dataDir, 'PG_VERSION'))) {
  console.error(`No database at ${dataDir}. Run "pnpm seed" first.`);
  process.exit(1);
}
const port = Number(process.env.PORT ?? 8787);
const db = await openDb(dataDir);
createApp(db).listen(port, () => console.log(`Estuary Pulse API on http://localhost:${port}  (spec: /openapi.json)`));
