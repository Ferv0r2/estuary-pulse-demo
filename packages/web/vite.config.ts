import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * Static mode: one self-contained index.html. Scripts, styles, fonts, logos and the exported
 * documents are inlined, so the build opens from file:// or a sandboxed frame with no server.
 */
function inlineEverything(outDir: string): Plugin {
  return {
    name: 'inline-everything',
    apply: 'build',
    // After Vite has finished every chunk rewrite, so the inlined code is exactly what it wrote.
    closeBundle() {
      const htmlPath = join(outDir, 'index.html');
      let html = readFileSync(htmlPath, 'utf8');
      html = html.replace(/<script type="module" crossorigin src="\.\/([^"]+)"><\/script>/g, (_m, file: string) => {
        const code = readFileSync(join(outDir, file), 'utf8').replace(/<\/script/gi, '<\\/script');
        rmSync(join(outDir, file));
        return `<script type="module">${code}</script>`;
      });
      html = html.replace(/<link rel="stylesheet" crossorigin href="\.\/([^"]+)">/g, (_m, file: string) => {
        const css = readFileSync(join(outDir, file), 'utf8');
        rmSync(join(outDir, file));
        return `<style>${css}</style>`;
      });
      writeFileSync(htmlPath, html);
      rmSync(join(outDir, 'assets'), { recursive: true, force: true });
    },
  };
}

export default defineConfig(({ mode }) => {
  const isStatic = mode === 'static';
  return {
    base: './',
    resolve: isStatic ? { alias: [{ find: './active-source.ts', replacement: resolve(__dirname, 'src/data/static-source.ts') }] } : {},
    plugins: [react(), ...(isStatic && !process.env.PULSE_NO_INLINE ? [inlineEverything(resolve(__dirname, 'dist-static'))] : [])],
    server: { port: 5181, proxy: { '/v1': 'http://localhost:8787', '/openapi.json': 'http://localhost:8787' } },
    preview: { port: 4392, proxy: { '/v1': 'http://localhost:8787', '/openapi.json': 'http://localhost:8787' } },
    build: {
      outDir: isStatic ? 'dist-static' : 'dist',
      assetsInlineLimit: isStatic ? 50_000_000 : 4096,
      cssCodeSplit: !isStatic,
    },
  };
});
