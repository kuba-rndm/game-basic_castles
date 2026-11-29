import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 5181 },
  // Phaser's loader cannot read inlined data: SVG URLs, so sprites always stay real files.
  build: { assetsInlineLimit: 0 },
  test: { include: ['tests/**/*.test.ts'] },
} as never);
