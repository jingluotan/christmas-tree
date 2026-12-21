import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { defineConfig, transformWithEsbuild } from 'vite';

async function bundleRuntime(entry) {
  const bundle = await build({
    entryPoints: [entry],
    bundle: true,
    loader: { '.svg': 'text' },
    format: 'iife',
    write: false,
    minify: true,
    legalComments: 'none',
    target: 'es2022',
    plugins: [{
      name: 'inline-gift-worker',
      setup(builder) {
        builder.onResolve({ filter: /\?worker&inline$/ }, ({ path, resolveDir }) => ({
          path: resolve(resolveDir, path.split('?')[0]), namespace: 'inline-gift-worker',
        }));
        builder.onLoad({ filter: /.*/, namespace: 'inline-gift-worker' }, async ({ path }) => {
          const script = await bundleRuntime(path);
          return { contents: `export default function InlineWorker() {
            const url = URL.createObjectURL(new Blob([${JSON.stringify(script)}], { type: 'text/javascript' }));
            try { return new Worker(url); }
            finally { URL.revokeObjectURL(url); }
          }` };
        });
      },
    }],
  });
  return bundle.outputFiles[0].text;
}

const giftRuntime = () => bundleRuntime('src/gift-entry.js');

const runtimes = {
  'gift-runtime.js': giftRuntime,
  'vision/offline-worker.js': () => bundleRuntime('src/offline-hand-worker.js'),
};

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/everlight/' : '/',
  envDir: false,
  plugins: [{
    name: 'offline-gift-runtime',
    configureServer(server) {
      for (const [path, bundle] of Object.entries(runtimes)) {
        server.middlewares.use(`/${path}`, async (_request, response, next) => {
          try {
            response.setHeader('Content-Type', 'application/javascript; charset=utf-8');
            response.end(await bundle());
          } catch (error) {
            next(error);
          }
        });
      }
    },
    async generateBundle() {
      await Promise.all(Object.entries(runtimes).map(async ([fileName, bundle]) => {
        this.emitFile({ type: 'asset', fileName, source: await bundle() });
      }));
    },
  }, {
    name: 'minify-hand-worker',
    apply: 'build',
    async generateBundle() {
      const fileName = 'vision/hand-worker.mjs';
      const worker = await readFile(new URL(`./public/${fileName}`, import.meta.url), 'utf8');
      const { code } = await transformWithEsbuild(worker, fileName, {
        minify: true,
        sourcemap: false,
        target: 'es2022',
      });
      this.emitFile({ type: 'asset', fileName, source: code });
    },
  }],
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/three/build/three.core.js')) return 'three-core';
          if (id.includes('/three/build/three.module.js')) return 'three-renderer';
        },
      },
    },
  },
}));
