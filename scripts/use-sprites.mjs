// Points assets/manifest.json at the sprites of one design direction.
// Usage: node scripts/use-sprites.mjs <direction>   (e.g. kronika; "none" = back to placeholders)
// Checks each SVG's width/height against the manifest and reports mismatches; ids without a file keep a placeholder.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const dir = process.argv[2];
if (!dir) {
  console.error('usage: node scripts/use-sprites.mjs <direction|none>');
  process.exit(1);
}
const path = 'assets/manifest.json';
const manifest = JSON.parse(readFileSync(path, 'utf8'));
let used = 0;
const problems = [];
for (const [id, e] of Object.entries(manifest.sprites)) {
  if (dir === 'none') {
    e.file = null;
    continue;
  }
  const file = `design/${dir}/sprites/${id}.svg`;
  if (!existsSync(file)) {
    e.file = null;
    problems.push(`${id}: missing, placeholder stays`);
    continue;
  }
  const svg = readFileSync(file, 'utf8');
  const w = Number(/<svg[^>]*\swidth="(\d+(?:\.\d+)?)/.exec(svg)?.[1]);
  const h = Number(/<svg[^>]*\sheight="(\d+(?:\.\d+)?)/.exec(svg)?.[1]);
  const ew = e.w * (e.sheet?.cols ?? 1);
  const eh = e.h * (e.sheet?.rows ?? 1);
  if (w !== ew || h !== eh) problems.push(`${id}: svg is ${w}x${h}, manifest expects ${ew}x${eh}`);
  e.file = file;
  used++;
}
writeFileSync(path, JSON.stringify(manifest, null, 2) + '\n');
console.log(`${dir}: ${used} sprites wired`);
for (const p of problems) console.log('  ' + p);
