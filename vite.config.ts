import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  build: {
    lib: {
      entry: {
        index: resolve(__dirname, 'src/index.ts'),
        'shippeek-tracker': resolve(__dirname, 'src/shippeek-tracker.ts'),
        'shippeek-rates': resolve(__dirname, 'src/shippeek-rates.ts'),
        'shippeek-rate-card': resolve(__dirname, 'src/shippeek-rate-card.ts'),
      },
      formats: ['es'],
    },
    rollupOptions: {
      external: ['lit', 'lit/decorators.js', 'lit/directives/class-map.js'],
    },
    outDir: 'dist',
    sourcemap: true,
  },
});
