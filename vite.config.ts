import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
export default defineConfig({
  base: '/ziwei-chart/',
  plugins: [preact()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/iztro')) return 'iztro';
          if (id.includes('node_modules/lunar-javascript')) return 'lunar';
          if (id.includes('node_modules/preact')) return 'preact';
          if (id.includes('node_modules/opencc-js')) return 'opencc';
          if (id.includes('classics.json')) return 'classics';
        },
      },
    },
  },
  test: { environment: 'node', testTimeout: 30000, include: ['tests/**/*.test.ts'], exclude: ['tests/_*.test.ts'] },
} as any);
