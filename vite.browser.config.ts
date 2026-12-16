import { defineConfig } from 'vite';
import { resolve } from 'path';
import { readFileSync } from 'fs';

const pkg = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf-8'));

export default defineConfig({
  define: {
    __PLUGIN_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    emptyOutDir: false,
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      formats: ['iife'],
      name: 'EditorJsGovukFrontend',
      fileName: () => 'editor-js-govuk-frontend.js',
    },
    rollupOptions: {
      output: {
        assetFileNames: 'editor-overrides.css',
      },
    },
    cssCodeSplit: false,
  },
});
