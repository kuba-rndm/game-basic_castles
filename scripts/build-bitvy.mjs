// Builds the three trial battles (prototypes/bitvy/<name>/src) into single static pages in public/bitvy/<name>/,
// and adds the label and the way back to the game menu. Run after changing any of them.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const list = { vpust: 'A', kapli: 'B', korouhev: 'C' };
for (const [name, letter] of Object.entries(list)) {
  const dir = `prototypes/bitvy/${name}`;
  execFileSync('sh', [`${dir}/build.sh`]);
  const html = readFileSync(`${dir}/index.html`, 'utf8');
  rmSync(`${dir}/index.html`);
  const back = `<style>#back{position:fixed;left:8px;top:max(8px,env(safe-area-inset-top));height:44px;min-width:44px;display:flex;align-items:center;justify-content:center;gap:8px;padding:0 10px;background:rgba(42,31,54,.78);color:#fff3d8;border-radius:5px;font:600 15px/1 system-ui,-apple-system,"Segoe UI",sans-serif;text-decoration:none;z-index:9}#back:hover{background:#2a1f36}#back:focus-visible{outline:3px solid #ffd36b}#back i{font-style:normal;color:#ffd36b}@media(max-width:600px){#back span{display:none}#back::before{content:'‹';font-size:24px;margin-top:-4px}${name === 'kapli' ? '#title{margin-top:50px}' : ''}}</style><a id="back" href="../../" aria-label="Zpět do menu hry"><i>${letter}</i><span>Menu</span></a>`;
  mkdirSync(`public/bitvy/${name}`, { recursive: true });
  writeFileSync(`public/bitvy/${name}/index.html`, html.replace(/<\/body>|$/, () => `${back}</body>`));
  console.log(name, letter, 'ok');
}
