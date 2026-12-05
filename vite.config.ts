import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
export default defineConfig({
  base: '/ziwei-chart/',
  plugins: [preact()],
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
} as any);
