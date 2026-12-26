// Battle simulation: no drawing, no DOM. u runs along the front, v is depth (blue home v=0, red home v=D).
const L = 420, D = 640, DT = 1 / 30, NC = 21, CW = 20;
const FOOT = 0, SPEAR = 1, BOW = 2, HORSE = 3, GUARD = 4;
const LINE = 0, ROUT = 1, DOWN = 2, LIMP = 3, GONE = 4, HOME = 5;
const CAP = 800;
function rngOf(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

function makeTerrain(seed) {
  const r = rngOf(seed * 7919 + 13), T = { hill: null, mud: null, wood: null, stream: null, bridge: null };
  const spots = [75, 210, 345]; for (let i = 2; i > 0; i--) { const j = (r() * (i + 1)) | 0; [spots[i], spots[j]] = [spots[j], spots[i]]; }
  const kinds = ['mud', 'wood', 'stream']; kinds.splice((r() * 3) | 0, 1); // hill always, two of the others
  T.hill = { u: spots[0] + (r() - .5) * 30, v: 320 + (r() - .5) * 110, r: 62 + r() * 14 };
  kinds.forEach((k, i) => {
    const u = spots[i + 1] + (r() - .5) * 30, v = 320 + (r() - .5) * 90;
    if (k === 'mud') T.mud = { u, v, ru: 50 + r() * 14, rv: 34 + r() * 12 };
    if (k === 'wood') T.wood = { u, v, ru: 44 + r() * 10, rv: 40 + r() * 12 };
    if (k === 'stream') {
      const side = u < 170 ? 0 : u > 250 ? 1 : (r() < .5 ? 0 : 1), toRed = r() < .5, pts = [];
      const e = side ? L + 60 : -60, s = side ? -1 : 1, reach = Math.abs(u - e) + 45, ve = toRed ? D + 140 : -140;
      pts.push([e, v - 14], [e + s * reach * .35, v + 9], [e + s * reach * .7, v - 8], [e + s * reach, v + (toRed ? 22 : -22)], [e + s * (reach + 26), (v * 2 + ve) / 3], [e + s * (reach + 6), (v + ve * 2) / 3], [e + s * (reach + 34), ve]);
      T.stream = pts; T.bridge = { u: e + s * reach * .56, v: v + 0 };
    }
  });
  const gw = (L + 80) / 5 | 0, gh = (D + 160) / 5 | 0, h = new Float32Array(gw * gh), kind = new Uint8Array(gw * gh);
  const nz = (x, y) => Math.sin(x * .11 + seed) * .5 + Math.sin(y * .13 + seed * 2) * .5;
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const u = x * 5 - 40 + 2.5, v = y * 5 - 80 + 2.5, i = y * gw + x, H = T.hill;
    const dh = Math.hypot(u - H.u, (v - H.v)) / H.r; h[i] = dh < 1 ? (1 - dh * dh) * (1 - dh * dh) : 0;
    const el = (o) => ((u - o.u) / o.ru) ** 2 + ((v - o.v) / o.rv) ** 2 + nz(u, v) * .22;
    if (T.mud && el(T.mud) < 1) kind[i] = 1;
    if (T.wood && el(T.wood) < 1) kind[i] = 2;
    if (T.stream) { let m = 1e9; for (let k = 0; k < T.stream.length - 1; k++) m = Math.min(m, segD(u, v, T.stream[k], T.stream[k + 1])); if (m < 8) kind[i] = 3; if (Math.abs(u - T.bridge.u) < 11 && kind[i] === 3) kind[i] = 0; }
  }
  T.h = h; T.kind = kind;
  T.idx = (u, v) => clamp((v + 80) / 5 | 0, 0, gh - 1) * gw + clamp((u + 40) / 5 | 0, 0, gw - 1);
  return T;
}
function segD(x, y, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); }

const TUNE = { pace: .5, redEdge: 1.04, deepR: 110, lost: .22, ledS: .85, shock: .05, tire: .0035, reserve: 52, soup: 9, lead: .3, tReserve: 105, tCrisis: 58, tClimax: 165 };

function makeSim(seed) {
  const R = rngOf(seed * 104729 + 7), T = makeTerrain(seed);
  const A = {}; for (const k of ['x', 'y', 'px', 'py', 'vx', 'vy', 'c', 'cap', 'br', 'pw', 'sg', 'hu', 'tm', 'cd', 'S', 'cx', 'cy', 'fl', 'tx', 'ty', 'rest', 'hit', 'ed', 'jit', 'back', 'wind', 'led']) A[k] = new Float32Array(CAP);
  for (const k of ['team', 'type', 'st', 'hp', 'fol', 'tg', 'res']) A[k] = new Uint8Array(CAP);
  const slot = new Float32Array(CAP);
  const { x, y, px, py, vx, vy, c, cap, br, pw, sg, hu, tm, cd, S, cx, cy, fl, tx, ty, rest, hit, ed, jit, back, wind, led, team, type, st, hp, fol, tg, res } = A;
  const sim = { seed, T, A, n: 0, t: 0, ev: [], over: 0, overT: 0, waves: [], arrows: [], marks: [], F: [1, -1], started: false, phase: 0, log: {}, why: '' };
  const duke = ['hrr', 'lstivý', 'paličák'][(R() * 3) | 0]; sim.duke = duke;
  const mkLord = (t) => ({ team: t, x: L / 2, y: t ? 440 : 200, px: 0, py: 0, vx: 0, vy: 0, dx: 0, dy: t ? -1 : 1, hp: 3, still: 0, planted: 0, breath: 0, moved: 9, alive: 1, hitT: 0, danger: 0, wave: 0, lead: 0, idle: 0 });
  const lords = sim.lords = [mkLord(0), mkLord(1)];
  const inp = sim.inp = { down: false, u: L / 2, v: 200 };
  const voice = [new Float32Array(NC).fill(1), new Float32Array(NC).fill(1)]; sim.voice = voice;
  const mv = sim.mv = [new Float32Array(NC), new Float32Array(NC)], cnt = sim.cnt = [new Float32Array(NC), new Float32Array(NC)], cc = sim.cc = [new Float32Array(NC), new Float32Array(NC)];
  const sm = sim.sm = [new Float32Array(NC), new Float32Array(NC)];
  const adv = sim.adv = [new Float32Array(NC), new Float32Array(NC)];
  const F = sim.F, front0 = 320 + (R() - .5) * 24; sim.front0 = front0;

  function add(t, ty_, u, v, cc0) { const i = sim.n++; x[i] = px[i] = u; y[i] = py[i] = v; team[i] = t; type[i] = ty_; c[i] = cc0 + (R() - .5) * .16; cap[i] = 1; hu[i] = u; hp[i] = ty_ === GUARD ? (t ? 5 : 3) : ty_ === HORSE ? 2 : 1; cd[i] = R() * 1.2; jit[i] = R(); st[i] = LINE; tx[i] = u; ty[i] = v; return i; }
  // --- armies
  const lay = sim.lay = [];
  for (let t = 0; t < 2; t++) {
    const f = F[t], hs = R() < .5 ? 0 : 1, f0 = front0 - f * 55, w = 350, u0 = hs ? 12 : L - 12 - w, files = 42;
    const spearAt = [0, 14, 28][(R() * 3) | 0], bowAt = 45 + R() * (w - 90) + u0;
    for (let i = 0; i < files; i++) for (let r = 0; r < 6; r++) { const sp = i >= spearAt && i < spearAt + 14; add(t, sp ? SPEAR : FOOT, u0 + (i + .5) * w / files + (R() - .5) * 6, f0 - f * (r * 8 + R() * 7 + Math.sin(i * .5 + t * 2 + seed) * 5), sp ? .5 : .68); }
    for (let i = 0; i < 40; i++) add(t, BOW, bowAt + ((i % 14) - 6.5) * 9 + (R() - .5) * 3, f0 - f * (82 + ((i / 14) | 0) * 10 + R() * 5), .6);
    const hc = hs ? L - 32 : 32; for (let i = 0; i < 24; i++) add(t, HORSE, hc + ((i % 4) - 1.5) * 12 + (R() - .5) * 5, f0 - f * (8 + ((i / 4) | 0) * 13 + (i % 2) * 6 + R() * 4), .75);
    const lo = lords[t]; lo.x = lo.px = L / 2; lo.y = lo.py = f0 - f * 68; const ng = t ? 13 : 7; for (let i = 0; i < ng; i++) { const a = i / ng * 6.283; const id = add(t, GUARD, lo.x + Math.cos(a) * 15, lo.y + Math.sin(a) * 13, .95); slot[id] = a; }
    lay.push({ hs, spear: u0 + (spearAt + 7) * w / files, bow: bowAt, horse: hc });
  }
  inp.u = lords[0].x; inp.v = lords[0].y;
  sim.start0 = [0, 0]; for (let i = 0; i < sim.n; i++) sim.start0[team[i]]++;

  // --- grids
  const G = 14, gw = Math.ceil((L + 60) / G), gh = Math.ceil((D + 120) / G), head = new Int16Array(gw * gh).fill(-1), next = new Int16Array(CAP);
  const cw = (L + 40) / CW, ch = (D + 80) / CW, nn = cw * ch;
  const mk = () => [new Float32Array(nn), new Float32Array(nn)];
  const den = sim.den = mk(), sumc = mk(), rou = mk(), bden = mk(), bc = mk(), brou = mk();
  const cell = (u, v) => clamp((v + 40) / CW | 0, 0, ch - 1) * cw + clamp((u + 20) / CW | 0, 0, cw - 1);
  const col = (u) => clamp(u / CW | 0, 0, NC - 1);
  sim.cw = cw; sim.ch = ch; sim.cell = cell; sim.col = col;
  let fieldT = 0; const cenX = [L / 2, L / 2], cenY = [200, 440], SX = [0, 0], SY = [0, 0], SN = [0, 0];

  function fields() {
    SX[0] = SX[1] = SY[0] = SY[1] = 0; SN[0] = SN[1] = 0;
    for (let t = 0; t < 2; t++) { den[t].fill(0); sumc[t].fill(0); rou[t].fill(0); mv[t].fill(0); cnt[t].fill(0); cc[t].fill(0); }
    for (let i = 0; i < sim.n; i++) {
      if (st[i] > ROUT) continue; const t = team[i], k = cell(x[i], y[i]);
      if (st[i] === ROUT) { rou[t][k]++; continue; }
      den[t][k]++; SX[t] += x[i]; SY[t] += y[i]; SN[t]++; sumc[t][k] += c[i]; if (type[i] < BOW && sg[i] <= 0) { const q = col(x[i]); mv[t][q] += y[i]; cnt[t][q]++; cc[t][q] += c[i]; }
    }
    for (let t = 0; t < 2; t++) {
      if (SN[t]) { cenX[t] = SX[t] / SN[t]; cenY[t] = SY[t] / SN[t]; }
      for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
        let d = 0, s = 0, r = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const X = i + a, Y = j + b; if (X < 0 || Y < 0 || X >= cw || Y >= ch) continue; const k = Y * cw + X, w = a && b ? .5 : a || b ? .75 : 1; d += den[t][k] * w; s += sumc[t][k] * w; r += rou[t][k] * w; }
        const k = j * cw + i; bden[t][k] = d; bc[t][k] = d ? s / d : .5; brou[t][k] = r / (d + r + 1);
      }
      const old = Float32Array.from(sm[t]); let last = front0 - F[t] * 40; for (let q = 0; q < NC; q++) if (cnt[t][q] > 1) { mv[t][q] /= cnt[t][q]; cc[t][q] /= cnt[t][q]; } else { mv[t][q] = NaN; }
      for (let q = 0; q < NC; q++) { let s = 0, w = 0; for (let a = -3; a < 4; a++) { const z = q + a; if (z < 0 || z >= NC || mv[t][z] !== mv[t][z]) continue; const g = cnt[t][z] / (1 + Math.abs(a)); s += mv[t][z] * g; w += g; } if (w) last = s / w; sm[t][q] = last; if (mv[t][q] !== mv[t][q]) mv[t][q] = last; adv[t][q] += (clamp((last - old[q]) * F[t] * 10, -12, 12) - adv[t][q]) * .15; if (sim.t < 5) adv[t][q] = 0; }
    }
  }
  function nearEnemy(i) { // coarse search for a target, cells of 20
    const e = 1 - team[i], ci = clamp((x[i] + 20) / CW | 0, 0, cw - 1), cj = clamp((y[i] + 40) / CW | 0, 0, ch - 1); let bd = 1e9; tg[i] = 0;
    const rad = sg[i] > 0 || type[i] === HORSE ? 5 : 3;
    for (let b = -rad; b <= rad; b++) for (let a = -rad; a <= rad; a++) { const X = ci + a, Y = cj + b; if (X < 0 || Y < 0 || X >= cw || Y >= ch) continue; const n = den[e][Y * cw + X]; if (n < 1) continue; const d = a * a + b * b - Math.min(n, 4) * .25; if (d < bd) { bd = d; tx[i] = X * CW - 10; ty[i] = Y * CW - 30; tg[i] = 1; } }
  }
  function fall(i, dx, dy, k) {
    if (st[i] === DOWN) return; st[i] = DOWN; tm[i] = 3 + R() * 6; vx[i] = dx * 60; vy[i] = dy * 60; sg[i] = 0; fol[i] = 0; sim.log['f' + team[i]] = (sim.log['f' + team[i]] || 0) + 1;
    sim.ev.push({ k: 'fall', x: x[i], y: y[i], team: team[i], type: type[i], h: k });
    const t = team[i]; near(x[i], y[i], 22, (j) => { if (team[j] === t && st[j] === LINE) { c[j] -= type[j] === GUARD ? 0 : .008 * TUNE.pace; } });
  }
  function rout(i) { st[i] = ROUT; sg[i] = 0; br[i] = 0; fol[i] = 0; tm[i] = 0; cap[i] *= .78; sim.log['r' + team[i]] = (sim.log['r' + team[i]] || 0) + 1; }
  function near(u, v, r, fn) { const a0 = clamp((u - r + 30) / G | 0, 0, gw - 1), a1 = clamp((u + r + 30) / G | 0, 0, gw - 1), b0 = clamp((v - r + 60) / G | 0, 0, gh - 1), b1 = clamp((v + r + 60) / G | 0, 0, gh - 1), r2 = r * r; for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) for (let j = head[b * gw + a]; j >= 0; j = next[j]) { const dx = x[j] - u, dy = y[j] - v; if (dx * dx + dy * dy < r2) fn(j, dx, dy); } }
  sim.near = near;
  const seeR = (lo) => { const k = T.idx(lo.x, lo.y); return 74 * (1 + .45 * T.h[k]) * (T.kind[k] === 2 ? .65 : 1); }; sim.seeR = seeR;

  function release(lo) { // surge of everybody who gathered breath here; horsemen in tow charge
    const t = lo.team, r = 95; let n = 0, m = 0, ch_ = 0;
    near(lo.x, lo.y, r, (i) => { if (team[i] !== t || st[i] !== LINE) return; if (type[i] < BOW && br[i] > .12) { pw[i] = Math.pow(br[i], 1.7) * (type[i] === SPEAR ? .7 : 1); sg[i] = 1.6 + 3.8 * br[i]; c[i] = Math.min(cap[i], c[i] + .34 * br[i]); m += br[i]; n++; wind[i] = 13; br[i] = 0; } });
    const sp = Math.hypot(lo.dx, lo.dy) || 1, dx = lo.moved < 1.2 ? lo.dx / sp : 0, dy = lo.moved < 1.2 ? lo.dy / sp : F[t];
    for (let i = 0; i < sim.n; i++) if (team[i] === t && type[i] === HORSE && st[i] === LINE && fol[i]) { fol[i] = 2; tm[i] = 2.7; tx[i] = dx; ty[i] = dy; ch_++; c[i] = Math.min(1, c[i] + .2); }
    lo.lead = n > 4 ? 1.8 + 3.8 * (m / n) : 0; lo.breath = 0; const pow = m / 40;
    if (n > 6 || ch_ > 3) sim.ev.push({ k: ch_ > 3 ? 'charge' : 'surge', x: lo.x, y: lo.y, team: t, n, p: clamp(pow, 0, 1), dx, dy });
    return n;
  }
  function topple(i, j, mul) { // i strikes j
    hit[j] = .18; if (R() >= mul) return; hp[j]--; const d = Math.hypot(x[j] - x[i], y[j] - y[i]) || 1; if (hp[j] <= 0 || hp[j] > 9) { hp[j] = 0; fall(j, (x[j] - x[i]) / d, (y[j] - y[i]) / d, mul > .3); if (sg[i] > 0) sg[i] += .22; }
  }
  const weak = (q) => clamp((.85 - q) * 1.7, .12, 1.1); // fresh men shrug a charge off, shaken men break
  function volley(t, u, v, spread, aimed) { for (let i = 0; i < sim.n; i++) if (team[i] === t && type[i] === BOW && st[i] === LINE && ed[i] > 13) { const a = R() * 6.283, r = Math.sqrt(R()) * spread, X = u + Math.cos(a) * r, Y = v + Math.sin(a) * r; if (Math.hypot(X - x[i], Y - y[i]) > 290) continue; sim.arrows.push({ x0: x[i], y0: y[i], x: X, y: Y, t: -R() * .35, d: .85 + R() * .2, team: t, aimed }); hit[i] = .3; } sim.ev.push({ k: 'volley', team: t, x: u, y: v }); }
  const bows = [{ cd: 3, aim: 0 }, { cd: 3.6, aim: 0 }];
  function archery(t) {
    const b = bows[t], f = F[t], me = lords[t], him = lords[1 - t]; b.cd -= DT; let bu = 0, bv = 0, n = 0;
    if (b.cd > 0 && !b.aim) return; for (let i = 0; i < sim.n; i++) if (team[i] === t && type[i] === BOW && st[i] === LINE) { bu += x[i]; bv += y[i]; n++; }
    if (n < 4) { b.cd = 3; b.aim = 0; return; } bu /= n; bv /= n; b.u = bu; b.v = bv;
    if (b.aim > 0) { b.aim -= DT; if (b.aim <= 0) { b.aim = 0; volley(t, b.tu, b.tv, 17, 1); b.cd = 3.2; } return; }
    // red archers hunt a standing banner; blue ones shoot where the banner points
    if (t === 1 && him.alive && (him.planted > .7 || him.idle > 2.2) && Math.hypot(him.x - bu, him.y - bv) < 285 && sim.t > 24 && (b.hunt = (b.hunt || 0) + 1) % 3) { b.aim = 1.9; b.tu = him.x; b.tv = him.y; sim.marks.push({ x: him.x, y: him.y, t: 2.7 }); sim.ev.push({ k: 'aim', x: him.x, y: him.y }); return; }
    let u = bu, v = NaN, sp = 44;
    if (Math.hypot(me.x - bu, me.y - bv) < 215) { sp = 24; let dx = 0, dy = f; if (t === 0 && me.moved < .8) { const q = Math.hypot(me.dx, me.dy) || 1; dx = me.dx / q; dy = me.dy / q; } for (let s = 14; s < 130; s += 10) { const X = me.x + dx * s, Y = me.y + dy * s; if (den[1 - t][cell(X, Y)] > 2.5) { u = X; v = Y + f * 8; break; } } if (him.alive && Math.hypot(u - him.x, v - him.y) < 40) { u = him.x; v = him.y; } }
    if (v !== v) { for (let s = 20; s < 200; s += 10) if (den[1 - t][cell(u, bv + f * s)] > 2.5) { v = bv + f * (s + 12); break; } sp = 44; }
    if (v !== v) { b.cd = 1; return; } b.last = { u, v }; volley(t, u, v, sp, 0); b.cd = sp < 30 ? 2.5 : 3.4;
  }
  function killLord(lo, why) {
    if (!lo.alive || sim.over) return; lo.alive = 0; sim.over = lo.team ? 1 : 2; sim.overT = 0; sim.why = why; sim.ev.push({ k: 'banner', x: lo.x, y: lo.y, team: lo.team }); sim.waves.push({ team: lo.team, x: lo.x, y: lo.y, r: 0 });
  }
  function moveLord(lo, tu, tv, spd) {
    const k = T.idx(lo.x, lo.y), kd = T.kind[k]; if (kd === 1 || kd === 3) spd *= .55; else if (kd === 2) spd *= .7;
    let en = 0, own = 0; near(lo.x, lo.y, 19, (j) => { if (st[j] !== LINE) return; if (team[j] !== lo.team) en++; else own++; }); spd /= 1 + en * .55; lo.en = en; lo.own = own;
    const dx = tu - lo.x, dy = tv - lo.y, d = Math.hypot(dx, dy); let wx = 0, wy = 0; if (d > 4) { const s = Math.min(spd, d * 5); wx = dx / d * s; wy = dy / d * s; }
    lo.vx += (wx - lo.vx) * .25; lo.vy += (wy - lo.vy) * .25; lo.x = clamp(lo.x + lo.vx * DT, 4, L - 4); lo.y = clamp(lo.y + lo.vy * DT, 10, D - 10);
    const sp = Math.hypot(lo.vx, lo.vy); if (sp > 14) { lo.dx += (lo.vx / sp - lo.dx) * .2; lo.dy += (lo.vy / sp - lo.dy) * .2; lo.moved = 0; lo.idle = 0; } else { lo.moved += DT; lo.idle += DT; } return d;
  }
  function lordHurt(lo) {
    let g = 0; for (let i = 0; i < sim.n; i++) if (type[i] === GUARD && team[i] === lo.team && st[i] === LINE) g++; lo.guards = g; lo.hitT -= DT; if (g === 0 && !lo.bare) { lo.bare = 1; sim.ev.push({ k: 'bare', x: lo.x, y: lo.y, team: lo.team }); }
    if (g < 3 && lo.hitT <= 0) { let n = 0; near(lo.x, lo.y, 15, (j) => { if (team[j] !== lo.team && st[j] === LINE && type[j] !== BOW) n++; }); if (n > g && R() < .4 * n * DT) { lo.hp--; lo.hitT = 1.1; sim.ev.push({ k: 'lordhit', x: lo.x, y: lo.y, team: lo.team }); if (lo.hp <= 0) killLord(lo, 'melee'); } }
  }
  function control(lo, down, tu, tv) { // shared by player and duke: ride, plant, gather, release
    let d = 0; const t = lo.team;
    if (down) d = moveLord(lo, tu, tv, t && lo.still < 0 ? 146 : 128); else if (lo.lead > 0) { let s = 0, su = 0, n = 0; near(lo.x, lo.y, 90, (j) => { if (team[j] === t && sg[j] > 0) { s += y[j]; su += x[j]; n++; } }); if (n > 4) moveLord(lo, lo.x * .7 + su / n * .3, s / n - F[t] * 6, 60); else moveLord(lo, lo.x, lo.y, 40); } else moveLord(lo, lo.x, lo.en ? lo.y - F[t] * 40 : lo.y, 40);
    lo.lead = Math.max(0, lo.lead - DT);
    const sp = Math.hypot(lo.vx, lo.vy);
    if (down && (d < 9 || sp < 5)) lo.still += DT; else lo.still = 0;
    const was = lo.planted; if (lo.still > .28) lo.planted += DT; else { if (was > 0) { release(lo); } lo.planted = 0; }
    if (!down && lo.wasDown && was <= 0) release(lo); lo.wasDown = down;
    const q = col(lo.x), V = voice[t]; for (let k = 0; k < NC; k++) V[k] = clamp(V[k] + (lo.planted && Math.abs(k - q) < 4 ? -DT / 8 : DT / 24), 0, 1);
    lo.voice = V[q]; if (lo.planted) lo.breath = Math.min(1, lo.breath + DT / 3.4 * (.25 + .75 * V[q])); else lo.breath = Math.max(0, lo.breath - DT);
    if (lo.planted && !was) sim.ev.push({ k: 'plant', x: lo.x, y: lo.y, team: t });
  }
  // --- duke's mind
  const ai = sim.ai = { st: 'wait', t: duke === 'hrr' ? 12 : 15, u: L / 2, v: 0, crisis: 0, reserve: 0, climax: 0, hc: 0, next: 0 };
  function weakest(t, not) { let b = -1, bs = 1e9; for (let q = 2; q < NC - 2; q++) { const s = cnt[t][q] / 12 + cc[t][q] * 1.6 + (cnt[t][q + 1] + cnt[t][q - 1]) / 24 - (not != null ? Math.min(Math.abs(q - not), 8) * .09 : 0) + R() * .3; if (s < bs) { bs = s; b = q; } } return b * CW + 10; }
  function dukeMind() {
    const lo = lords[1], me = lords[0]; ai.t -= DT; let down = false;
    const fr = sm[1][col(lo.x)];
    if (ai.st === 'wait') { if (ai.t <= 0) { const far = duke === 'paličák' && ai.last ? ai.last : weakest(0, duke === 'lstivý' || sim.t > TUNE.tCrisis ? col(me.x) : null);
        if (!ai.climax && ai.saved !== 1 && R() < .4) { let w = -1, ws = .3; for (let q = 1; q < NC - 1; q++) if (cc[1][q] < ws && cnt[1][q] > 2) { ws = cc[1][q]; w = q; } if (w >= 0) { ai.u = w * CW + 10; ai.saved = 1; } else ai.u = far; } else { ai.u = far; ai.saved = 0; }
        ai.last = duke === 'paličák' && R() < .7 ? ai.u : 0; ai.st = 'ride'; ai.t = 6; } }
    if (ai.climax && ai.st !== 'plant' && ai.st !== 'surge') { ai.u = me.x; if (ai.st === 'wait') { ai.st = 'ride'; ai.t = 6; } }
    const back = ai.climax ? 16 : 30, tv = clamp(sm[1][col(ai.u)] + back, 60, D - 40);
    if (ai.st === 'ride') { down = true; ai.v = tv; if (Math.hypot(lo.x - ai.u, lo.y - tv) < 12 || ai.t < 0) { ai.st = 'plant'; ai.t = duke === 'hrr' ? 2.6 + R() : 3.4 + R() * 1.4; if (ai.climax) ai.t *= .8; } }
    if (ai.st === 'plant') { down = true; ai.v += (tv - ai.v) * .05; if (ai.t <= 0) { ai.st = 'surge'; ai.t = 4.5; } }
    if (ai.st === 'surge') { if (ai.t <= 0) { ai.st = 'wait'; ai.t = ai.climax ? 1 : duke === 'hrr' ? 2.5 + R() * 2 : 4 + R() * 3; } }
    if (ai.st === 'wait' && !ai.climax) { down = true; ai.v = clamp(fr + 46, 80, D - 40); lo.still = -1; ai.u = lo.x; }
    let thr = 0, tu = 0; near(lo.x, lo.y, 46, (j) => { if (team[j] === 0 && st[j] === LINE) { thr++; tu += x[j]; } });
    const chased = me.moved < .4 && inp.down && Math.hypot(me.x - lo.x, me.y - lo.y) < 88; if ((thr > 3 || chased) && !ai.climax) { down = true; lo.still = -1; // he hides behind his thickest crowd, away from you
      let bs = -1e9, bq = 10; for (let q = 1; q < NC - 1; q++) { const g = cnt[1][q] + cnt[1][q - 1] + cnt[1][q + 1] + Math.min(120, Math.abs(q * CW + 10 - me.x)) * .16 - Math.abs(q * CW + 10 - lo.x) * .05; if (g > bs) { bs = g; bq = q; } }
      ai.u = bq * CW + 10; ai.v = clamp(sm[1][bq] + 48, 60, D - 24); if (ai.st !== 'wait') { ai.st = 'wait'; ai.t = 2; } if (!ai.fled) { ai.fled = 1; sim.ev.push({ k: 'flee', x: lo.x, y: lo.y }); } }
    control(lo, down, ai.u, ai.v);
    // horsemen on their own, together with the duke = two crises at once
    ai.hc -= DT; if (sim.t > TUNE.tCrisis && ai.hc <= 0 && (ai.st === 'plant' || ai.st === 'ride' || ai.crisis)) { let n = 0; const target = weakest(0, col(lo.x)); for (let i = 0; i < sim.n; i++) if (team[i] === 1 && type[i] === HORSE && st[i] === LINE && !(rest[i] > 0)) n++; if (n > 4) { ai.hu = target; ai.ht = 5; ai.hc = 34; if (!ai.crisis) { ai.crisis = 1; sim.phase = 1; sim.ev.push({ k: 'crisis', x: target, y: sm[1][col(target)] + 60 }); } else sim.ev.push({ k: 'redhorse', x: target, y: sm[1][col(target)] + 60 }); for (let i = 0; i < sim.n; i++) if (team[i] === 1 && type[i] === HORSE && st[i] === LINE) { fol[i] = 3; tm[i] = 4.2; } } }
    if (!ai.reserve && sim.t > TUNE.tReserve) { ai.reserve = 1; sim.phase = 2; const u = clamp(weakest(1), 70, L - 70); for (let i = 0; i < TUNE.reserve; i++) { const k = add(1, i % 14 < 5 ? SPEAR : FOOT, u + ((i % 14) - 6.5) * 9, D + 24 + ((i / 14) | 0) * 9, .9); res[k] = 1; } sim.ev.push({ k: 'reserve', x: u, y: D }); }
    if (!ai.climax && (sim.t > TUNE.tClimax || (sim.t > 125 && sim.alive[1] < .45))) { ai.climax = 1; sim.phase = 3; sim.ev.push({ k: 'climax', x: lo.x, y: lo.y }); }
  }
  sim.alive = [1, 1];

  sim.step = function () {
    const n0 = sim.n; for (let i = 0; i < n0; i++) { px[i] = x[i]; py[i] = y[i]; } for (const lo of lords) { lo.px = lo.x; lo.py = lo.y; }
    if (!sim.started) { sim.idleT = (sim.idleT || 0) + DT; return; }
    sim.t += DT;
    head.fill(-1); for (let i = 0; i < sim.n; i++) { if (st[i] >= DOWN) continue; const g = clamp((y[i] + 60) / G | 0, 0, gh - 1) * gw + clamp((x[i] + 30) / G | 0, 0, gw - 1); next[i] = head[g]; head[g] = i; }
    if ((fieldT -= DT) <= 0) { fieldT = .1; fields(); }
    if (!sim.over) { control(lords[0], inp.down, inp.u, inp.v); dukeMind(); lordHurt(lords[0]); lordHurt(lords[1]); archery(0); archery(1); }
    else { sim.overT += DT; for (const lo of lords) if (lo.alive) { lo.planted = 0; moveLord(lo, lo.x, lo.y, 0); } for (const w of sim.waves) { w.r += DT * 105; } }
    { const m = lords[0]; sim.deep = m.y > sm[1][col(m.x)] + 34 && m.y > front0 - 20; }
    const vis = lords.map((lo) => lo.alive ? seeR(lo) : 0), act = [0, 0];
    const n = sim.n;
    for (let i = 0; i < n; i++) { // strength
      if (st[i] !== LINE) { S[i] = .15; if (st[i] === HOME) act[team[i]] += .6; else if (st[i] === ROUT && cap[i] > .5) act[team[i]] += .3; continue; } const k = T.idx(x[i], y[i]), kd = T.kind[k], t = team[i], ty_ = type[i], l = cell(x[i], y[i]); act[t]++;
      let s = ty_ === SPEAR ? 1.02 + .2 * c[i] : ty_ === BOW ? .35 : ty_ === GUARD ? 1.7 : .55 + .75 * c[i]; s *= .8 + .035 * Math.min(bden[t][l], 14); if (t === 1) s *= TUNE.redEdge;
      if (sg[i] > 0) s *= 1 + (led[i] ? TUNE.ledS : .5) * pw[i]; else if (wind[i] > 0) s *= .93; else if (br[i] > .02) s *= .74; if (ty_ === HORSE && fol[i] >= 2) s = 3.2; if (kd === 1) s *= .82; if (kd === 3) s *= .6; if (back[i] > 0) s *= .65; S[i] = s;
    }
    for (let i = 0; i < n; i++) {
      const sti = st[i]; if (sti === GONE) continue; if (sti === HOME) { px[i] = x[i]; py[i] = y[i]; if (!sim.over && (tm[i] -= DT) <= 0) { st[i] = LINE; c[i] = cap[i] * .72; hu[i] = clamp(hu[i] + (R() - .5) * 40, 10, L - 10); x[i] = px[i] = hu[i]; y[i] = py[i] = team[i] ? D + 28 : -28; res[i] = 1; } continue; } const t = team[i], f = F[t], ty_ = type[i], lo = lords[t];
      hit[i] = Math.max(0, hit[i] - DT);
      if (sti === DOWN) { x[i] += vx[i] * DT; y[i] += vy[i] * DT; vx[i] *= .82; vy[i] *= .82; tm[i] -= DT; if (tm[i] <= 0) { st[i] = LIMP; sim.ev.push({ k: 'litter', x: x[i], y: y[i], team: t, type: ty_ }); } continue; }
      if (sti === LIMP) { vx[i] = Math.sin(sim.t * 1.5 + i) * 5; vy[i] = -f * 17; x[i] = clamp(x[i] + vx[i] * DT, 0, L); y[i] += vy[i] * DT; if (y[i] < -34 || y[i] > D + 34) st[i] = GONE; continue; }
      const kI = T.idx(x[i], y[i]), kd = T.kind[kI], ci = cell(x[i], y[i]);
      // neighbours: separation, nearest enemy, enemies at the back
      const gx = clamp((x[i] + 30) / G | 0, 0, gw - 1), gy = clamp((y[i] + 60) / G | 0, 0, gh - 1); let mx = 0, my = 0, bd = 400, be = -1, bk = 0, nf = 0;
      const rf = ty_ === HORSE ? 9.5 : sti === ROUT ? 4.5 : br[i] > .05 ? 6.3 : 7.7;
      for (let b = gy - 1; b < gy + 2; b++) { if (b < 0 || b >= gh) continue; for (let a = gx - 1; a < gx + 2; a++) { if (a < 0 || a >= gw) continue; for (let j = head[b * gw + a]; j >= 0; j = next[j]) {
        if (j === i) continue; let dx = x[i] - x[j], dy = y[i] - y[j], d2 = dx * dx + dy * dy; if (d2 > 196) continue;
        if (team[j] === t) { nf++; const r = st[j] === ROUT ? 4.5 : type[j] === HORSE ? Math.max(rf, 9) : rf; if (d2 < r * r) { const d = Math.sqrt(d2) || .01, o = (r - d) * .3 / d; mx += dx * o + (d2 < .01 ? (R() - .5) : 0); my += dy * o; } }
        else { if (st[j] === ROUT) { if (sti === LINE && d2 < bd * .4) { } continue; } if (d2 < bd) { bd = d2; be = j; } if (-dy * f < -6) bk++; const r = 10.6; if (d2 < r * r) { const d = Math.sqrt(d2) || .01, a2 = S[i] * S[i], b2 = S[j] * S[j], o = (r - d) * .85 * b2 / (a2 + b2) / d; mx += dx * o * .55; my += dy * o; } }
      } } }
      ed[i] = Math.sqrt(bd); back[i] = bk ? Math.min(1, back[i] + DT * 3) : Math.max(0, back[i] - DT * 1.2);
      let wx = 0, wy = 0; const slow = (kd === 1 ? .55 : kd === 3 ? .45 : kd === 2 ? .75 : 1) * (ty_ === HORSE && kd ? .65 : 1);
      if (sti === ROUT) {
        wy = -f * 62; wx = Math.sin(i * 2.4 + sim.t * 2) * 16 + (hu[i] < L / 2 ? -6 : 6); c[i] = Math.max(0, c[i]);
        const dl = Math.hypot(x[i] - lo.x, y[i] - lo.y); if (!sim.over && lo.alive && dl < 46 && cap[i] > .34 && lo.voice > .12 && R() < 1.7 * lo.voice * DT * (t ? .6 : 1)) { st[i] = LINE; c[i] = Math.min(cap[i], .42); sg[i] = lo.moved < .5 ? 1.2 : 0; pw[i] = .2; if (!(sim.log.rl = (sim.log.rl || 0) + 1, 0)) sim.ev.push({ k: 'rally', x: x[i], y: y[i], team: t }); }
        if (y[i] < -34 || y[i] > D + 34) { if (cap[i] > .5 && !sim.over) { st[i] = HOME; tm[i] = TUNE.soup + R() * 6; } else st[i] = GONE; continue; }
      } else {
        const engaged = be >= 0 && bd < 13.5 * 13.5, dl = Math.hypot(x[i] - lo.x, y[i] - lo.y), sees = dl < vis[t] ? 1 - dl / vis[t] * .7 : 0;
        // --- courage
        const pl = lo.planted > 0; let dc = .45 * (bc[t][ci] - c[i]) - brou[t][ci] * (ty_ === GUARD ? 0 : .06 + 1.3 * Math.max(0, .5 - c[i]));
        if (engaged) dc -= .006; dc -= .0022; if (back[i] > 0) dc -= .1 * TUNE.pace * back[i] * (sg[i] > 0 ? .1 : 1); if (nf < 2 && engaged && sg[i] <= 0) dc -= .06;
        if (sees > 0) { const up = sees * (pl ? .035 + .1 * Math.min(1, lo.planted / 2) : .035) * (.1 + .9 * lo.voice); dc += up; if (c[i] < .45) cap[i] -= up * .3 * DT; } if (bden[1 - t][ci] < 1.2 && !engaged && brou[1 - t][ci] > .1) dc += .08;
        dc += adv[t][col(x[i])] * .0016;
        if (sg[i] > 0) dc = Math.max(dc, 0) + .02; c[i] = clamp(c[i] + dc * DT, 0, cap[i]); cap[i] = Math.max(.3, cap[i] - (engaged ? TUNE.tire : .0004) * DT);
        if (c[i] < (ty_ === SPEAR ? .035 : ty_ === GUARD ? -1 : .13) && !(sg[i] > 0) && R() < 3 * DT) { rout(i); continue; }
        // --- wish
        if (ty_ === GUARD) { const a = slot[i], r = (lo.planted ? 13 : 15) + (t && i & 1 ? 9 : 0); const gx_ = lo.x + Math.cos(a) * r, gy_ = lo.y + Math.sin(a) * r * .9; wx = (gx_ - x[i]) * 7; wy = (gy_ - y[i]) * 7; if (engaged) { wx *= .8; wy *= .8; } const s = Math.hypot(wx, wy); if (s > 140) { wx *= 140 / s; wy *= 140 / s; } }
        else if (ty_ === HORSE) {
          rest[i] = Math.max(0, rest[i] - DT);
          if (fol[i] === 0 && t === 0 && rest[i] <= 0 && inp.down && dl < 46 && lo.moved < .3 && !sim.over) { fol[i] = 1; sim.log.horse = 1; }
          if (fol[i] === 1) { const row = 1 + ((jit[i] * 5) | 0), side = ((i % 5) - 2) * 5.5 * (row * .45 + .5), q = Math.hypot(lo.dx, lo.dy) || 1, ax = lo.dx / q, ay = lo.dy / q; const X = lo.x - ax * (8 + row * 11) - ay * side, Y = lo.y - ay * (8 + row * 11) + ax * side; wx = (X - x[i]) * 4; wy = (Y - y[i]) * 4; const s = Math.hypot(wx, wy); if (s > 135) { wx *= 135 / s; wy *= 135 / s; } if (dl > 170) fol[i] = 0; }
          else if (fol[i] === 2 || fol[i] === 3) {
            tm[i] -= DT; let ax = tx[i], ay = ty[i]; if (fol[i] === 3) { const X = ai.hu + ((i % 4) - 1.5) * 9, Y = sm[0][col(ai.hu)] - 70; const go = Math.abs(x[i] - X) < 26 || y[i] < Y + 40; if (go) { ax = (X - x[i]) * .01; ay = -1; } else { ax = Math.sign(X - x[i]); ay = clamp((sm[1][col(ai.hu)] + 62 - y[i]) / 30, -1, 1); tm[i] += DT * .6; } }
            else if (inp.down && t === 0 && dl < 130 && lo.moved < .3) { ax = lo.dx; ay = lo.dy; }
            const q = Math.hypot(ax, ay) || 1; wx = ax / q * 148; wy = ay / q * 148;
            if (engaged && Math.abs(ay) + Math.abs(ax) > 0) { const e = be, vv = Math.hypot(vx[i], vy[i]), front = (vy[i] * F[team[e]]) < -vv * .5; if (type[e] === SPEAR && front && c[e] > .2 && sg[e] <= 0) { if (R() < 5 * DT) { topple(e, i, .8); } tm[i] -= DT * 3; wx *= .15; wy *= .15; } else if (vv > 40 && (cd[i] -= DT * 8) <= 0) { cd[i] = 1; { const wk = weak(c[e]); topple(i, e, (front ? .3 : .5) * (.3 + .7 * wk)); c[e] -= .13 * TUNE.pace * wk; near(x[e], y[e], 20, (j) => { if (team[j] !== t) c[j] -= TUNE.pace * (front ? .02 : .05) * weak(c[j]); }); } sim.ev.push({ k: 'ram', x: x[e], y: y[e] }); tm[i] -= .1; } }
            if (tm[i] <= 0) { fol[i] = 0; rest[i] = 11; }
          } else { const hh = clamp(sm[t][col(hu[i])], cenY[t] - 70, cenY[t] + 70) - f * (26 + ((i * 7) % 5) * 9); wx = clamp((hu[i] - x[i]) * 2, -70, 70); wy = clamp((hh - y[i]) * 2, -70, 70); if (engaged) { wx = (x[be] - x[i]) * 1.5; wy = (y[be] - y[i]) * 1.5; } }
        }
        else if (ty_ === BOW) { const hh = sm[t][col(hu[i])] - f * (78 + ((i * 5) % 3) * 10); wx = clamp((hu[i] - x[i]) * 1.5, -26, 26); wy = clamp((hh - y[i]) * .8, -28, 28); if (engaged) { wx = -(x[be] - x[i]) * 2; wy = -f * 30; c[i] -= .12 * DT; } }
        else {
          const lead = lo.alive && (t ? 0 : inp.down) && sg[i] > 0 && dl < 125; led[i] = (lead || (t && dl < 80)) && lo.moved < .6 ? 1 : 0;
          sg[i] = Math.max(0, sg[i] - DT * (led[i] ? .55 : 1)); const run = sg[i] > 0; if (!run) wind[i] = Math.max(0, wind[i] - DT);
          if (pl && dl < 64 * (vis[t] / 74) && !run) { // gather breath around the banner
            br[i] = Math.min(1, br[i] + DT / 3.2 * (wind[i] > 0 ? .4 : 1) * (.25 + .75 * lo.voice) * (1.15 - dl / 170)); const X = lo.x + (x[i] - lo.x) * .25, Y = lo.y + f * 17; wx = (X - x[i]) * 1.1; wy = (Y - y[i]) * .9; const s = Math.hypot(wx, wy), m = engaged ? 9 : 38; if (s > m) { wx *= m / s; wy *= m / s; }
          } else {
            br[i] = Math.max(0, br[i] - DT * .5);
            if (!lead && (i + (sim.t * 30 | 0)) % 9 === 0) nearEnemy(i);
            if (lead) { const q = Math.hypot(lo.dx, lo.dy) || 1, X = lo.x + lo.dx / q * 26 * (lo.moved < .4 ? 1 : 0) + (x[i] - lo.x) * .5, Y = lo.y + lo.dy / q * 26 + (y[i] - lo.y) * .5; wx = (X - x[i]) * 3; wy = (Y - y[i]) * 3; const s = Math.hypot(wx, wy); if (s > 66) { wx *= 66 / s; wy *= 66 / s; } if (engaged) { wx = wx * .7 + (x[be] - x[i]); wy = wy * .7 + (y[be] - y[i]); } }
            else if (engaged) { const d = ed[i] || 1, s = run ? 32 : 5 + 5 * c[i]; wx = (x[be] - x[i]) / d * s * .7; wy = (y[be] - y[i]) / d * s; if (run) wy += f * 14; else { wx += clamp((hu[i] - x[i]) * .08, -4, 4); } }
            else if (run) { if (tg[i]) { const a = tx[i] - x[i], b = ty[i] - y[i], d = Math.hypot(a, b) || 1; wx = a / d * 56; wy = b / d * 56; } else wy = f * 56; }
            else {
              const lead2 = !t && lo.alive && inp.down && dl < 34 && lo.moved < .3; // men he passes take a few steps with him
              const ahead = (y[i] - sm[t][col(x[i])]) * f, eg = tg[i] ? (ty[i] - y[i]) * f : 99; const w0 = sim.t < 6 ? 42 : 24;
              const deep = t && lords[0].alive && !sim.over && sim.deep && Math.hypot(lords[0].x - x[i], lords[0].y - y[i]) < TUNE.deepR;
              if (deep) { const a = lords[0].x - x[i], b = lords[0].y - y[i], d = Math.hypot(a, b) || 1; wx = a / d * 40; wy = b / d * 40; } // a banner far behind our line: everybody wants it
              else if (lead2) { wx = lo.vx * .4; wy = lo.vy * .4; }
              else if (tg[i] && eg < 12 && c[i] > .4) { const a = tx[i] - x[i], b = ty[i] - y[i], d = Math.hypot(a, b) || 1; wx = a / d * 30; wy = b / d * 30; } // nobody in front: turn on their flank
              else if (!tg[i] && sim.t > 6 && !res[i]) { // the enemy is elsewhere: wheel towards where he is thickest
                const a = (hu[i] - x[i]) * .7 + (cenX[1 - t] - x[i]) * .3, b = cenY[1 - t] - y[i], d = Math.hypot(a, b) || 1, fwd = b * f > 0; const s = fwd && ahead > 34 ? 4 : 24; wx = a / d * s; wy = b / d * s; }
              else { wy = f * w0 * (ahead > 34 ? 0 : 1) * (.4 + .6 * c[i]); wx = clamp((hu[i] - x[i]) * .25, -9, 9); }
              if (res[i]) { if ((sm[t][col(x[i])] - y[i]) * f > 34) { wx = clamp(hu[i] - x[i], -12, 12); wy = f * 42; } else res[i] = 0; }
            }
          }
          if (run) { const q = Math.hypot(wx, wy); if (q > 0 && q < 20 && !engaged) { wx *= 1.4; wy *= 1.4; } }
        }
        // --- blow
        if (engaged && ty_ !== BOW) { cd[i] -= DT; if (cd[i] <= 0) { cd[i] = .8 + R() * .7; const e = be, side = back[e] > .3; topple(i, e, TUNE.pace * (.0042 + .0075 * c[i]) * (sg[i] > 0 ? 1 + (led[i] ? 5 : 2.5) * pw[i] * weak(c[e]) : 1) * (side ? 3 : 1) * (ty_ === GUARD ? 2.4 : 1) * (type[e] === BOW ? 3 : 1) * (type[e] === SPEAR && !side ? .75 : 1)); hit[i] = Math.max(hit[i], .28); sim.hits = (sim.hits || 0) + 1; if (side) c[e] -= .03 * TUNE.pace; if (sg[i] > 0) { const sh = TUNE.pace * (led[i] ? TUNE.shock : .02) * pw[i]; near(x[e], y[e], 13, (j) => { if (team[j] !== t) c[j] -= sh * weak(c[j]); }); sim.ev.push({ k: 'hit', x: x[e], y: y[e] }); } } }
      }
      vx[i] += (wx * slow - vx[i]) * .22; vy[i] += (wy * slow - vy[i]) * .22;
      const m = Math.hypot(mx, my), mm = 2.4; if (m > mm) { mx *= mm / m; my *= mm / m; } cx[i] = mx; cy[i] = my;
    }
    for (let i = 0; i < n; i++) if (st[i] < DOWN) { x[i] = clamp(x[i] + vx[i] * DT + cx[i], 2, L - 2); y[i] += vy[i] * DT + cy[i]; if (st[i] === LINE && !res[i]) y[i] = clamp(y[i], 6, D - 6); }
    // --- arrows
    for (let k = sim.arrows.length - 1; k >= 0; k--) { const a = sim.arrows[k]; a.t += DT; if (a.t < a.d) continue; sim.arrows.splice(k, 1); const kd = T.kind[T.idx(a.x, a.y)], e = 1 - a.team, lo = lords[e]; sim.ev.push({ k: 'arrow', x: a.x, y: a.y }); if (kd === 2 && R() < .7) continue;
      if (lo.alive && !sim.over && Math.hypot(a.x - lo.x, a.y - lo.y) < 7 && lo.guards < 2) { if (lo.hitT <= 0 && R() < .6) { lo.hp--; lo.hitT = 1.2; sim.ev.push({ k: 'lordhit', x: lo.x, y: lo.y, team: e }); if (lo.hp <= 0) killLord(lo, 'arrow'); } continue; }
      let b = -1, bd = 49; near(a.x, a.y, 14, (j, dx, dy) => { if (team[j] !== e || st[j] !== LINE) return; c[j] -= .004; const d = dx * dx + dy * dy; if (d < bd) { bd = d; b = j; } }); if (b >= 0) { hit[b] = .2; if (R() < (type[b] === GUARD ? .3 : .085)) { hp[b]--; if (hp[b] <= 0 || hp[b] > 9) { hp[b] = 0; fall(b, (R() - .5), -F[e] * .4, 0); } } } }
    for (let k = sim.marks.length - 1; k >= 0; k--) if ((sim.marks[k].t -= DT) <= 0) sim.marks.splice(k, 1);
    for (const w of sim.waves) for (let i = 0; i < n; i++) if (team[i] === w.team && st[i] === LINE && Math.hypot(x[i] - w.x, y[i] - w.y) < w.r + jit[i] * 24 && R() < .4) { rout(i); }
    for (let t = 0; t < 2; t++) sim.alive[t] = act[t] / sim.start0[t];
    if (!sim.over) { if (sim.alive[1] < TUNE.lost) killLord(lords[1], 'army'); else if (sim.alive[0] < TUNE.lost) killLord(lords[0], 'army'); }
  };
  fields();
  return sim;
}
if (typeof module !== 'undefined') module.exports = { makeSim, makeTerrain, TUNE, L, D, DT, NC };
