import { defineConfig } from 'tsup';
export default defineConfig({
  entry: { server: 'src/server.ts', 'export-static': 'src/cli/export-static.ts' },
  format: 'esm',
  platform: 'node',
  target: 'node22',
  outDir: 'dist',
  clean: true,
  noExternal: [/^@pulse\//],
  external: ['@electric-sql/pglite', 'express'],
  onSuccess: 'cp ../worker/src/db/schema.sql dist/schema.sql',
});
