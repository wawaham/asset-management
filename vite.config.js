import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cpSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const pdfAssets = dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'));

export default defineConfig({
  base: './',
  plugins: [react(), {
    name: 'pdf-preview-assets',
    apply: 'build',
    writeBundle({ dir }) {
      for (const part of ['cmaps', 'iccs', 'standard_fonts', 'wasm']) {
        cpSync(join(pdfAssets, part), join(dir, 'pdf-preview', part), { recursive: true });
      }
    },
  }],
  build: {
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks: {
          tiptap: ['@tiptap/react', '@tiptap/starter-kit', '@tiptap/extension-image'],
        },
      },
    },
  },
});
