// ===== SIM: no DOM, no canvas. Fixed 30 Hz step, seeded RNG. =====
const CS = 4, DT = 1 / 30, INF = 1e9, MAXA = 640;
// kinds
const ATT = 0, SPEAR = 1, ARCH = 2, KNIGHT = 3, VILL = 4, ANIM = 5;
// attacker states
const S_GO = 0, S_TUMBLE = 1, S_FLEE = 3, S_TOSEAT = 4, S_SIT = 5, S_WALKCELL = 6, S_GONE = 7, S_DINE = 8;
// own states (soldiers): 0 in line / moving, 1 tumble, 2 running to rest, 9 resting
const YARD_NAMES = ['venku', 'předhradí', 'dvůr u sýpky', 'dvůr u kovárny', 'dvůr u kaple', 'horní dvůr', 'síň'];

const LAYOUT = {
  P: {
    cw: 244, ch: 328,
    rooms: [[8, 16, 132, 76], [148, 16, 88, 76], [8, 108, 108, 68], [124, 108, 112, 68], [36, 192, 172, 56], [64, 264, 116, 48]],
    gates: [ // x,y,horizontal?,outer yard,inner yard
      [44, 0, 1, 0, 1], [200, 0, 1, 0, 2], [72, 92, 1, 1, 3], [156, 92, 1, 2, 4], [140, 52, 0, 1, 2], [116, 132, 0, 3, 4],
      [52, 176, 1, 3, 5], [164, 176, 1, 4, 5], [108, 248, 1, 5, 6]],
    build: [['bakery', 100, 20, 32, 20], ['granary', 156, 20, 32, 20], ['smithy', 12, 112, 32, 24], ['chapel', 204, 112, 28, 32],
      ['bell', 88, 224, 12, 8], ['cellar', 184, 196, 20, 12], ['well', 144, 208, 12, 8], ['table', 92, 292, 60, 8], ['hay', 12, 72, 16, 12]],
    towers: [[144, 14], [8, 104], [236, 188]],
    groups: [[88, 124, 40], [92, 150, 44], [122, 226, 40]],
  },
  L: {
    cw: 376, ch: 296,
    rooms: [[8, 16, 196, 64], [212, 16, 156, 64], [24, 96, 148, 60], [180, 96, 172, 60], [80, 172, 216, 48], [112, 236, 152, 44]],
    gates: [
      [72, 0, 1, 0, 1], [292, 0, 1, 0, 2], [116, 80, 1, 1, 3], [236, 80, 1, 2, 4], [204, 44, 0, 1, 2], [172, 116, 0, 3, 4],
      [100, 156, 1, 3, 5], [252, 156, 1, 4, 5], [176, 220, 1, 5, 6]],
    build: [['bakery', 16, 20, 36, 20], ['granary', 236, 20, 36, 20], ['smithy', 28, 100, 36, 24], ['chapel', 304, 100, 32, 32],
      ['bell', 144, 204, 12, 8], ['cellar', 268, 176, 20, 12], ['well', 216, 192, 12, 8], ['table', 152, 260, 72, 8], ['hay', 168, 20, 16, 12]],
    towers: [[208, 14], [18, 92], [358, 168]],
    groups: [[130, 112, 44], [136, 138, 50], [188, 200, 44]],
  },
};

function rngOf(seed) { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

function makeMap(orient, W, H, mirror) {
  const L = LAYOUT[orient];
  const ox = Math.floor((W - L.cw) / 2 / CS) * CS, oy = Math.floor((H - L.ch - (orient === 'P' ? 6 : 12)) / CS) * CS;
  const cols = Math.ceil(W / CS) + 1, rows = Math.ceil(H / CS) + 1, n = cols * rows;
  const mx = (x, w) => ox + (mirror ? L.cw - x - w : x);
  const m = { orient, W, H, ox, oy, cw: L.cw, ch: L.ch, cols, rows, n, mirror,
    solid: new Uint8Array(n), yard: new Uint8Array(n), gate: new Uint8Array(n), near: new Uint8Array(n), rooms: [null], gates: [], build: {}, towers: [], groups: [] };
  const fill = (x, y, w, h, f) => { for (let r = Math.max(0, Math.round(y / CS)); r < Math.min(rows, Math.round((y + h) / CS)); r++) for (let c = Math.max(0, Math.round(x / CS)); c < Math.min(cols, Math.round((x + w) / CS)); c++) f(r * cols + c); };
  for (const [x, y, w, h] of L.rooms) fill(mx(x - 8, w + 16), oy + y - 16, w + 16, h + 32, c => { m.solid[c] = 1; });
  L.rooms.forEach(([x, y, w, h], i) => { const X = mx(x, w); m.rooms.push({ x: X, y: oy + y, w, h, cx: X + w / 2, cy: oy + y + h / 2 }); fill(X, oy + y, w, h, c => { m.solid[c] = 0; m.yard[c] = i + 1; }); });
  L.gates.forEach(([x, y, hor, a, b], i) => {
    const w = hor ? 28 : 8, h = hor ? 16 : 28, X = mx(x, w);
    m.gates.push({ x: X, y: oy + y, w, h, cx: X + w / 2, cy: oy + y + h / 2, hor: !!hor, a, b });
    fill(X, oy + y, w, h, c => { m.solid[c] = 0; m.gate[c] = i + 1; m.yard[c] = 255; });
  });
  for (const [k, x, y, w, h] of L.build) { const X = mx(x, w); m.build[k] = { k, x: X, y: oy + y, w, h, cx: X + w / 2, cy: oy + y + h / 2 }; if (k !== 'cellar') fill(X, oy + y, w, h, c => { m.solid[c] = 2; }); }
  for (const [x, y] of L.towers) { const X = mx(x, 0); m.towers.push({ x: X, y: oy + y }); fill(X - 10, oy + y - 12, 20, 14, c => { if (!m.gate[c]) m.solid[c] = 3; }); }
  for (const [x, y, w] of L.groups) { const X = mx(x, 0); m.groups.push([X - w / 2, oy + y, X + w / 2, oy + y]); }
  // castle flanks below the front are rock: nobody walks around
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = r * cols + c; if (!m.solid[i] && !m.yard[i] && r * CS > oy + 20 && (orient === 'P' || r * CS > oy + 64 || (c * CS > ox - 30 && c * CS < ox + L.cw + 30))) m.solid[i] = 4; }
  for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) { const i = r * cols + c; if (!m.solid[i] && (m.solid[i - 1] || m.solid[i + 1] || m.solid[i - cols] || m.solid[i + cols])) m.near[i] = 1; }
  // seats for prisoners: lattice in each yard, far from gates and passages, along walls first
  m.seats = [[]];
  for (let y = 1; y <= 6; y++) {
    const R = m.rooms[y], list = [];
    for (let sy = R.y + 8, k = 0; sy < R.y + R.h - 1; sy += 7, k++) for (let sx = R.x + 5 + (k & 1) * 3; sx < R.x + R.w - 3; sx += 7) {
      const c = ((sy / CS) | 0) * cols + ((sx / CS) | 0);
      if (m.solid[c] || m.solid[c - cols] === 2 && 0) continue;
      let bad = 0; for (const g of m.gates) if (g.a === y || g.b === y) { const dx = Math.max(0, Math.abs(sx - g.cx) - g.w / 2), dy = Math.max(0, Math.abs(sy - g.cy) - g.h / 2); if (Math.hypot(dx, dy) < 15) bad = 1; }
      if (bad) continue;
      const wall = Math.min(sx - R.x, R.x + R.w - sx, (sy - R.y) * 1.1, (R.y + R.h - sy) * 1.1);
      list.push({ x: sx, y: sy, wall });
    }
    list.sort((a, b) => a.wall - b.wall);
    m.seats.push(list.slice(0, [0, 62, 50, 44, 48, 42, 10][y]).map(s => ({ x: s.x, y: s.y, wall: s.wall, by: -1 })));
  }
  return m;
}

const BAL = {
  need: 350, hallLimit: 24, gateHp: [125, 115, 85, 85, 80, 80, 80, 80, 95],
  pressK: 0.058, towerLen: 78, towerW: 22, repair: 2.6,
};

function createSim(seed, orient, W, H) {
  const rnd = rngOf(seed * 7919 + 13);
  const S = { seed, t: 0, phase: 'title', ev: [], orient, mirror: rnd() < 0.5, stats: { traps: 0, best: 0, felled: 0, burst: [], caught: 0, cellar: 0, fled: 0, rams: 0, goose: 0 } };
  const X = S.x = new Float32Array(MAXA), Y = S.y = new Float32Array(MAXA), PX = S.px = new Float32Array(MAXA), PY = S.py = new Float32Array(MAXA);
  const VX = S.vx = new Float32Array(MAXA), VY = S.vy = new Float32Array(MAXA), DX = new Float32Array(MAXA), DY = new Float32Array(MAXA);
  const K = S.kind = new Uint8Array(MAXA), ST = S.st = new Uint8Array(MAXA), TM = S.tm = new Float32Array(MAXA), MOR = S.mor = new Float32Array(MAXA);
  const CO = S.co = new Uint8Array(MAXA), LOOK = S.look = new Uint8Array(MAXA), HP = S.hp = new Float32Array(MAXA), SX = S.sx = new Float32Array(MAXA), SY = S.sy = new Float32Array(MAXA);
  const Z = S.z = new Float32Array(MAXA), VZ = new Float32Array(MAXA), ROLE = S.role = new Uint8Array(MAXA), SEAT = new Int16Array(MAXA), SPD = new Float32Array(MAXA), WOB = new Float32Array(MAXA);
  const NB = S.nb = new Uint8Array(MAXA), YD = S.yd = new Uint8Array(MAXA), MOVED = S.moved = new Float32Array(MAXA), KN = S.kn = new Float32Array(MAXA), SLOT = new Int16Array(MAXA), WAIT = S.wait = new Uint8Array(MAXA);
  S.n = 0;
  let M, F0, F1, FO, FC, FV, FH, rub, dens, hd, nx = new Int32Array(MAXA);
  const say = (x, y, text, o) => S.ev.push({ k: 'say', x, y, text, ...o });
  const msg = (text, bad) => S.ev.push({ k: 'msg', text, bad });

  function alloc() {
    M = S.map; F0 = new Int32Array(M.n); F1 = new Int32Array(M.n); FO = new Int32Array(M.n); FC = new Int32Array(M.n); FV = new Int32Array(M.n); FH = new Int32Array(M.n);
    rub = S.rub = new Float32Array(M.n); dens = new Uint8Array(M.n); hd = new Int32Array(M.n);
  }
  S.map = makeMap(orient, W, H, S.mirror); alloc();
  S.gates = M.gates.map((g, i) => ({ ...g, i, pos: 1, want: true, v: 0, hp: BAL.gateHp[i], max: BAL.gateHp[i], burst: false, beam: 0, wedge: 0, half: false, press: 0, dir: 1, kick: 0, plug: 0, since: 0, opened: 0, raise: 0 }));
  for (const i of [0, 1, 2, 4]) { S.gates[i].pos = 0; S.gates[i].want = false; }
  if (orient === 'L') for (const g of S.gates) { g.hp *= 1.18; g.max *= 1.18; } // the wide castle has shorter walks, so gates hold longer
  S.towers = M.towers.map((p, i) => ({ ...p, i, up: true, cd: rnd(), fall: null }));
  S.groups = [
    { kind: SPEAR, n: 26, line: M.groups[0].slice(), F: null, ranks: 1, name: 'Kopiníci', tired: 0 },
    { kind: ARCH, n: 18, line: M.groups[1].slice(), F: null, ranks: 1, name: 'Lučištníci', tired: 0 },
    { kind: KNIGHT, n: 10, line: M.groups[2].slice(), F: null, ranks: 1, name: 'Těžkooděnci', tired: 0 }];
  S.yards = Array.from({ length: 7 }, () => ({ n: 0, sealed: 0, sealT: 0, pris: 0, full: 0, plunder: 0, lost: false, peak: 0, calm: 0 }));
  S.rams = []; S.beams = []; S.arrows = []; S.spawns = []; S.bell = 0; S.active = 0; S.lost = 0; S.bonus = 0; S.nerve = 1; S.fear = false; S.dirty = true; S.fieldT = 0; S.burnt = {};
  S.nextId = 0;

  const cellAt = (x, y) => clamp((y / CS) | 0, 0, M.rows - 1) * M.cols + clamp((x / CS) | 0, 0, M.cols - 1);
  S.cellAt = cellAt;
  const passable = g => g.burst || g.pos > 0.4;
  S.passable = passable;

  // --- Dijkstra with buckets. mode: 0/1 attackers of a company, 2 flee out, 3 prisoners to cellar, 4 villagers to hall, 5 own to target
  let COST = null;
  const BK = Array.from({ length: 512 }, () => []);
  function field(F, starts, mode, rubble) {
    const { cols, rows, n, solid, gate, near } = M, R = rubble || rub; F.fill(INF);
    if (!COST || COST.length !== n) COST = new Int16Array(n); const cost = COST;
    for (let i = 0; i < n; i++) {
      if (solid[i]) { cost[i] = -1; continue; }
      let c = near[i] ? 2 : 0; const gi = gate[i];
      if (mode < 5) c += R[i] | 0; else c += (R[i] / 3) | 0;
      if (gi) {
        const g = S.gates[gi - 1], open = passable(g);
        if (!open) { if (mode >= 2 && mode <= 4) { cost[i] = -1; continue; } c += mode === 5 ? 3 : g.hor ? 24 : 48; }
        if (mode < 2 && gi <= 2 && gi - 1 !== mode && !(open && S.t > 100)) c += 60;
      }
      if (mode < 2) { c += dens[i]; if (S.fear) for (const t of S.towers) if (t.up) { const dx = (i % cols) * CS - t.x, dy = ((i / cols) | 0) * CS - t.y; if (dx * dx + dy * dy < 1600) c += 1; } }
      cost[i] = c;
    }
    let left = 0; for (const s of starts) if (cost[s] >= 0) { F[s] = 0; BK[0].push(s); left++; }
    for (let d = 0; left > 0 && d < 60000; d++) {
      const b = BK[d & 511];
      for (let q = 0; q < b.length; q++) {
        const i = b[q]; left--; if (F[i] !== d) continue; const c = i % cols, r = (i / cols) | 0;
        for (let k = 0; k < 8; k++) {
          const dc = NBX[k], dr = NBY[k], cc = c + dc, rr = r + dr; if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
          const j = rr * cols + cc; if (cost[j] < 0) continue;
          if (k > 3 && (cost[r * cols + cc] < 0 || cost[rr * cols + c] < 0)) continue;
          const nd = d + (k > 3 ? 3 : 2) + cost[j]; if (nd < F[j]) { F[j] = nd; BK[nd & 511].push(j); left++; }
        }
      }
      b.length = 0;
    }
    for (let i = 0; i < 512; i++) BK[i].length = 0;
  }
  const hallStarts = () => { const R = M.rooms[6], a = []; for (let x = R.x + 12; x < R.x + R.w - 10; x += 4) a.push(cellAt(x, R.y + 18)); return a; };
  const cellarStarts = () => { const b = M.build.cellar; return [cellAt(b.cx, b.cy), cellAt(b.cx - 4, b.cy)]; };
  function refields() { for (let k = 0; k < 6; k++) oneField(k); }
  S.fk = 0;
  function oneField(k) {
    if (k === 0) { dens.fill(0); for (let i = 0; i < S.n; i++) if (K[i] === ATT && ST[i] === S_SIT) dens[cellAt(X[i], Y[i])] = 5; }
    if (k < 2) field(k ? F1 : F0, hallStarts(), k);
    else if (k === 2) { const out = []; for (let c = 1; c < M.cols - 1; c++) out.push(c); for (let r = 0; r * CS < M.oy - 10; r++) out.push(r * M.cols, r * M.cols + M.cols - 2); field(FO, out, 2); }
    else if (k === 3) field(FC, cellarStarts(), 3); else if (k === 4) field(FV, hallStarts(), 4); else field(FH, hallStarts(), 5);
  }
  function step1(F, c) { // lowest neighbour
    const cols = M.cols, x = c % cols, y = (c / cols) | 0; let best = F[c], bi = c;
    for (let k = 0; k < 8; k++) { const cc = x + NBX[k], rr = y + NBY[k]; if (cc < 0 || rr < 0 || cc >= cols || rr >= M.rows) continue; const j = rr * cols + cc; if (F[j] >= best) continue; if (k > 3 && (M.solid[y * cols + cc] || M.solid[rr * cols + x])) continue; best = F[j]; bi = j; }
    return bi;
  }
  let fx = 0, fy = 0;
  function flow(F, i) {
    const c0 = cellAt(X[i], Y[i]); let c = c0;
    if (F[c] >= INF) { fx = 0; fy = 0; const s = step1(F, c); if (s === c) return false; c = s; }
    c = step1(F, c); c = step1(F, c); c = step1(F, c);
    const tx = (c % M.cols) * CS + 2, ty = ((c / M.cols) | 0) * CS + 2; fx = tx - X[i]; fy = ty - Y[i]; const l = Math.hypot(fx, fy) || 1; fx /= l; fy /= l; if (c === c0) { fx *= 0.2; fy *= 0.2; } return true;
  }

  function add(kind, x, y, o = {}) {
    let i = S.n; if (i >= MAXA) { i = -1; for (let j = 0; j < S.n; j++) if (K[j] === ATT && ST[j] === S_GONE) { i = j; break; } if (i < 0) return -1; } else S.n++;
    X[i] = PX[i] = x; Y[i] = PY[i] = y; VX[i] = VY[i] = 0; K[i] = kind; ST[i] = o.st || 0; TM[i] = 0; MOR[i] = 0.55 + rnd() * 0.5; CO[i] = o.co || 0; LOOK[i] = (rnd() * 255) | 0; HP[i] = 1; Z[i] = 0; ROLE[i] = 0; SEAT[i] = -1;
    SPD[i] = 0.85 + rnd() * 0.3; WOB[i] = rnd() * 6.28; MOVED[i] = 1; KN[i] = 4; SLOT[i] = 0; NB[i] = 0; WAIT[i] = 0; return i;
  }

  // ---------- setup ----------
  const free = (x, y) => { const c = cellAt(x, y); return !M.solid[c] && (!M.gate[c]); };
  function lineSlots(line, n, kind) {
    let [x1, y1, x2, y2] = line; const len = Math.hypot(x2 - x1, y2 - y1) || 1, sp = kind === KNIGHT ? 8 : kind === ARCH ? 7.5 : 6.2;
    const per = clamp(Math.floor(len / sp) + 1, 2, n), ranks = Math.ceil(n / per), ux = (x2 - x1) / len, uy = (y2 - y1) / len; let nxn = -uy, nyn = ux;
    // back ranks stand towards the hall
    const mxp = (x1 + x2) / 2, myp = (y1 + y2) / 2, fa = FH[cellAt(mxp + nxn * 12, myp + nyn * 12)], fb = FH[cellAt(mxp - nxn * 12, myp - nyn * 12)];
    if (fa > fb || (fa === fb && nyn < 0)) { nxn = -nxn; nyn = -nyn; }
    const y0 = M.yard[cellAt(mxp, myp)], out = [];
    for (let k = 0; k < n; k++) {
      const r = (k / per) | 0, q = k % per, inRow = Math.min(per, n - r * per), off = (q - (inRow - 1) / 2) * sp; let x = mxp + ux * off + nxn * r * 5.6, y = myp + uy * off + nyn * r * 5.6;
      if (M.solid[cellAt(x, y)] || M.solid[cellAt(x, y - 2)]) { // slide back towards the middle of the line, then spiral
        let ok = 0; for (let f = 0.85; f > -0.01 && !ok; f -= 0.15) { const xx = mxp + ux * off * f + nxn * r * 5.6 * f, yy = myp + uy * off * f + nyn * r * 5.6 * f; if (!M.solid[cellAt(xx, yy)]) { x = xx + (rnd() - 0.5) * 3; y = yy + (rnd() - 0.5) * 3; ok = 1; } }
        if (!ok) { for (let a = 0; a < 40 && !ok; a++) { const ang = a * 2.4, rr = 3 + a * 1.2, xx = mxp + Math.cos(ang) * rr, yy = myp + Math.sin(ang) * rr; if (!M.solid[cellAt(xx, yy)]) { x = xx; y = yy; ok = 1; } } }
      }
      out.push([x, y]);
    }
    return { slots: out, ranks, per, y0 };
  }
  S.lineSlots = (g, line) => lineSlots(line, S.groups[g].n, S.groups[g].kind);
  function reslot(G, place) {
    const L = lineSlots(G.line, G.ids.filter(i => ST[i] < 2).length || 1, G.kind); G.ranks = L.ranks; G.per = L.per;
    const men = G.ids.filter(i => ST[i] < 2);
    if (G.fresh) { // assign without crossing: sort along the line
      const [x1, y1, x2, y2] = G.line, ux = x2 - x1, uy = y2 - y1; men.sort((a, b) => (X[a] * ux + Y[a] * uy) - (X[b] * ux + Y[b] * uy));
      const idx = L.slots.map((s, k) => k).sort((a, b) => (L.slots[a][0] * ux + L.slots[a][1] * uy) - (L.slots[b][0] * ux + L.slots[b][1] * uy));
      men.forEach((i, k) => { SLOT[i] = idx[k]; }); G.fresh = false;
    } else men.sort((a, b) => SLOT[a] - SLOT[b]).forEach((i, k) => { SLOT[i] = k; });
    men.forEach(i => { const s = L.slots[SLOT[i]] || L.slots[0]; SX[i] = s[0]; SY[i] = s[1]; if (place) { X[i] = PX[i] = s[0]; Y[i] = PY[i] = s[1]; } });
    const lx = (G.line[0] + G.line[2]) / 2, ly = (G.line[1] + G.line[3]) / 2; G.tx = lx; G.ty = ly;
  }
  refields();
  for (const G of S.groups) { G.ids = []; G.F = new Int32Array(M.n); for (let k = 0; k < G.n; k++) G.ids.push(add(G.kind, G.line[0], G.line[1])); G.fresh = true; reslot(G, true); field(G.F, [cellAt(G.tx, G.ty)], 5); }
  const VTXT = ['chleba', 'husa', 'sekera', 'buchty', 'klobouk', 'kuře', 'kabát', 'housle'];
  S.vill = [];
  const homes = [1, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 5];
  homes.forEach((yd, k) => { const s = M.seats[yd][(rnd() * M.seats[yd].length) | 0], i = add(VILL, s.x, s.y); CO[i] = yd; LOOK[i] = k; SX[i] = s.x; SY[i] = s.y; TM[i] = rnd() * 4; S.vill.push(i); });
  [[1, 0], [1, 0], [1, 1], [2, 2], [4, 0], [2, 1]].forEach(([yd, sp]) => { const s = M.seats[yd][(rnd() * M.seats[yd].length) | 0], i = add(ANIM, s.x, s.y); CO[i] = yd; LOOK[i] = sp; SX[i] = s.x; SY[i] = s.y; });

  const g0 = S.gates[0], g1 = S.gates[1];
  function spawnAt(co) { const g = co ? g1 : g0; const L = M.orient === 'L';
    if (L && rnd() < 0.55) { const left = g.cx < M.W / 2; return [left ? -6 - rnd() * 14 : M.W + 6 + rnd() * 14, 20 + rnd() * Math.max(20, M.oy - 40)]; }
    return [clamp(g.cx + (rnd() - 0.5) * (L ? 190 : 130), 6, M.W - 6), -8 - rnd() * 22]; }
  // initial crowd, already leaning on the gate
  for (let k = 0; k < 112; k++) { const a = rnd() * Math.PI, r = 8 + Math.sqrt(rnd()) * (M.orient === 'L' ? 92 : 84); add(ATT, clamp(g0.cx + Math.cos(a) * r * 1.15, 6, M.W - 6), clamp(M.oy - 4 - Math.sin(a) * r, 4, M.oy - 4), { co: 0 }); }
  const J = () => 0.9 + rnd() * 0.2;
  S.plan = [
    { t: 25 * J(), co: 0, n: 26 }, { t: 33 * J(), co: 0, beam: 1 },
    { t: 56 * J(), co: 1, n: 80, horn: 1, msg: 'Troubí. Další jdou k druhé bráně.' },
    { t: 76 * J(), co: 0, n: 20 },
    { t: 88 * J(), co: rnd() < 0.7 ? 0 : 1, n: 46, ram: 1, msg: 'Vezou beran.' },
    { t: 112 * J(), co: 1, n: 40, beam: 1 },
    { t: 132 * J(), co: 0, n: 42, beam: 1 },
    { t: 155 * J(), co: rnd() < 0.5 ? 1 : 0, n: 30, ram: 1, msg: 'Druhý beran.' },
    { t: 182 * J(), co: 0, n: 54, horn: 1, final: 1, msg: 'Teď jdou všichni. I pan Hladovec.' }, { t: 183, co: 1, n: 48, beam: 1 },
  ];
  // the rest of them stand in sight and wait for their turn
  function campSlots(co) {
    const g = co ? g1 : g0, left = g.cx < M.W / 2, out = [], P = M.orient === 'P';
    if (P) { const x0 = left ? 8 : M.W / 2 + 5, x1 = left ? M.W / 2 - 5 : M.W - 8; for (let r = 0; r < 26; r++) for (let x = x0 + (r & 1) * 4; x < x1; x += 7.6) out.push([x, M.oy - 108 - r * 7.4]); }
    else { const x0 = left ? 10 : M.ox + M.cw + 26, x1 = left ? M.ox - 26 : M.W - 10; for (let r = 0; r < 40; r++) for (let x = x0 + (r & 1) * 4; x < x1; x += 7.8) { const y = 16 + r * 7.6; if (y < M.oy + 40) out.push([x, y]); } for (let r = 0; r < 12; r++) for (let x = left ? 10 : M.W / 2 + 60; x < (left ? M.W / 2 - 60 : M.W - 10); x += 7.8) if (x > x0 && x > x1 || x < x0) out.push([x, M.oy - 104 - r * 7.6]); }
    const hs = (x, y) => { const n = Math.sin(x * 0.045 + y * 0.03 + S.seed) + Math.sin(y * 0.06 - x * 0.02 + S.seed * 2); return n; };
    return out.map(p => [p[0] + Math.sin(p[1] * 7 + p[0] * 3) * 1.6, p[1] + Math.sin(p[0] * 5) * 1.6, Math.hypot(p[0] - g.cx, (p[1] - g.y) * 1.1) - hs(p[0], p[1]) * 9]).sort((a, b) => a[2] - b[2]);
  }
  function camp() { for (const co of [0, 1]) { const sl = campSlots(co); let k = 0; for (const p of S.plan) if (p.ids && p.co === co) for (const i of p.ids) if (WAIT[i]) { const q = sl[k++] || [spawnAt(co)[0], -12]; X[i] = PX[i] = q[0]; Y[i] = PY[i] = q[1]; } } }
  for (const p of S.plan) if (p.n) { p.ids = []; for (let k = 0; k < p.n; k++) { const i = add(ATT, 20, -10, { co: p.co }); WAIT[i] = 1; p.ids.push(i); } }
  camp();
  S.total = 112 + S.plan.reduce((a, p) => a + (p.n || 0) + (p.beam ? 2 : 0) + (p.ram ? 6 : 0), 0);

  // ---------- commands ----------
  S.toggle = i => {
    const g = S.gates[i]; if (S.phase !== 'play') return 'no'; if (g.burst) { S.ev.push({ k: 'dud', x: g.cx, y: g.cy, g: i }); return 'burst'; } if (g.plug > 4) { S.ev.push({ k: 'dud', x: g.cx, y: g.cy, g: i }); return 'plug'; }
    if (g.want) { g.want = false; g.v = 0; g.since = 0; S.ev.push({ k: 'release', g: i, x: g.cx, y: g.cy }); return 'shut'; }
    if (g.half) { g.pos = 0.95; g.v = 0; g.half = false; S.ev.push({ k: 'release', g: i, x: g.cx, y: g.cy }); return 'again'; }
    if (g.pos > 0.05 && !g.want) { g.want = true; return 'open'; }
    g.want = true; g.opened++; S.ev.push({ k: 'raise', g: i, x: g.cx, y: g.cy, press: g.press }); return 'open';
  };
  S.order = (gi, x1, y1, x2, y2) => {
    if (S.phase !== 'play') return; const G = S.groups[gi]; G.line = [x1, y1, x2, y2]; G.fresh = true; reslot(G); G.moving = 1;
    let c = cellAt(G.tx, G.ty); if (M.solid[c]) { const s = SLOT[G.ids[0]]; c = cellAt(SX[G.ids[0]], SY[G.ids[0]]); }
    field(G.F, [c], 5); S.ev.push({ k: 'order', g: gi, x: G.tx, y: G.ty });
    if (G.kind === KNIGHT) { const ready = G.tired <= 0; for (const i of G.ids) KN[i] = ready ? 4 : Math.min(KN[i], 1); G.charge = ready; G.hits = 0; }
  };
  S.ring = () => { if (S.phase !== 'play') return; S.bell = 22; S.bellAt = S.t; S.returned = 0; S.ev.push({ k: 'bell', x: M.build.bell.cx, y: M.build.bell.cy }); };
  const inShadow = (t, ang, x, y, pad = 0) => { const dx = x - t.x, dy = y - t.y, u = dx * Math.cos(ang) + dy * Math.sin(ang), v = -dx * Math.sin(ang) + dy * Math.cos(ang); return u > 4 - pad && u < BAL.towerLen + pad && Math.abs(v) < BAL.towerW / 2 + pad ? u : -1; };
  S.inShadow = inShadow;
  function rubbleInto(R, t, ang) { for (let r = 0; r < M.rows; r++) for (let c = 0; c < M.cols; c++) { const u = inShadow(t, ang, c * CS + 2, r * CS + 2, 1); if (u >= 0) R[r * M.cols + c] = Math.max(R[r * M.cols + c], 16); } }
  S.fell = (i, ang) => {
    const t = S.towers[i]; if (S.phase !== 'play' || !t.up) return false; t.up = false; t.fall = { ang, t: 0, done: 0 }; S.stats.felled++;
    S.ev.push({ k: 'crack', x: t.x, y: t.y, i }); return true;
  };
  S.preview = (i, ang) => {
    const t = S.towers[i], R = rub.slice(); rubbleInto(R, t, ang); const F = new Int32Array(M.n); const co = S.gates[1].press + S.outN[1] > S.gates[0].press + S.outN[0] ? 1 : 0; field(F, hallStarts(), co, R);
    const paths = [], tr = (x, y) => { let c = cellAt(x, y), p = []; for (let k = 0; k < 120; k++) { const j = step1(F, c); if (j === c) break; const gi = M.gate[j]; if (gi && !passable(S.gates[gi - 1])) { p.push([(j % M.cols) * CS + 2, ((j / M.cols) | 0) * CS + 2]); break; } c = j; p.push([(c % M.cols) * CS + 2, ((c / M.cols) | 0) * CS + 2]); } if (p.length > 5) paths.push(p); };
    const g = S.gates[co]; tr(g.cx, g.y - 24);
    for (let y = 1; y <= 5; y++) if (S.yards[y].n > 6) { let sx = 0, sy = 0, n = 0; for (let q = 0; q < S.n; q++) if (K[q] === ATT && ST[q] === S_GO && YD[q] === y) { sx += X[q]; sy += Y[q]; n++; } if (n) { let c = cellAt(sx / n, sy / n); if (!M.solid[c]) tr(sx / n, sy / n); } }
    return paths;
  };

  // ---------- helpers ----------
  function flee(i, why) { if (ST[i] === S_FLEE || ST[i] >= S_TOSEAT) return; const y = YD[i]; if (y && y !== 255 && S.yards[y].sealed) return surrender(i); ST[i] = S_FLEE; ROLE[i] = 0; TM[i] = 0; S.ev.push({ k: 'flee', i, x: X[i], y: Y[i] }); }
  function surrender(i, force) {
    if (ST[i] >= S_TOSEAT) return; let y = YD[i]; if (y === 255) { const gi = M.gate[cellAt(X[i], Y[i])]; y = gi ? S.gates[gi - 1].b : 0; } if (!y) { ST[i] = S_FLEE; return; }
    const seats = M.seats[y]; let b = -1, bd = INF; for (let k = 0; k < seats.length; k++) if (seats[k].by < 0) { const d = Math.hypot(seats[k].x - X[i], seats[k].y - Y[i]) + seats[k].wall * 0.5; if (d < bd) { bd = d; b = k; } }
    if (b < 0) { if (force || S.yards[y].n <= 7) { ST[i] = S_SIT; CO[i] = CO[i] & 1 | (y << 4); SX[i] = X[i]; SY[i] = Y[i]; SEAT[i] = -1; ROLE[i] = 0; S.ev.push({ k: 'give', i, x: X[i], y: Y[i], yard: y }); return; } MOR[i] = Math.max(MOR[i], 0.45); const Q = S.yards[y]; if (Q.full <= 0) { Q.full = 14; say(X[i], Y[i], 'Není si kam sednout!', { red: 1 }); S.ev.push({ k: 'full', y }); } return; }
    seats[b].by = i; SEAT[i] = b; CO[i] = CO[i] & 1 | (y << 4); SX[i] = seats[b].x; SY[i] = seats[b].y; ST[i] = S_TOSEAT; TM[i] = 0; ROLE[i] = 0; S.ev.push({ k: 'give', i, x: X[i], y: Y[i], yard: y });
    near(X[i], Y[i], 15, j => { if (K[j] === ATT && ST[j] === S_GO && S.yards[y].sealed) MOR[j] -= 0.1; });
  }
  function unseat(i) { if (SEAT[i] >= 0) { M.seats[CO[i] >> 4][SEAT[i]].by = -1; SEAT[i] = -1; } }
  function freeP(i) { unseat(i); ST[i] = S_GO; MOR[i] = 0.5; CO[i] &= 1; S.ev.push({ k: 'freed', x: X[i], y: Y[i] }); }
  function tumble(i, vx, vy, vz) { ST[i] = K[i] === ATT ? S_TUMBLE : 1; VX[i] = vx; VY[i] = vy; VZ[i] = vz; Z[i] = 0.1; TM[i] = 0; if (K[i] === ATT) ROLE[i] = 0; }
  function near(x, y, r, f) { const c0 = clamp(((x - r) / CS) | 0, 0, M.cols - 1), c1 = clamp(((x + r) / CS) | 0, 0, M.cols - 1), r0 = clamp(((y - r) / CS) | 0, 0, M.rows - 1), r1 = clamp(((y + r) / CS) | 0, 0, M.rows - 1), rr = r * r; for (let b = r0; b <= r1; b++) for (let a = c0; a <= c1; a++) for (let i = hd[b * M.cols + a]; i >= 0; i = nx[i]) { const dx = X[i] - x, dy = Y[i] - y; if (dx * dx + dy * dy <= rr) f(i, dx, dy); } }
  S.near = near;
  const sameSpace = (i, j) => YD[i] === YD[j] || YD[i] === 255 || YD[j] === 255;
  const isAct = i => K[i] === ATT && ST[i] === S_GO && !WAIT[i];

  // ---------- gates ----------
  function slam(g) {
    // who stands in the doorway
    const inD = []; for (let i = 0; i < S.n; i++) if (ST[i] !== S_GONE && X[i] > g.x - 2 && X[i] < g.x + g.w + 2 && Y[i] > g.y - 1 && Y[i] < g.y + g.h + 2 && (K[i] === ATT || K[i] >= VILL)) inD.push(i);
    if (g.beam > 0) { g.beam--; g.kick = 1; S.ev.push({ k: 'beamhit', x: g.cx, y: g.cy, g: g.i, left: g.beam }); if (g.beam > 0) { g.half = true; g.pos = 0.45; return; } }
    else if (g.wedge < 2) {
      let cin = 0; near(g.hor ? g.cx : g.cx + (M.rooms[g.b].cx > g.cx ? 13 : -13), g.hor ? g.cy + 21 : g.cy, 14, i => { if (K[i] === ATT && ST[i] <= 1) cin++; });
      if (S.stats.traps && inD.length >= 6 && cin >= 14 && S.yards[g.b].n >= 50) { g.wedge++; g.half = true; g.pos = 0.45; g.kick = 1; S.ev.push({ k: 'wedge', x: g.cx, y: g.cy, g: g.i }); for (const i of inD) if (rnd() < 0.4) MOR[i] -= 0.2; return; }
    }
    g.wedge = 0; g.half = false; g.pos = 0; g.kick = 1; g.shutAt = S.t;
    for (const i of inD) {
      if (g.hor) { const up = Y[i] < g.cy + 1, d = up ? -1 : 1; Y[i] = up ? g.y - 2 : g.y + g.h + 3; tumble(i, (rnd() - 0.5) * 30, d * (28 + rnd() * 30), 34 + rnd() * 20); }
      else { const l = X[i] < g.cx, d = l ? -1 : 1; X[i] = l ? g.x - 3 : g.x + g.w + 3; tumble(i, d * (28 + rnd() * 30), (rnd() - 0.5) * 30, 34 + rnd() * 20); }
      PX[i] = X[i]; PY[i] = Y[i]; MOR[i] -= 0.15;
    }
    near(g.cx, g.cy, 30, i => { if (isAct(i)) { VX[i] *= -0.5; VY[i] *= -0.5; } });
    S.dirty = true; S.ev.push({ k: 'slam', x: g.cx, y: g.cy, g: g.i, men: inD.length });
  }
  function burst(g, how) {
    g.burst = true; g.pos = 1; g.want = true; g.half = false; S.dirty = true; S.stats.burst.push(g.i); S.ev.push({ k: 'burst', x: g.cx, y: g.cy, g: g.i, dir: g.dir, hor: g.hor });
    near(g.cx + (g.hor ? 0 : g.dir * 12), g.cy + (g.hor ? g.dir * 14 : 0), 24, i => { if (K[i] === ATT ? ST[i] <= 1 : ST[i] < 2 && K[i] < VILL) { const a = rnd() * 6.28; tumble(i, Math.cos(a) * 20 + (g.hor ? 0 : g.dir * 40), Math.sin(a) * 20 + (g.hor ? g.dir * 40 : 0), 45); } });
  }
  function updGates() {
    for (const g of S.gates) {
      g.kick *= 0.86; g.since += DT;
      if (g.burst) continue;
      if (g.want) { const was = g.pos; g.pos = Math.min(1, g.pos + DT / 0.42); if (was <= 0.4 && g.pos > 0.4) { S.dirty = true; g.wedge = 0; near(g.cx, g.cy, 60, i => { if (isAct(i)) HP[i] = 2.6; }); S.ev.push({ k: 'pour', x: g.cx, y: g.cy, g: g.i, n: g.press }); } }
      else if (!g.half && g.pos > 0) { g.v += DT * 46; g.pos -= g.v * DT; if (g.pos <= 0.02) slam(g); }
      else if (g.half) { let c = 0; near(g.cx, g.cy, 15, i => { if (K[i] === ATT && ST[i] < S_TOSEAT && M.gate[cellAt(X[i], Y[i])] === g.i + 1) c++; }); if (g.beam <= 0 && c < 3) { g.half = false; g.v = 2; } }
      let p = 0, dir = 0;
      if (g.pos <= 0.05) {
        const ex = g.hor ? 5 : 20, ey = g.hor ? 24 : 5;
        for (let i = 0; i < S.n; i++) if (isAct(i) && X[i] > g.x - ex && X[i] < g.x + g.w + ex && Y[i] > g.y - ey && Y[i] < g.y + g.h + ey) { const ax = g.cx - X[i], ay = g.cy - Y[i], d = g.hor ? DY[i] * Math.sign(ay) : DX[i] * Math.sign(ax); if (d > 0.2) { p++; dir += g.hor ? Math.sign(ay) : Math.sign(ax); } }
      }
      g.press += (p - g.press) * 0.06; if (p) g.dir = dir >= 0 ? 1 : -1;
      if (g.pos <= 0.05) {
        const grace = S.stats.traps === 0 && g.i === 0 && S.t < 16 ? 0 : 1;
        if (g.press > 5) g.hp -= Math.pow(Math.min(g.press, 34) - 5, 1.15) * BAL.pressK * (S.nerve < 0.35 ? 0.7 : 1) * DT * grace;
        else if (g.press < 3 && !S.burnt.smithy && g.hp < g.max && S.t > 1) { g.hp = Math.min(g.max, g.hp + BAL.repair * DT); g.fix = 1; } else g.fix = 0;
        if (g.press >= 3) g.fix = 0;
        if (g.hp <= 0) burst(g);
      } else g.fix = 0;
    }
  }
  // which yards can the crowd outside reach
  function connect() {
    const r = [1, 0, 0, 0, 0, 0, 0]; for (let k = 0; k < 6; k++) for (const g of S.gates) if (passable(g) && g.plug < 5) { if (r[g.a]) r[g.b] = 1; if (r[g.b]) r[g.a] = 1; }
    for (let y = 1; y <= 6; y++) { const Q = S.yards[y]; Q.sealed = r[y] ? 0 : 1; Q.sealT = r[y] ? 0 : Q.sealT + DT; }
  }

  // ---------- director ----------
  let p0Lord = -1; const queue = [];
  function director() {
    if (!S.final && S.nerve < 0.2 && S.t > 145) { for (const p of S.plan) if (p.final || p.t === 183) p.t = Math.min(p.t, S.t + (p.final ? 0 : 3)); S.plan.sort((a, b) => a.t - b.t); }
    while (S.plan.length && S.plan[0].t <= S.t) {
      const p = S.plan.shift(); if (p.n) queue.push({ co: p.co, n: p.n, acc: 0, ids: p.ids }); if (p.horn) S.ev.push({ k: 'horn' }); if (p.msg) msg(p.msg, 1); if (p.final) { S.final = true; S.finalT = S.t; p0Lord = p.ids[0]; MOR[p0Lord] = 3; S.ev.push({ k: 'final' }); }
      if (p.beam) { const [x, y] = spawnAt(p.co), b = { x, y, px: x, py: y, co: p.co, st: 0, men: [], t: 0, a: 0, id: S.nextId++ }; for (let k = 0; k < 2; k++) { const i = add(ATT, x + k * 10 - 5, y, { co: p.co }); if (i >= 0) { ROLE[i] = 2; MOR[i] = 1.25; b.men.push(i); } } S.beams.push(b); S.ev.push({ k: 'beam', b }); }
      if (p.ram) { const g = S.gates[p.co], r = { x: g.cx + (rnd() - 0.5) * 40, y: -20, px: 0, py: 0, co: p.co, st: 0, cd: 1, men: [], swing: 0, id: S.nextId++, a: Math.PI / 2 }; r.px = r.x; r.py = r.y; for (let k = 0; k < 6; k++) { const i = add(ATT, r.x + (k % 2 ? 9 : -9), r.y + (k >> 1) * 6, { co: p.co }); if (i >= 0) { ROLE[i] = 1; r.men.push(i); MOR[i] = 1.2; } } S.rams.push(r); }
    }
    for (const q of queue) { q.acc += DT * 16; while (q.acc >= 1 && q.n > 0) { q.acc--; const i = q.ids[q.ids.length - q.n]; q.n--; WAIT[i] = 0; if (p0Lord === i) S.lord = i; } }
    S.pending = S.plan.reduce((a, p) => a + (p.n || 0), 0) + queue.reduce((a, q) => a + q.n, 0);
  }

  // ---------- rams and beams ----------
  function updMachines() {
    for (const b of S.beams) {
      b.px = b.x; b.py = b.y; if (b.st === 2) continue; b.men = b.men.filter(i => ST[i] === S_GO && ROLE[i] === 2);
      if (b.st === 0) {
        if (!b.men.length) { b.st = 2; S.ev.push({ k: 'beamdrop', x: b.x, y: b.y }); continue; }
        let g = S.gates[b.co]; if (g.burst || g.plug > 4) { let best = null; for (const h of S.gates) if (!h.burst && h.want && h.plug < 4 && S.yards[h.a === 0 ? h.b : h.a].sealed === 0 && (!best || h.i < best.i)) best = h; if (best) g = best; }
        b.g = g; let sx = 0, sy = 0; for (const i of b.men) { sx += X[i]; sy += Y[i]; } b.x = sx / b.men.length; b.y = sy / b.men.length; if (b.men.length === 2) b.a = Math.atan2(Y[b.men[1]] - Y[b.men[0]], X[b.men[1]] - X[b.men[0]]);
        const d = Math.hypot(b.x - g.cx, b.y - g.cy);
        if (d < 13 && g.pos > 0.4 && !g.burst && !g.half) { b.st = 1; b.g = g; g.beam = 3; for (const i of b.men) ROLE[i] = 0; b.x = g.cx; b.y = g.cy; S.ev.push({ k: 'beamset', x: g.cx, y: g.cy, g: g.i }); }
      } else if (b.st === 1 && b.g.beam <= 0) b.st = 2;
      if (b.st === 1 && b.g.burst) { b.st = 2; b.g.beam = 0; }
    }
    for (const r of S.rams) {
      r.px = r.x; r.py = r.y; r.swing *= 0.9; if (r.st === 2) continue; r.men = r.men.filter(i => ST[i] === S_GO && ROLE[i] === 1);
      const yd = YDof(r.x, r.y); if (yd && yd !== 255 && S.yards[yd].sealed && (S.yards[yd].n < 3 || !r.men.length)) { r.st = 2; S.stats.rams++; S.ev.push({ k: 'ramours', x: r.x, y: r.y }); say(r.x, r.y - 8, 'Beran je náš.'); continue; }
      if (r.men.length < 6) { r.rec = (r.rec || 0) + DT; if (r.rec > 1.1) { r.rec = 0; let bi = -1, bd = 1600; for (let i = 0; i < S.n; i++) if (isAct(i) && !ROLE[i]) { const d = (X[i] - r.x) ** 2 + (Y[i] - r.y) ** 2; if (d < bd) { bd = d; bi = i; } } if (bi >= 0) { ROLE[bi] = 1; r.men.push(bi); } } }
      r.men.forEach((i, k) => { SX[i] = r.x + (k % 2 ? 9 : -9); SY[i] = r.y + 6 - (k >> 1) * 6; });
      if (r.men.length < 2) continue;
      // move
      const F = r.co ? F1 : F0; tmpX = X[MAXA - 1]; const c0 = cellAt(r.x, r.y); let c = c0; for (let k = 0; k < 4; k++) c = step1(F, c);
      let ahead = 0; for (let k = 0, q = c0; k < 5; k++) { q = step1(F, q); const gi = M.gate[q]; if (gi && !passable(S.gates[gi - 1])) { ahead = gi; break; } }
      if (ahead) { const g = S.gates[ahead - 1]; r.at = g.i; r.cd -= DT * (r.men.length / 6); if (r.cd <= 0) { r.cd = 1.7; r.swing = 1; g.hp -= 13; g.kick = 1.2; S.ev.push({ k: 'ramhit', x: g.cx, y: g.cy, g: g.i }); if (g.hp <= 0) burst(g); } }
      else { const tx = (c % M.cols) * CS + 2, ty = ((c / M.cols) | 0) * CS + 2; let dx = tx - r.x, dy = r.y < 0 ? 1 : ty - r.y; const l = Math.hypot(dx, dy) || 1, sp = 15 * (0.4 + r.men.length / 10) * (rub[c0] > 3 ? 0.2 : 1); r.x += dx / l * sp * DT; r.y += dy / l * sp * DT; r.a = Math.atan2(dy, dx); }
    }
  }
  let tmpX = 0;
  const YDof = (x, y) => y < 0 ? 0 : M.yard[cellAt(x, y)];

  // ---------- towers ----------
  function updTowers() {
    for (const t of S.towers) if (t.fall && t.fall.done < 10) {
      const f = t.fall; f.t += DT;
      while (f.done < 10 && f.t > 0.64 + (f.done + 1) * 0.018) {
        const u = (f.done + 0.7) * BAL.towerLen / 10, x = t.x + Math.cos(f.ang) * u, y = t.y + Math.sin(f.ang) * u; f.done++;
        S.ev.push({ k: 'slab', x, y, ang: f.ang, i: f.done, last: f.done === 10 });
        let hit = 0; near(x, y, 13, (i, dx, dy) => { const side = -Math.sin(f.ang) * dx + Math.cos(f.ang) * dy > 0 ? 1 : -1; if (K[i] === ATT && (ST[i] < S_TOSEAT)) { if (MOR[i] > -1) hit++; MOR[i] = -1; tumble(i, -Math.sin(f.ang) * side * (50 + rnd() * 30), Math.cos(f.ang) * side * (50 + rnd() * 30), 60 + rnd() * 30); } else if (K[i] < VILL && K[i] > 0 && ST[i] < 2) { HP[i] = -1; tumble(i, dx * 3, dy * 3, 40); } });
        f.hit = (f.hit || 0) + hit; near(x, y, 34, i => { if (isAct(i)) MOR[i] -= 0.28; });
        for (const r of S.rams) if (r.st < 2 && Math.hypot(r.x - x, r.y - y) < 14) { r.st = 2; r.smashed = true; S.ev.push({ k: 'ramsmash', x: r.x, y: r.y }); }
        if (f.done === 10) {
          rubbleInto(rub, t, f.ang); S.dirty = true; S.fear = true;
          for (const g of S.gates) { let c = 0, n = 0; for (let yy = g.y + 2; yy < g.y + g.h; yy += 4) for (let xx = g.x + 2; xx < g.x + g.w; xx += 4) { n++; if (rub[cellAt(xx, yy)] > 8) c++; } if (c / n > 0.35) { for (let yy = g.y + 2; yy < g.y + g.h; yy += 4) for (let xx = g.x + 2; xx < g.x + g.w; xx += 4) rub[cellAt(xx, yy)] = 16; g.burst = true; g.pos = 1; g.want = true; g.plug = 16; g.beam = 0; g.half = false; } }
          S.stats.bestFall = Math.max(S.stats.bestFall || 0, f.hit); S.ev.push({ k: 'fallen', x, y, hit: f.hit, i: t.i });
        }
      }
    }
    // shooting
    const rate = S.burnt.granary ? 0.55 : 1;
    for (const t of S.towers) if (t.up) { t.cd -= DT * rate; if (t.cd <= 0) { t.cd = 0.3 * (0.8 + rnd() * 0.4); shoot(t.x + (rnd() - 0.5) * 12, t.y - 34, t.x, t.y, 104); } }
    const G = S.groups[1]; for (const i of G.ids) if (ST[i] === 0 && MOVED[i] < 0.35) { TM[i] -= DT * rate; if (TM[i] <= 0) { TM[i] = shoot(X[i], Y[i] - 6, X[i], Y[i], 96) ? 2.5 + rnd() : 0.5; } }
    for (let k = S.arrows.length - 1; k >= 0; k--) { const a = S.arrows[k]; a.t += DT; if (a.t >= a.T) { S.arrows.splice(k, 1); hit(a.i, a); } }
  }
  function shoot(x, y, bx, by, range) {
    let best = -1, bs = -INF; const r2 = range * range;
    for (let i = 0; i < S.n; i++) if (isAct(i)) { const dx = X[i] - bx, dy = Y[i] - by, d = dx * dx + dy * dy; if (d > r2) continue; const yd = YD[i]; let s = rnd() * 3 - Math.sqrt(d) * 0.012; if (yd && yd !== 255) { s += 1; const Q = S.yards[yd]; if (Q.sealed) s += Q.full > 0 ? 0.5 : 4; } if (ROLE[i] === 2) s += 2.6; if (ROLE[i] === 1) s += 1.2; if (s > bs) { bs = s; best = i; } }
    if (best < 0) return false; const d = Math.hypot(X[best] - bx, Y[best] - by); S.arrows.push({ x0: x, y0: y, i: best, x1: X[best], y1: Y[best] - 4, t: 0, T: 0.28 + d / 260 }); S.ev.push({ k: 'shot', x, y }); return true;
  }
  function hit(i, a) {
    if (!isAct(i)) return; const Q = S.yards[YD[i]] || {}; const crowd = Q.sealed && Q.n > 80 ? 0.6 : 1;
    MOR[i] -= Q.sealed ? 0.95 * crowd : ROLE[i] ? 0.4 : 0.13; S.ev.push({ k: 'hit', x: X[i], y: Y[i], i });
    if (MOR[i] <= 0) Q.sealed ? surrender(i) : flee(i);
  }

  // ---------- agents ----------
  function hash() { hd.fill(-1); for (let i = 0; i < S.n; i++) { if (ST[i] === S_GONE) continue; const c = cellAt(X[i], Y[i]); nx[i] = hd[c]; hd[c] = i; YD[i] = Y[i] < 0 ? 0 : M.yard[c]; } }
  function blocked(i, x, y) { if (K[i] === ATT && ST[i] === S_DINE) return false; if (y < 0 || x < 0 || x >= M.W) return false; const c = cellAt(x, y), s = M.solid[c]; if (s) return true; const gi = M.gate[c]; if (gi && (K[i] === ATT || K[i] >= VILL)) { const g = S.gates[gi - 1]; return !g.burst && g.pos <= 0.4; } return false; }
  function agents() {
    const R = M.rooms[6]; S.hallN = 0; S.outN = [0, 0]; let act = 0, pris = 0, fleeing = 0; for (const q of S.yards) { q.n = 0; q.pris = 0; }
    for (let i = 0; i < S.n; i++) if (K[i] === ATT && !WAIT[i]) { const s = ST[i], y = YD[i]; if (s === S_GO || s === S_TUMBLE) { act++; if (y < 7) { S.yards[y].n++; if (!y) S.outN[CO[i] & 1]++; } if (y === 6) S.hallN++; } else if (s === S_TOSEAT || s === S_SIT || s === S_WALKCELL) { pris++; if (y < 7) S.yards[y].pris++; } else if (s === S_FLEE) fleeing++; }
    S.active = act; S.pris = pris; S.fleeing = fleeing;
    for (let i = 0; i < S.n; i++) {
      const k = K[i], s = ST[i]; if (s === S_GONE) continue; PX[i] = X[i]; PY[i] = Y[i]; if (WAIT[i]) { VX[i] = VY[i] = 0; continue; } let sp = 0; fx = fy = 0;
      if (s === 1) { // tumble
        X[i] += blocked(i, X[i] + VX[i] * DT, Y[i]) ? 0 : VX[i] * DT; Y[i] += blocked(i, X[i], Y[i] + VY[i] * DT) ? 0 : VY[i] * DT; Z[i] += VZ[i] * DT; VZ[i] -= 190 * DT; if (Z[i] <= 0) { Z[i] = 0; VX[i] *= 0.7; VY[i] *= 0.7; VZ[i] = 0; TM[i] += DT; if (TM[i] > 0.7 + (i % 7) * 0.12) { TM[i] = 0; if (k === ATT) { ST[i] = S_GO; if (MOR[i] <= 0) { const Q = S.yards[YD[i]]; Q && Q.sealed ? surrender(i) : flee(i); } } else if (k < VILL) { ST[i] = HP[i] <= 0 ? 2 : 0; } else ST[i] = 0; } }
        DX[i] = DY[i] = 0; continue;
      }
      if (k === ATT) {
        if (s === S_GO) {
          const F = CO[i] & 1 ? F1 : F0, yd = YD[i], Q = yd < 7 ? S.yards[yd] : null; sp = 25 * SPD[i] * (S.nerve < 0.3 ? 0.85 : 1); if (HP[i] > 1) { HP[i] -= DT; sp *= 1.22; }
          if (Y[i] < 2) { fy = 1; fx = ((CO[i] & 1 ? g1 : g0).cx - X[i]) * 0.006; } else if (X[i] < 2) { fx = 1; } else if (X[i] > M.W - 3) fx = -1;
          else if (ROLE[i] === 1) { fx = SX[i] - X[i]; fy = SY[i] - Y[i]; const l = Math.hypot(fx, fy) || 1; const q = Math.min(1, l / 5); fx = fx / l * q; fy = fy / l * q; sp = 42; }
          else { flow(F, i); if (ROLE[i] === 2) { sp = 38; const b = S.beams.find(b => b.st === 0 && b.men.includes(i)); if (b && b.g) { const g = b.g, a = b.men[0] === i ? -5.5 : 5.5; const want = g.pos > 0.4 ? 0 : -16; if (Math.hypot(g.cx - X[i], g.cy - Y[i]) < 46) { fx = g.cx + (g.hor ? a : want) - X[i]; fy = g.cy + (g.hor ? want : a) - Y[i]; const l = Math.hypot(fx, fy) || 1, q = Math.min(1, l / 4); fx = fx / l * q; fy = fy / l * q; } } }
            else if (!yd && Y[i] < M.oy - 26) { const gg = CO[i] & 1 ? g1 : g0, far = M.oy - Y[i], half = Math.min(M.orient === 'L' ? 105 : 62, 14 + far * 0.9), tx = clamp(gg.cx + (LOOK[i] / 127.5 - 1) * half, 8, M.W - 8); fx = fx * 0.35 + clamp((tx - X[i]) / 14, -1, 1) * 0.8; fy = Math.max(fy, 0.55); }
            else { const w = Math.sin(WOB[i] + S.t * 0.7) * 0.38; const ox = fx; fx -= fy * w; fy += ox * w; } }
          if (Q && Q.sealed && yd) { MOR[i] -= 0.012 * DT; if (Q.sealT < 0.9 && HP[i] <= 1) sp *= 0.25; if (MOR[i] <= 0) surrender(i); }
          else if (MOR[i] <= 0) flee(i); else if (MOR[i] < 0.6) MOR[i] += 0.03 * DT;
          if (yd === 6) { sp *= 0.7; if (Math.hypot(X[i] - M.build.table.cx, Y[i] - M.build.table.cy) < 26) sp *= 0.2; }
        } else if (s === S_FLEE) { sp = 40; if (Y[i] < 4) { fy = -1; } else if (!flow(FO, i)) { const Q = S.yards[YD[i]]; if (Q && Q.sealed) { ST[i] = S_GO; surrender(i); } } if (!YD[i] && Y[i] < M.oy - 10) { fx = fx * 0.4 + (LOOK[i] / 127.5 - 1) * 0.85; fy = Math.min(fy, -0.6); } if (Y[i] < -6 || X[i] < 1 || X[i] > M.W - 2) { ST[i] = S_GONE; S.stats.fled++; } }
        else if (s === S_TOSEAT) { TM[i] += DT; fx = SX[i] - X[i]; fy = SY[i] - Y[i]; const l = Math.hypot(fx, fy); if (l < 1.6 || TM[i] > 5) { ST[i] = S_SIT; TM[i] = 0; } else { fx /= l; fy /= l; sp = 24; } }
        else if (s === S_SIT) { VX[i] = VY[i] = 0; DX[i] = DY[i] = 0; MOVED[i] = 0;
          const yd = YD[i], Q = S.yards[yd]; if (Q && Q.n > 0 && ((S.tick + i) & 7) === 0) { let c = 0; near(X[i], Y[i], 11, j => { if (isAct(j)) c++; }); if (c && !Q.sealed && rnd() < 0.07 * Math.min(c, 4)) freeP(i); }
          else if (Q && Q.calm > 1.5 && yd !== 6 && FC[cellAt(X[i], Y[i])] < INF && rnd() < 0.012) { unseat(i); ST[i] = S_WALKCELL; TM[i] = 0; }
          continue; }
        else if (s === S_WALKCELL) { sp = 27; const c = cellAt(X[i], Y[i]); if (!flow(FC, i)) { ST[i] = S_GO; surrender(i); if (ST[i] === S_GO) ST[i] = S_WALKCELL; } const b = M.build.cellar; if (Math.hypot(X[i] - b.cx, Y[i] - b.cy) < 7) { ST[i] = S_GONE; S.stats.cellar++; S.ev.push({ k: 'cellar', x: X[i], y: Y[i] }); } else if (((S.tick + i) & 15) === 0) { let c = 0; near(X[i], Y[i], 9, j => { if (isAct(j) && sameSpace(i, j)) c++; }); if (c > 1) freeP(i); } }
        else if (s === S_DINE) { fx = SX[i] - X[i]; fy = SY[i] - Y[i]; const l = Math.hypot(fx, fy); if (l > 1.5) { fx /= l; fy /= l; sp = 30; } else fx = fy = 0; }
      } else if (k <= KNIGHT) {
        const G = S.groups[k - 1];
        if (s === 0) {
          const dx = SX[i] - X[i], dy = SY[i] - Y[i], l = Math.hypot(dx, dy), same = YDof(SX[i], SY[i]) === YD[i]; sp = k === KNIGHT ? (KN[i] > 0 && G.charge ? 52 : 34) : k === ARCH ? 42 : 40;
          if (l < 1) { fx = fy = 0; sp = 0; } else if (l < 22 || (l < 60 && same)) { fx = dx / l; fy = dy / l; sp *= Math.min(1, l / 5 + 0.15); } else if (!flow(G.F, i)) { fx = dx / l; fy = dy / l; }
          let cnt = 0; const reach = k === SPEAR ? 11.5 : k === ARCH ? 15 : 8.5;
          near(X[i], Y[i], reach, (j, ax, ay) => {
            if (!isAct(j) || !sameSpace(i, j)) return; cnt++;
            if (k === SPEAR) { MOR[j] -= 0.018 * DT * (S.burnt.chapel ? 0.7 : 1); }
            else if (k === KNIGHT && KN[i] > 0 && G.charge && l > 5) { const d = Math.hypot(ax, ay) || 1; KN[i]--; G.hits++; MOR[j] -= 0.55; const px = VX[i] * 0.8 + ax / d * 34, py = VY[i] * 0.8 + ay / d * 34; tumble(j, px, py, 40 + rnd() * 25); S.ev.push({ k: 'bash', x: X[j], y: Y[j], first: G.hits === 1 }); if (G.hits === 1) near(X[j], Y[j], 36, q => { if (isAct(q)) MOR[q] -= 0.2; }); }
          });
          if (cnt) {
            if (k === ARCH) { let c2 = 0; near(X[i], Y[i], 11, j => { if (isAct(j) && sameSpace(i, j)) c2++; }); if (c2) { ST[i] = 2; HP[i] = 0.5; if (!(G.cry > S.t)) { G.cry = S.t + 12; say(X[i], Y[i], 'My jsme na dálku!'); } } }
            else { const sup = k === SPEAR ? (l < 7 ? Math.min(6, G.ranks) : 0.6) : 1.5; HP[i] -= DT * 0.13 * Math.min(cnt, 4) / sup * (S.burnt.chapel ? 1.6 : 1); if (HP[i] <= 0) { ST[i] = 2; S.ev.push({ k: 'tired', x: X[i], y: Y[i] }); } }
          } else if (HP[i] < 1) HP[i] = Math.min(1, HP[i] + 0.04 * DT);
        } else if (s === 2) { sp = 44; if (!flow(FH, i)) fx = fy = 0; if (YD[i] === 6) { ST[i] = 9; TM[i] = HP[i] > 0.3 ? 4 : 13 + rnd() * 5; } }
        else if (s === 9) { TM[i] -= DT; fx = R.x + 14 + (i * 13 % (R.w - 28)) - X[i]; fy = R.y + 9 + (i % 3) * 4 - Y[i]; const l = Math.hypot(fx, fy); if (l > 2) { fx /= l; fy /= l; sp = 22; } else fx = fy = 0; if (TM[i] <= 0) { ST[i] = 0; HP[i] = 1; TM[i] = 0; SLOT[i] = 99; G.re = 1; } }
      } else { // villagers and animals
        const yd = CO[i], here = YD[i], A = k === ANIM; let danger = 0; if (((S.tick + i) & 3) === 0) { near(X[i], Y[i], 34, (j, ax, ay) => { if (isAct(j) && sameSpace(i, j)) { danger++; if (ax * ax + ay * ay < 60) { if (A && LOOK[i] === 0) { if (rnd() < 0.2) { MOR[j] -= 0.5; S.stats.goose++; S.ev.push({ k: 'honk', x: X[i], y: Y[i] }); } } else if (!A && s !== 4) { ST[i] = 4; S.stats.caught++; S.bonus += 3; S.ev.push({ k: 'caught', x: X[i], y: Y[i] }); say(X[i], Y[i], ['Já tu jen peču!', 'Pusť, mám ruce od mouky!', 'Večeře až v sedm!'][i % 3]); } } } }); HP[i] = danger ? 1.6 : HP[i]; }
        if (ST[i] === 4) { sp = 0; const Q = S.yards[here < 7 ? here : 0]; if (Q.n < 1 && here !== 255) { ST[i] = 0; S.bonus -= 3; } VX[i] = VY[i] = 0; DX[i] = DY[i] = 0; continue; }
        if (HP[i] > 1) HP[i] -= DT;
        const alarm = HP[i] > 1 || (S.bell > 0 && s !== 3);
        if (s === 3) { // went back for something
          fx = SX[i] - X[i]; fy = SY[i] - Y[i]; const l = Math.hypot(fx, fy); if (S.villF && S.villFor === i) flow(S.villF, i); else { fx /= l || 1; fy /= l || 1; } sp = 36; TM[i] += DT; if (l < 7 || TM[i] > 14) { ST[i] = 5; S.ev.push({ k: 'got', i, x: X[i], y: Y[i] }); }
        } else if ((alarm || s === 5) && here !== 6) { sp = 38; if (!flow(FV, i)) { sp = 30; fx = -(VX[i] || 1); fy = 0; let ax0 = 0, ay0 = 0; near(X[i], Y[i], 34, (j, ax, ay) => { if (isAct(j)) { ax0 -= ax; ay0 -= ay; } }); const l = Math.hypot(ax0, ay0); if (l) { fx = ax0 / l; fy = ay0 / l; } else sp = 0; } }
        else if (alarm || s === 5) { ST[i] = s === 5 ? 6 : s; const sx = R.x + 12 + (i * 17 % (R.w - 24)), sy = R.y + R.h - 6 - (i % 2) * 4; fx = sx - X[i]; fy = sy - Y[i]; const l = Math.hypot(fx, fy); if (l > 3) { fx /= l; fy /= l; sp = 22; } else fx = fy = 0;
          if (s === 0 && !A && S.bell > 0 && !S.returned && S.t - S.bellAt > 3) { S.returned = 1; ST[i] = 3; TM[i] = 0; const st = M.seats[yd][(rnd() * M.seats[yd].length) | 0]; SX[i] = st.x; SY[i] = st.y; S.villF = new Int32Array(M.n); S.villFor = i; field(S.villF, [cellAt(st.x, st.y)], 4); const th = VTXT[LOOK[i] % VTXT.length]; say(X[i], Y[i], { chleba: 'Zapomněl jsem chleba!', husa: 'Kde je husa?', sekera: 'Moje sekera!', buchty: 'Buchty v troubě!', klobouk: 'Bez klobouku ne!', 'kuře': 'Kuře tam zůstalo!', 'kabát': 'Vracím se pro kabát!', housle: 'Moje housle!' }[th]); S.villThing = th; } }
        else if (s === 6 && S.bell > 0) { fx = fy = 0; }
        else { if (s === 6) ST[i] = 0; TM[i] -= DT; if (TM[i] <= 0) { TM[i] = 2 + rnd() * 5; const st = M.seats[yd][(rnd() * M.seats[yd].length) | 0]; SX[i] = st.x; SY[i] = st.y; }
          fx = SX[i] - X[i]; fy = SY[i] - Y[i]; const l = Math.hypot(fx, fy); if (here !== yd && here !== 255 || l > 90) { if (here !== yd) { // wander home through open gates
              let gg = null; for (const g of S.gates) if ((g.a === here || g.b === here) && passable(g) && (g.a === yd || g.b === yd || g.b > here === yd < here)) gg = g; if (gg) { fx = gg.cx - X[i]; fy = gg.cy - Y[i]; } else { fx = fy = 0; } } }
          const l2 = Math.hypot(fx, fy); if (l2 > 2.5) { fx /= l2; fy /= l2; sp = A ? 9 : 14; } else fx = fy = 0; }
      }
      DX[i] = fx; DY[i] = fy;
      const c = cellAt(X[i], Y[i]), rb = rub[c]; if (rb > 2) { sp *= M.gate[c] ? 0.22 : 0.42; if (k === ATT) { rub[c] -= DT * 0.55; if (rub[c] < 2) { rub[c] = 0; S.dirtySoon = true; } } }
      const gi = M.gate[c]; if (gi && S.gates[gi - 1].half) sp *= 0.4;
      if (k === ATT && NB[i] > 4) sp *= MOVED[i] < 0.12 ? 0.45 : 0.85;
      VX[i] = VX[i] * 0.72 + fx * sp * 0.28; VY[i] = VY[i] * 0.72 + fy * sp * 0.28;
    }
    // integrate, separate, collide
    for (let i = 0; i < S.n; i++) { const s = ST[i]; if (s === S_GONE || s === 1 || (K[i] === ATT && s === S_SIT)) continue; const x = X[i] + VX[i] * DT, y = Y[i] + VY[i] * DT; if (!blocked(i, x + Math.sign(VX[i]) * 1.6, Y[i])) X[i] = x; if (!blocked(i, X[i], y + (VY[i] < 0 ? -1.2 : 1.2))) Y[i] = y; }
    hash();
    for (let it = 0; it < 2; it++) for (let i = 0; i < S.n; i++) {
      const s = ST[i], k = K[i]; if (s === S_GONE || s === 1 || WAIT[i] || (K[i] === ATT && s === S_DINE)) continue; const cx = clamp((X[i] / CS) | 0, 0, M.cols - 1), cy = clamp((Y[i] / CS) | 0, 0, M.rows - 1); let ax = 0, ay = 0, nb = 0; const mi = mass(i), rad = 3;
      for (let b = Math.max(0, cy - rad); b <= Math.min(M.rows - 1, cy + rad); b++) for (let a = Math.max(0, cx - rad); a <= Math.min(M.cols - 1, cx + rad); a++) for (let j = hd[b * M.cols + a]; j >= 0; j = nx[j]) {
        if (j === i || ST[j] === 1 || WAIT[j] || (K[j] === ATT && ST[j] === S_DINE)) continue; let dx = X[i] - X[j], dy = (Y[i] - Y[j]) * 1.15; const foe = (k === ATT) !== (K[j] === ATT); let R = 6.6;
        if (foe) { if (k === ATT ? (K[j] > KNIGHT || ST[j] !== 0) : (k > KNIGHT || s !== 0)) continue; if (s >= S_FLEE && k === ATT || ST[j] >= S_FLEE && K[j] === ATT) continue; R = (k === SPEAR || K[j] === SPEAR) ? 9.5 : 7; if (!sameSpace(i, j)) continue; }
        else if (k === ATT && (s === S_FLEE || ST[j] === S_FLEE || s === S_TOSEAT || ST[j] === S_TOSEAT || s === S_WALKCELL || ST[j] === S_WALKCELL)) R = 3.4; else if (k !== ATT) R = 4.6;
        if (ROLE[i] === 2 || ROLE[j] === 2) R = 3.6;
        const d2 = dx * dx + dy * dy; if (d2 < 130 && k === ATT) nb++; if (d2 >= R * R) continue; let d = Math.sqrt(d2); if (d < 0.01) { dx = ((i * 7) % 5) - 2 || 1; dy = ((i * 3) % 5) - 2; d = 2; }
        const mj = mass(j), w = mj / (mi + mj), q = (R - d) / d * 0.5 * w; ax += dx * q; ay += dy * q;
      }
      NB[i] = Math.min(255, nb); if (k === ATT && s === S_SIT || s === 4 && k >= VILL) continue;
      const l = Math.hypot(ax, ay), cap = 0.9; if (l > cap) { ax *= cap / l; ay *= cap / l; }
      if (l > 0.02) { if (!blocked(i, X[i] + ax + Math.sign(ax) * 1.4, Y[i])) X[i] += ax; if (!blocked(i, X[i], Y[i] + ay + (ay < 0 ? -1 : 1))) Y[i] += ay; }
    }
    for (let i = 0; i < S.n; i++) { if (ST[i] === S_GONE) continue; const d = Math.hypot(X[i] - PX[i], Y[i] - PY[i]); MOVED[i] = MOVED[i] * 0.85 + d * 0.15 * 1.6;
      const c = cellAt(X[i], Y[i]); if (Y[i] >= 0 && M.solid[c] && ST[i] !== S_DINE && X[i] >= 0 && X[i] < M.W) { // squeezed out of a wall
        let ok = 0; for (let r = 1; r < 7 && !ok; r++) for (let q = 0; q < 8 && !ok; q++) { const xx = X[i] + NBX[q] * r * 3, yy = Y[i] + NBY[q] * r * 3; if (!blocked(i, xx, yy)) { X[i] = xx; Y[i] = yy; ok = 1; } } } }
  }
  const mass = i => { const k = K[i], s = ST[i]; if (k === ATT) return s === S_SIT ? 60 : ROLE[i] ? 4 : 1; if (k === SPEAR) return s === 0 ? 26 : 1; if (k === KNIGHT) return s === 0 ? 14 : 1; return 1.2; };

  // ---------- yards ----------
  function yardsUpd() {
    for (let y = 1; y <= 6; y++) {
      const Q = S.yards[y]; if (Q.full > 0) Q.full -= DT; Q.calm = Q.n === 0 ? Q.calm + DT : 0;
      if (Q.sealed) { if (Q.sealT < 0.2 && Q.sealT > 0 && Q.n >= 8 && !Q.trap) { Q.trap = Q.n; S.stats.traps++; S.stats.best = Math.max(S.stats.best, Q.n); S.ev.push({ k: 'trap', y, n: Q.n, x: M.rooms[y].cx, y2: M.rooms[y].cy }); } if (Q.trap && Q.n === 0) { S.ev.push({ k: 'clean', y, n: Q.trap }); Q.trap = 0; } } else Q.trap = 0;
      const b = { 1: 'bakery', 2: 'granary', 3: 'smithy', 4: 'chapel' }[y]; if (b && !S.burnt[b]) { if (Q.n >= 7 && !Q.sealed) Q.plunder += DT * Math.min(2, Q.n / 14); else if (Q.n === 0) Q.plunder = Math.max(0, Q.plunder - DT * 0.5); if (Q.plunder > 11) { S.burnt[b] = S.t; S.bonus += 6; S.ev.push({ k: 'burn', b, x: M.build[b].cx, y: M.build[b].cy }); msg({ bakery: 'Pekárna hoří. K večeři nebude chleba.', granary: 'Sýpka hoří. Lučištníci bez večeře střílí pomalu.', smithy: 'Kovárna hoří. Brány už nikdo nespraví.', chapel: 'Kaple hoří. Kopiníkům klesla odvaha.' }[b], 1); } }
    }
    for (const g of S.gates) if (g.plug) { let s = 0, n = 0; for (let yy = g.y + 2; yy < g.y + g.h; yy += 4) for (let xx = g.x + 2; xx < g.x + g.w; xx += 4) { n++; s += rub[cellAt(xx, yy)]; } g.plug = s / n; if (g.plug < 5) { g.plug = 0; S.dirty = true; for (let yy = g.y + 2; yy < g.y + g.h; yy += 4) for (let xx = g.x + 2; xx < g.x + g.w; xx += 4) rub[cellAt(xx, yy)] = Math.min(rub[cellAt(xx, yy)], 3); S.ev.push({ k: 'unplug', x: g.cx, y: g.cy }); } }
  }

  S.tick = 0;
  S.step = () => {
    S.tick++; S.t += S.phase === 'title' ? 0 : DT; const play = S.phase === 'play';
    if (play) director();
    if (S.dirty) { refields(); S.dirty = false; S.fieldT = 6; } else if (--S.fieldT <= 0) { S.fieldT = 6; S.fk = (S.fk + 1) % 6; oneField(S.fk); }
    hash(); updGates(); connect(); updMachines(); updTowers(); agents(); yardsUpd();
    for (const G of S.groups) { if (G.tired > 0) G.tired -= DT; const live = G.ids.filter(i => ST[i] < 2); G.live = live.length; if (G.re || (S.tick % 30 === 0 && live.length !== G.lastLive)) { G.re = 0; G.lastLive = live.length; if (live.length) reslot(G); }
      if (G.kind === KNIGHT) { const still = live.every(i => Math.hypot(SX[i] - X[i], SY[i] - Y[i]) < 6); if (G.charge && (still || live.every(i => KN[i] <= 0))) { G.charge = false; if (G.hits > 0) { G.tired = 13; S.ev.push({ k: 'puff', hits: G.hits, x: G.tx, y: G.ty }); } } else if (!G.charge && G.tired <= 0) for (const i of live) KN[i] = 4; } }
    if (S.bell > 0) S.bell -= DT;
    S.lost = S.pris + S.stats.cellar + S.stats.fled + S.fleeing * 0.7 - S.bonus; S.nerve = clamp(1 - S.lost / BAL.need, 0, 1);
    if (play) {
      if ((S.nerve <= 0 && S.final && S.t > S.finalT + 22) || (S.active < 14 && !S.pending && !S.plan.length)) { S.phase = 'win'; S.endT = S.t; S.ev.push({ k: 'win' }); for (let i = 0; i < S.n; i++) if (K[i] === ATT && ST[i] <= 1) { WAIT[i] = 0; const Q = S.yards[YD[i]]; if (YD[i] && Q && Q.sealed) surrender(i, true); else { ST[i] = S_FLEE; ROLE[i] = 0; } } for (const g of S.gates) g.beam = 0; }
      else if (S.hallN >= BAL.hallLimit) { S.phase = 'lose'; S.endT = S.t; S.ev.push({ k: 'lose' }); const T = M.build.table; let k = 0; for (let i = 0; i < S.n; i++) if (K[i] === ATT && ST[i] <= 1 && YD[i] === 6 && k < 26) { ST[i] = S_DINE; SX[i] = T.x + 2 + (k >> 1) * (T.w - 4) / 12; SY[i] = k % 2 ? T.y - 1 : T.y + T.h + 5; Z[i] = 0; k++; } }
    } else if (S.phase === 'win') { for (let i = 0; i < S.n; i++) if (K[i] === ATT && ST[i] === S_GO) { const Q = S.yards[YD[i]]; if (YD[i] && Q && Q.sealed) surrender(i, true); else ST[i] = S_FLEE; } }
  };
  S.play = () => { S.phase = 'play'; S.t = 0; };

  // keep the battle when the window changes shape
  S.relayout = (o, W2, H2) => {
    const old = M, oldRub = rub, felled = S.towers.map(t => t.fall && t.fall.ang); S.orient = o; S.map = makeMap(o, W2, H2, S.mirror); const oldSeats = old.seats; alloc();
    const mapP = (x, y) => { const c = clamp((y / CS) | 0, 0, old.rows - 1) * old.cols + clamp((x / CS) | 0, 0, old.cols - 1), yd = y < 0 ? 0 : old.yard[c]; if (yd === 255) { const g = old.gate[c] - 1, a = old.gates[g], b = M.gates[g]; return [b.x + (x - a.x) / a.w * b.w, b.y + (y - a.y) / a.h * b.h]; } if (yd) { const a = old.rooms[yd], b = M.rooms[yd]; return [b.x + (x - a.x) / a.w * b.w, b.y + (y - a.y) / a.h * b.h]; } return [x / old.W * M.W, y < 0 ? y : y / old.oy * M.oy]; };
    M.seats.forEach((l, y) => l.forEach((s, k) => { if (oldSeats[y][k]) { s.by = oldSeats[y][k].by; if (s.by >= 0) { SX[s.by] = s.x; SY[s.by] = s.y; } } }));
    for (let i = 0; i < S.n; i++) { let p = mapP(X[i], Y[i]); if (K[i] === ATT && ST[i] === S_SIT && SEAT[i] >= 0) p = [SX[i], SY[i]]; else if (K[i] === ATT && old.solid[clamp((Y[i] / CS) | 0, 0, old.rows - 1) * old.cols + clamp((X[i] / CS) | 0, 0, old.cols - 1)] !== 1 && YD[i] === 0) p[1] = Math.min(p[1], M.oy - 8); else if (K[i] >= VILL) { const q = mapP(SX[i], SY[i]); SX[i] = q[0]; SY[i] = q[1]; } X[i] = PX[i] = p[0]; Y[i] = PY[i] = p[1]; }
    for (const g of S.gates) Object.assign(g, M.gates[g.i]);
    S.towers.forEach((t, k) => { t.x = M.towers[k].x; t.y = M.towers[k].y; if (t.fall && t.fall.done >= 10) rubbleInto(rub, t, t.fall.ang); });
    for (const r of [...S.rams, ...S.beams]) { const p = mapP(r.x, r.y); r.x = r.px = p[0]; r.y = r.py = p[1]; } S.arrows = []; S.villF = null; S.villFor = -1; camp(); refields();
    for (const G of S.groups) { const a = mapP(G.line[0], G.line[1]), b = mapP(G.line[2], G.line[3]); G.line = [...a, ...b]; G.F = new Int32Array(M.n); G.fresh = true; reslot(G); field(G.F, [cellAt(G.tx, G.ty)], 5); }
  };
  S.info = () => ({ t: +S.t.toFixed(1), phase: S.phase, nerve: +S.nerve.toFixed(3), active: S.active, pris: S.pris, cellar: S.stats.cellar, fled: S.stats.fled, hall: S.hallN, out: S.outN, pending: S.pending, gates: S.gates.map(g => ({ open: passable(g), want: g.want, hp: Math.round(g.hp / g.max * 100), burst: g.burst, press: Math.round(g.press), half: g.half, plug: Math.round(g.plug) })), yards: S.yards.map((q, y) => ({ n: q.n, pris: q.pris, sealed: !!q.sealed, free: y ? M.seats[y].filter(s => s.by < 0).length : 0 })), towers: S.towers.map(t => t.up), groups: S.groups.map(g => g.live), burnt: Object.keys(S.burnt), stats: S.stats });
  S.outN = [0, 0]; hash(); connect();
  return S;
}
const NBX = [1, -1, 0, 0, 1, 1, -1, -1], NBY = [0, 0, 1, -1, 1, -1, 1, -1];
// ===== END SIM =====
