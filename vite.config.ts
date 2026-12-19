import { mkdirSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/**
 * Dev-only endpoint POST /__snap/<name> with a data:image/png URL in the body: saves .snapshots/<name>.png.
 * Lets tooling grab exact renderer snapshots (window.game.phaser.renderer.snapshot) for visual checks.
 */
function snapshots(): Plugin {
  return {
    name: 'dev-snapshots',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__snap', (req, res) => {
        let body = '';
        req.on("data", (c: Buffer) => (body += c.toString()));
        req.on('end', () => {
          const name = (req.url ?? '/snap').replace(/[^a-z0-9_-]/gi, '') || 'snap';
          mkdirSync('.snapshots', { recursive: true });
          writeFileSync(`.snapshots/${name}.png`, Buffer.from(body.split(',')[1] ?? '', 'base64'));
          res.end('ok');
        });
      });
    },
  };
}

export default defineConfig({
  // Relative asset paths so the build works under any sub-path (GitHub Pages serves /game-basic_castles/).
  base: './',
  server: { port: 5181 },
  plugins: [snapshots()],
  // Phaser's loader cannot read inlined data: SVG URLs, so sprites always stay real files.
  build: { assetsInlineLimit: 0 },
  // Whole battles are simulated in one test; slow CI machines need more than the default 5 s.
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30000 },
} as never);
