// node test/bots.js [seeds] [bot,...] [P|L]
const fs = require('fs'), path = require('path');
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const src = fs.readFileSync(path.join(__dirname, '../src/sim.js'), 'utf8');
const { createSim, BAL } = new Function(src + ';return {createSim,BAL,makeMap}')();
const SIZE = { P: [260, 562], L: [720, 450] };
// BROWSER
const mid = (S, y) => S.map.rooms[y];
const gateLine = (S, g, side) => { const G = S.gates[g]; return G.hor ? [G.cx - 12, G.cy + side * 12, G.cx + 12, G.cy + side * 12] : [G.cx + side * 8, G.cy - 11, G.cx + side * 8, G.cy + 11]; };
const crowdIn = (S, x, y, ang) => { let c = 0; for (let i = 0; i < S.n; i++) if (S.kind[i] === 0 && S.st[i] === 0 && S.inShadow({ x, y }, ang, S.x[i], S.y[i]) >= 0) c++; return c; };
const bestAim = (S, i) => { const t = S.towers[i]; let b = 0, ba = 0; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, c = crowdIn(S, t.x, t.y, a); if (c > b) { b = c; ba = a; } } return [b, ba]; };
const out = S => S.x;
const BOTS = {
  nothing: () => () => {},
  allopen: () => { let d = 0; return S => { if (!d) { d = 1; S.gates.forEach((g, i) => { if (!g.want) S.toggle(i); }); } }; },
  // open main gate, count to four, shut, wait, forever
  airlock: () => { let next = 1, open = 0; return S => { const g = S.gates[0]; if (S.t > 1 && !S._s) { S._s = 1; [3, 6, 5, 7].forEach(i => S.gates[i].want && S.toggle(i)); } if (g.burst || S.t < next) return; S.toggle(0); if (g.want) next = S.t + 4; else next = S.t + 14; }; },
  airlock2: () => { let n = [1, 1]; return S => { if (S.t > 1 && !S._s) { S._s = 1; [3, 6, 5, 7].forEach(i => S.gates[i].want && S.toggle(i)); } for (const k of [0, 1]) { const g = S.gates[k]; if (g.burst || S.t < n[k] || (k && S.t < 60)) continue; S.toggle(k); n[k] = S.t + (g.want ? 3 : 14); } }; },
  shutall: () => { let d = 0; return S => { if (!d) { d = 1; S.gates.forEach((g, i) => { if (g.want) S.toggle(i); }); } for (let i = 0; i < 3; i++) if (S.towers[i].up && S.t > 20 + i * 30) { const [c, a] = bestAim(S, i); if (c > 12) S.fell(i, a); } }; },
  random: () => { let n = 0; let r = 1; const rn = () => (r = (r * 16807) % 2147483647) / 2147483647; return S => { if (S.t < n) return; n = S.t + 0.8; S.toggle((rn() * 9) | 0); if (rn() < 0.15) { const y = 1 + (rn() * 5 | 0), R = mid(S, y); S.order((rn() * 3) | 0, R.cx - 20, R.cy, R.cx + 20, R.cy); } }; },
  plug: () => { let d = 0; return S => { if (!d) { d = 1; S.gates.forEach((g, i) => { if (g.want) S.toggle(i); }); S.order(0, ...gateLine(S, 0, 1)); S.order(2, ...gateLine(S, 1, 1)); } }; },
  keepplug: () => { let d = 0; return S => { if (!d) { d = 1; [2,3,4,5,6,7,8].forEach(i => S.gates[i].want && S.toggle(i)); S.order(0, ...gateLine(S, 8, -1)); S.order(1, mid(S, 6).cx - 30, mid(S, 6).cy, mid(S, 6).cx + 30, mid(S, 6).cy); } }; },
  knights: () => { let n = 3; return S => { if (S.t > 1 && !S._s) { S._s = 1; [3, 5, 6, 7].forEach(i => S.gates[i].want && S.toggle(i)); } if (S.t < n) return; n = S.t + 5; let b = null, bc = 0; for (let y = 1; y <= 5; y++) if (S.yards[y].n > bc) { bc = S.yards[y].n; b = y; } if (!b) { const g = S.gates[0]; S.order(2, g.cx - 14, g.y - 24, g.cx + 14, g.y - 24); } else { const R = mid(S, b); S.order(2, R.cx - 14, R.cy, R.cx + 14, R.cy); } }; },
  // timer airlock on both gates, spears plugged in the hall door, towers at the thickest crowd
  airtower: () => { const a = BOTS.airlock2(); let d = 0; return S => { if (!d) { d = 1; S.order(0, ...gateLine(S, 8, -1)); } a(S); for (let i = 0; i < 3; i++) if (S.towers[i].up && S.t > 20) { const [c, q] = bestAim(S, i); if (c > 24) S.fell(i, q); } }; },
  sensible: () => sensible(0.55, 0.12), good: () => sensible(0.25, 0.03), sloppy: () => sensible(1.1, 0.25),
};
function sensible(react, err) {
  let n = 0, r = 12345; const rn = () => (r = (r * 16807) % 2147483647) / 2147483647; const mem = { open: {}, wait: {} };
  return S => {
    if (S.t < n) return; n = S.t + react * (0.7 + rn() * 0.6); if (rn() < err) return; // misses things
    const G = S.gates, Y = S.yards, pass = S.passable, freeSeats = y => S.map.seats[y].filter(s => s.by < 0).length;
    const T = (i) => { S.toggle(i); };
    if (!mem.init) { mem.init = 1; for (const i of [3]) if (G[i].want) T(i); return; }
    // half-dropped gate: hit it again
    for (const g of G) if (g.half) return T(g.i);
    // shut behind a caught crowd
    for (const g of G) if (pass(g) && !g.burst && g.want) {
      const inn = Y[g.b], reach = !Y[g.a].sealed;
      if (g.a === 0) { const others = G.filter(h => h !== g && (h.a === g.b || h.b === g.b) && pass(h) && !h.burst); if (inn.n > 3 && others.length) return T(others[0].i); if (inn.n >= Math.min(46, freeSeats(g.b) + 6) || (S.t - (mem.open[g.i] || 0) > 5 && inn.n > 10)) return T(g.i); }
      else if (reach && Y[g.a].n > 3) { if (inn.n >= Math.min(34, freeSeats(g.b) + 4)) return T(g.i); if (inn.n < 2 && !(mem.lure === g.i)) return T(g.i); }
    }
    // keep inner gates shut when the yard before them is hot
    // a pressed gate: open on purpose when the yard behind can take them
    for (const g of G) if (!pass(g) && !g.burst && g.plug < 1 && g.press > 9) {
      const y = g.dir * ((g.hor ? 1 : S.map.rooms[g.b].cx > g.cx ? 1 : -1)) > 0 ? g.b : g.a; if (y === 0 || y === 6 || !Y[y].sealed) continue;
      const beam = S.beams.some(b => b.st === 0 && b.g && Math.hypot(b.x - g.cx, b.y - g.cy) < 45);
      const closed = G.filter(h => h !== g && (h.a === y || h.b === y) && pass(h));
      if (S.t < (mem.march || 0) && g.hp > 30) continue; if (g.a !== 0 && g.hp > 45) continue;
      if (beam && g.hp > 30) continue;
      if (Y[y].n < 4 && freeSeats(y) > 12) { if (closed.length) { const c = closed.find(h => !h.burst); if (c) return T(c.i); } mem.open[g.i] = S.t; mem.lure = g.i; return T(g.i); }
    }
    // march prisoners to the cellar when quiet
    for (const y of [3, 4, 1, 2]) if (Y[y].n === 0 && Y[y].pris > 14 && Y[y].sealed) { const p = { 1: [2, 6], 2: [3, 7], 3: [6], 4: [7] }[y]; let ok = 1; for (const i of p) { const q = G[i].b; if (!Y[q].sealed || Y[q].n) ok = 0; } if (ok) for (const i of p) if (!pass(G[i]) && !G[i].want) { mem.march = S.t + 9; return T(i); } }
    // archers cover the fullest sealed yard; spears hold a burst gate
    let hot = 0, hn = 6; for (let y = 1; y <= 5; y++) if (Y[y].n > hn) { hn = Y[y].n; hot = y; }
    const b = G.filter(g => g.burst && g.plug < 1 && (Y[g.b].n || Y[g.a].n || g.a === 0)).pop();
    if (b && mem.sp !== b.i && b.i !== 8) { mem.sp = b.i; return S.order(0, ...gateLine(S, b.i, b.hor ? 1.2 : 0)); }
    if (hot && S.t > (mem.ar || 0)) { const back = { 1: 3, 2: 4, 3: 5, 4: 5, 5: 6 }[hot]; if (mem.ay !== back) { mem.ay = back; mem.ar = S.t + 8; const R = mid(S, back); return S.order(1, R.cx - 24, R.y + 12, R.cx + 24, R.y + 12); } }
    if (hot && !Y[hot].sealed && hn > 14 && S.groups[2].tired <= 0 && S.t > (mem.kn || 0)) { mem.kn = S.t + 12; const R = mid(S, hot); return S.order(2, R.cx - 12, R.cy, R.cx + 12, R.cy); }
    for (let i = 0; i < 3; i++) if (S.towers[i].up && S.t > 40) { const [c, a] = bestAim(S, i); if (c > (S.t > 180 ? 20 : 27)) return S.fell(i, a); }
  };
}
// BROWSER
module.exports = { createSim, BOTS, SIZE, BAL, src };
function run(name, seed, o, max = 420) { const S = createSim(seed, o, ...SIZE[o]); const b = BOTS[name](); for (let k = 0; k < 20; k++) { S.step(); S.ev.length = 0; } S.play(); while (S.phase === 'play' && S.t < max) { b(S); S.step(); S.ev.length = 0; } return S.info(); }
if (require.main === module || !isMainThread) {
  if (!isMainThread) { for (const [n, s, o] of workerData) parentPort.postMessage([n, o, run(n, s, o)]); }
  else {
    const seeds = +process.argv[2] || 40, names = process.argv[3] && process.argv[3] !== 'all' ? process.argv[3].split(',') : Object.keys(BOTS), os = process.argv[4] ? [process.argv[4]] : ['P', 'L'], jobs = [];
    for (const o of os) for (const n of names) for (let s = 1; s <= seeds; s++) jobs.push([n, s, o]);
    const res = {}; let done = 0; const W = 4;
    for (let w = 0; w < W; w++) new Worker(__filename, { workerData: jobs.filter((_, i) => i % W === w) }).on('message', ([n, o, r]) => { (res[o + ' ' + n] ||= []).push(r); }).on('error', e => { console.error(e); process.exit(1); }).on('exit', () => {
      if (++done < W) return; const md = a => a.sort((x, y) => x - y)[a.length >> 1]; for (const o of os) for (const n of names) { const a = res[o + ' ' + n]; const w = a.filter(r => r.phase === 'win'), to = a.filter(r => r.phase === 'play').length;
        const av = f => (a.reduce((q, r) => q + f(r), 0) / a.length).toFixed(1);
        console.log((o + ' ' + n).padEnd(12), 'win', String(Math.round(w.length / a.length * 100)).padStart(3) + '%', to ? 'timeout ' + to : '', 'tWin', w.length ? md(w.map(r => r.t)) : '-', 'tLose', w.length < a.length ? md(a.filter(r => r.phase !== 'win').map(r => r.t)) : '-', 'nerve', av(r => r.nerve), 'cellar', av(r => r.cellar), 'pris', av(r => r.pris), 'fled', av(r => r.fled), 'traps', av(r => r.stats.traps), 'best', av(r => r.stats.best), 'burst', av(r => r.stats.burst.length), 'fell', av(r => r.stats.bestFall || 0)); }
    });
  }
}
