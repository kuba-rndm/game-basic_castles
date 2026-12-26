// Paints the menu pictures of the tactics maps into public/mapy/. Run after a map or its art changes:
//   npm run dev   (in another terminal)
//   node scripts/build-nahledy.mjs http://localhost:5181/
// Needs Playwright with Chromium, which is not a dependency of the game: npm i --no-save playwright
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.argv[2] ?? 'http://localhost:5181/';
const ids = ['brno', 'torquilstone', 'karlstejn', 'gaillard', 'troja', 'orleans', 'alesia', 'konstantinopol', 'vitkov', 'field', 'mill', 'duke'];
const out = new URL('../public/mapy/', import.meta.url);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const id of ids) {
  await page.goto(`${url}?play=nahled:${id}`);
  await page.waitForSelector('#hud canvas');
  const data = await page.evaluate(() => {
    const c = document.querySelector('#hud canvas');
    const o = document.createElement('canvas');
    o.width = 512;
    o.height = 280;
    const g = o.getContext('2d');
    const k = Math.max(o.width / c.width, o.height / c.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(c, (o.width - c.width * k) / 2, (o.height - c.height * k) / 2, c.width * k, c.height * k);
    return o.toDataURL('image/webp', 0.86).split(',')[1];
  });
  writeFileSync(new URL(`${id}.webp`, out), Buffer.from(data, 'base64'));
}
await browser.close();
