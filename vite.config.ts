import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths so the build works under any sub-path (GitHub Pages serves /game-basic_castles/).
  base: './',
  server: { port: 5181 },
  // Phaser's loader cannot read inlined data: SVG URLs, so sprites always stay real files.
  build: { assetsInlineLimit: 0 },
  test: { include: ['tests/**/*.test.ts'] },
} as never);
