import { defineConfig } from 'tsup';
export default defineConfig({
  entry: { seed: 'src/cli/seed.ts' },
  format: 'esm',
  platform: 'node',
  target: 'node22',
  outDir: 'dist',
  clean: true,
  external: ['@electric-sql/pglite'],
  onSuccess: 'cp src/db/schema.sql dist/schema.sql',
});
