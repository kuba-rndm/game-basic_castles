// ===== VIEW: reads the sim, sends commands =====
const $ = id => document.getElementById(id), cv = $('c'), ctx = cv.getContext('2d', { alpha: false });
const calm = matchMedia('(prefers-reduced-motion:reduce)');
let S, W = 0, H = 0, scale = 1, dpr = 1, wc, g, bg, dec, dg, big = null, statics = [], paused = false, alpha = 0, clock = 0, seedNow = 1, shake = 0, shx = 0, shy = 0, slow = 1, seen = {}, runs = 0;
let P = [], says = [], rub = [], fxT = 0, smokeT = 0, msgT = 0, endShown = false, stopT = 0;
const SP = {};
function sprites() {
  buildAtlas(); buildAnimals();
  Object.assign(SP, { tower: towerSprite(), stump: stumpSprite(), pillO: pillarSprite(true), pillI: pillarSprite(false), keepA: keepTower(44, C.slate), keepB: keepTower(58, C.slate), bell: bellSprite(), flags: [0, 1, 2].map(k => flagSprite(k, C.blue)), red: flagSprite(9, C.red), blueF: flagSprite(9, C.blue), rub: rubbleSprites() });
  const sil = src => { const c = mkCanvas(src.width, src.height), q = c.getContext('2d'); q.drawImage(src, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#2a1c40'; q.fillRect(0, 0, c.width, c.height); return c; };
  SP.towerSil = sil(SP.tower.cv); SP.sil = sil;
}
function measure() {
  dpr = Math.min(2, window.devicePixelRatio || 1); const w = Math.max(200, innerWidth), h = Math.max(200, innerHeight), o = w > h * 1.05 ? 'L' : 'P', mw = o === 'P' ? 250 : 560, mh = o === 'P' ? 440 : 384;
  let s = Math.min(w / mw, h / mh); const cap = o === 'P' ? 2.5 : 4; s = Math.min(s, cap); const snapped = Math.floor(s * dpr) / dpr; if (snapped >= s * 0.8) s = snapped; s = Math.max(0.6, s);
  return { w, h, o, s, W: Math.ceil(w / s), H: Math.ceil(h / s) };
}
function layout(m) {
  scale = m.s; W = m.W; H = m.H; cv.width = Math.round(m.w * dpr); cv.height = Math.round(m.h * dpr);
  wc = mkCanvas(W, H); g = wc.getContext('2d', { alpha: false }); g.imageSmoothingEnabled = false; const f = scale * dpr; big = Math.abs(f - Math.round(f)) > 0.01 ? mkCanvas(W * Math.ceil(f), H * Math.ceil(f)) : null;
}
function buildStatics() {
  const M = S.map, w = paintWorld(M, S.seed); bg = w.cv; dec = mkCanvas(W, H); dg = dec.getContext('2d'); rub = []; statics = [];
  const bgx = bg.getContext('2d'), put = (sp, x, y, o) => statics.push({ y, sp, x: Math.round(x), ...o }), r = rngOf(S.seed + 77);
  const shadowOf = (sp, x, y, k = 0.75) => { const c = SP.sil(sp.cv); bgx.save(); bgx.globalAlpha = 0.3; bgx.imageSmoothingEnabled = false; bgx.setTransform(0.5, 0.5, -k, -k * 0.42, x, y); bgx.drawImage(c, -sp.ax, -sp.ay); bgx.restore(); };
  // keep towers beside the hall
  const R = M.rooms[6]; const kl = R.x - 22, kr = R.x + R.w + 22; for (const [sp, x, y] of [[SP.keepA, kl, R.y + R.h - 2], [SP.keepB, kr, R.y + R.h + 4]]) { shadowOf(sp, x, y, 0.6); put(sp, x, y); statics.push({ y: y + 0.5, flag: 1, x: x - 3, dy: sp.top + 24 }); }
  // trees outside
  const ts = [], P0 = M.orient === 'P', ok = (x, y, d) => { if (x < 6 || x > W - 6 || y < 24 || y > H + 6) return false; if (y > M.oy - 6 && x > M.ox - 16 && x < M.ox + M.cw + 16 && (y < M.rooms[5].y + 8 || (x > M.rooms[5].x - 26 && x < M.rooms[5].x + M.rooms[5].w + 26))) return false; if (y < M.oy + 10) for (const q of [M.gates[0], M.gates[1]]) if (Math.abs(x - q.cx) < (P0 ? 34 : 110) && y > M.oy - 70 || Math.abs(x - q.cx) < 26) return false; if (!P0 && Math.hypot((x - (M.ox - 92)) / 76, (y - M.oy - 150) / 48) < 1) return false; if (!P0 && x > M.ox + M.cw + 18 && x < M.ox + M.cw + 152 && y > M.oy + 30 && y < M.oy + 144) return false; return ts.every(t => Math.hypot(t[0] - x, (t[1] - y) * 1.5) > d); };
  for (let k = 0; k < 700 && ts.length < (P0 ? 26 : 64); k++) { const x = r() * W, y = r() * (H + 10), n = vnoise(x / 60, y / 60, S.seed + 3); if (n < 0.44 || ((P0 ? y < M.oy - 92 && y > 34 && Math.abs(x - W / 2) < W / 2 - 16 : y < M.oy + 46 && y > 14 && (x < M.ox - 14 || x > M.ox + M.cw + 14)) && r() < 0.93)) continue; if (ok(x, y, 11)) ts.push([x, y, n]); }
  for (const [x, y, n] of ts) { const kind = n > 0.72 ? 'pine' : r() < 0.42 ? 'gold' : 'leaf', key = kind + ((r() * 4) | 0); SP[key] = SP[key] || treeSprite(kind, 1 + +key.slice(-1)); shadowOf(SP[key], x, y, 0.62); put(SP[key], x, y); }
  if (!P0) { const cs = [[M.ox + M.cw + 44, M.oy + 186, 0], [M.ox + M.cw + 100, M.oy + 172, 1], [M.ox - 128, M.oy + 82, 1], [M.ox - 74, M.oy + 74, 0], [M.ox + M.cw + 128, M.oy + 226, 0]]; for (const [x, y, s] of cs) if (x > 24 && x < W - 24 && y < H - 4) { SP['cot' + s] = SP['cot' + s] || cottageSprite(s); shadowOf(SP['cot' + s], x, y, 0.6); statics = statics.filter(t => !(t.sp && Math.abs(t.x - x) < 26 && Math.abs(t.y - y) < 20 && t.sp !== SP.keepA && t.sp !== SP.keepB)); put(SP['cot' + s], x, y); if (s) statics.push({ y, smoke: 1, x: x - 7, dy: 32 }); } }
  // buildings in the yards
  SP.b = {}; for (const b of Object.values(M.build)) if (b.k !== 'cellar') { const sp = buildingSprite(b); SP.b[b.k] = { ...sp, burnt: null }; statics.push({ y: b.y + b.h - 0.5, b: b.k, sp: SP.b[b.k], x: b.x }); }
  { const T = M.build.table; statics.push({ y: T.y - 1, host: 1, x: Math.round(T.cx) }); }
  for (const q of S.gates) { if (q.hor) { const sp = q.a === 0 ? SP.pillO : SP.pillI; put(sp, q.x - 3, q.y + q.h); put(sp, q.x + q.w + 3, q.y + q.h); } else { put(SP.pillI, q.cx, q.y + 1); put(SP.pillI, q.cx, q.y + q.h + 6); } statics.push({ y: q.hor ? q.y + q.h - 1 : q.y + q.h - 2, gate: q.i }); }
  for (const t of S.towers) { statics.push({ y: t.y + 2, tower: t.i }); if (t.fall && t.fall.done >= 10) scatter(t, t.fall.ang); }
}
function scatter(t, ang) { // rubble pieces follow the sim's rubble map
  const r = rngOf(t.i * 9 + 5); for (let k = 0; k < 120; k++) { const u = 6 + r() * (BAL.towerLen - 4), v = (r() + r() - 1) * (BAL.towerW / 2 + 3), x = t.x + Math.cos(ang) * u - Math.sin(ang) * v, y = t.y + Math.sin(ang) * u + Math.cos(ang) * v; rub.push({ x, y, s: (r() * 10) | 0, th: 2 + r() * 12, l: r() * 3, c: S.cellAt(x, y) }); }
  rub.sort((a, b) => a.y - b.y);
}
function start(seed) {
  seedNow = seed; const m = measure(); layout(m); S = createSim(seed, m.o, m.W, m.H); P = []; says = []; endShown = false; hint = null; ptr = null; aim = null; buildStatics(); $('end').hidden = true; $('end').classList.remove('on');
  for (let k = 0; k < 40; k++) { S.step(); S.ev.length = 0; }
}
function play() { SND.init(); SND.play('tick'); $('title').hidden = true; S.play(); clock = 0; lastSay = -9; hq = {}; hint = null; runs++; }

// ---------- effects ----------
const red = () => calm.matches;
function part(o) { if (P.length > 700) P.shift(); P.push(Object.assign({ z: 0, vx: 0, vy: 0, vz: 0, t: 0, L: 0.6, s: 2, gr: 0, dr: 0.94 }, o)); }
const DUST = ['#e6d3b4', '#cfb597', '#b39a84', '#f3e6cc'], CHIP = ['#cd9660', '#a7704f', '#80524a', '#e8bd82'], STONE = ['#ebdfcf', '#9a90b0', '#c2b7bb', '#6a618a'];
const rn = (a, b) => a + Math.random() * (b - a), any = a => a[(Math.random() * a.length) | 0];
function dust(x, y, n, sp = 30, s = 4, up = 10) { for (let i = 0; i < n; i++) { const a = rn(0, 6.28), v = rn(0.2, 1) * sp; part({ x: x + rn(-3, 3), y: y + rn(-2, 2), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, vz: rn(0, up), L: rn(0.4, 1.1), s: rn(2, s), c: any(DUST), dust: 1, dr: 0.9 }); } }
function chips(x, y, n, col, sp = 60) { for (let i = 0; i < n; i++) { const a = rn(0, 6.28), v = rn(0.3, 1) * sp; part({ x, y, z: rn(2, 12), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, vz: rn(30, 110), gr: 260, L: rn(0.6, 1.3), s: rn(1, 3.4), c: any(col), dr: 0.985, stay: Math.random() < 0.5 }); } }
const kick = v => { if (!red()) shake = Math.max(shake, v); };
let lastSay = 0; function speak(x, y, text, o) { if (o.red && clock - lastSay < 2.6) return; if (o.red) lastSay = clock; says = says.filter(s => Math.abs(s.y - y) > 26 || Math.abs(s.x - x) > 120); if (says.length > 1) says.shift(); says.push({ x, y, text, t: 0, L: 1.9 + text.length * 0.04, ...o }); }
function message(t, bad) { const m = $('msg'); m.textContent = t; m.className = 'on' + (bad ? ' bad' : ''); msgT = 3.4; }
const litter = ['#cd9660', '#a3b0c8', '#80524a', '#d3deea'];
function events() {
  for (const e of S.ev) {
    switch (e.k) {
      case 'release': SND.play('release'); break;
      case 'raise': SND.play('raise'); dust(e.x, e.y + 4, 4, 14, 3); break;
      case 'pour': if (e.n > 5) { SND.play('pour'); dust(e.x, e.y, 10, 30, 4); } break;
      case 'slam': { const q = S.gates[e.g]; SND.play('slam'); kick(e.men ? 4 : 2.5); stopT = red() ? 0 : e.men > 3 ? 0.05 : 0.02; for (let i = 0; i < 22; i++) { const u = rn(-1, 1); q.hor ? part({ x: q.cx + u * 14, y: q.y + q.h, vx: u * 46, vy: rn(6, 30), vz: rn(0, 10), L: rn(0.4, 0.9), s: rn(2, 5), c: any(DUST), dust: 1, dr: 0.88 }) : part({ x: q.cx, y: q.cy + u * 14, vx: rn(-34, 34), vy: u * 24, vz: rn(0, 12), L: rn(0.4, 0.9), s: rn(2, 5), c: any(DUST), dust: 1, dr: 0.88 }); } break; }
      case 'trap': SND.play('trap'); if (e.n > 30) speak(e.x, e.y2 - 6, any(['Hej! Kdo to zavřel?', 'My ještě nejsme všichni!', 'To je past, že jo.', 'Tady to vypadalo větší.']), { red: 1 }); break;
      case 'clean': SND.play('clean'); if (e.n > 18) { const R = S.map.rooms[e.y]; speak(R.cx, R.cy, any(['A kdy bude ta večeře?', 'Aspoň si sedneme.', 'Já jsem tu jen s ním.', 'Dá se tu někde umýt?']), { red: 1 }); } break;
      case 'wedge': SND.play('wedge'); kick(3); chips(e.x, e.y, 8, CHIP); if (!seen.wedge) { seen.wedge = 1; setHint('gate', e.g, 'Pozdě, jsou v ní nacpaní. Ťukej, dokud nedopadne.', 3.5, 'wedge2'); } break;
      case 'beamhit': SND.play('beamhit'); kick(3.5); chips(e.x, e.y + 4, 14, CHIP, 70); break;
      case 'beamset': SND.play('beamset'); speak(e.x, e.y - 8, 'Trám sedí!', { red: 1 }); if (!seen.beamset) { seen.beamset = 1; setHint('gate', e.g, 'V bráně je trám. Třikrát ťukni a přeraz ho.', 4, 'beam2'); } break;
      case 'burst': { SND.play('burst'); kick(7); const q = S.gates[e.g]; chips(e.x, e.y, 46, CHIP, 110); dust(e.x, e.y, 26, 60, 6, 30); for (let i = 0; i < 9; i++) { dg.save(); dg.translate(Math.round(e.x + rn(-18, 18) + (q.hor ? 0 : e.dir * 10)), Math.round(e.y + rn(-6, 10) + (q.hor ? e.dir * 12 : 0))); dg.rotate(rn(0, 3.14)); dg.fillStyle = '#2a1c33'; dg.fillRect(-6, -2, 12, 4); dg.fillStyle = any(CHIP); dg.fillRect(-5, -1, 10, 2); dg.restore(); } break; }
      case 'ramhit': SND.play('ramhit'); kick(4); chips(e.x, e.y, 12, CHIP, 60); dust(e.x, e.y, 8, 30, 4); break;
      case 'crack': SND.play('crack'); kick(2); speak(e.x, e.y - 52, 'Padáááá!', {}); chips(e.x, e.y, 14, STONE, 40); break;
      case 'slab': SND.play('slab', e.i); kick(6 + e.i * 0.4); chips(e.x, e.y, 9, STONE, 90); dust(e.x, e.y, 13, 70, 7, 34); break;
      case 'fallen': SND.play('fallen'); kick(9); scatter(S.towers[e.i], S.towers[e.i].fall.ang); for (let i = 0; i < 70; i++) { const u = rn(0, BAL.towerLen), a = S.towers[e.i].fall.ang; dust(S.towers[e.i].x + Math.cos(a) * u, S.towers[e.i].y + Math.sin(a) * u, 1, 40, 8, 26); } if (e.hit >= 8) message(e.hit > 40 ? 'Věž je pryč. Dav taky.' : 'Trefa. Věž už ale podruhé nespadne.'); else message('Hezky spadla. Jen vedle.'); break;
      case 'shot': SND.play('shot'); break;
      case 'hit': SND.play('hit'); part({ x: e.x, y: e.y, z: 9, vz: 30, gr: 160, vx: rn(-14, 14), L: 0.35, s: 2, c: '#fff3d8' }); break;
      case 'give': { SND.play('give'); part({ x: e.x, y: e.y, z: 10, vx: rn(-24, 24), vy: rn(-10, 14), vz: rn(40, 70), gr: 220, L: 0.8, s: 2.6, c: any(litter), stay: 1, long: 1 }); break; }
      case 'flee': if (Math.random() < 0.35) part({ x: e.x, y: e.y, z: 13, vx: rn(-20, 20), vz: 60, gr: 200, L: 0.8, s: 3, c: any(['#a3b0c8', '#c43d3b']), stay: 1 }); break;
      case 'bash': SND.play('bash'); kick(e.first ? 5 : 1.5); dust(e.x, e.y, 3, 26, 4); if (e.first) { stopT = red() ? 0 : 0.06; } part({ x: e.x, y: e.y, z: 10, vx: rn(-40, 40), vy: rn(-30, 30), vz: 90, gr: 240, L: 0.9, s: 3, c: any(litter), stay: 1 }); break;
      case 'puff': speak(e.x, e.y, e.hits > 14 ? 'To byla rána. Chvilku.' : 'Uf. Dej nám chvilku.', {}); break;
      case 'tired': break;
      case 'bell': SND.play('bell'); bellT = 2.4; break;
      case 'horn': case 'final': SND.play(e.k); break;
      case 'honk': SND.play('honk'); speak(e.x, e.y, 'Kejhá!', { small: 1 }); break;
      case 'order': SND.play('order'); break;
      case 'dud': SND.play('dud'); { const q = S.gates[e.g]; speak(q.cx, q.cy - 6, q.plug > 4 ? 'Tady leží věž.' : 'Tahle brána už není.', {}); } break;
      case 'burn': SND.play('burn'); dust(e.x, e.y - 6, 14, 30, 6, 30); break;
      case 'ramours': SND.play('clean'); break;
      case 'ramsmash': chips(e.x, e.y, 26, CHIP, 100); break;
      case 'freed': speak(e.x, e.y, 'Kluci jsou zpátky!', { red: 1 }); break;
      case 'full': break;
      case 'unplug': message('Suť prošlapali. Průchod je volný.', 1); break;
      case 'say': speak(e.x, e.y, e.text, { red: e.red }); break;
      case 'msg': message(e.text, e.bad); break;
      case 'win': aim = null; ptr = null; SND.play('win'); message('Otočili se. Všichni najednou.'); hint = null; break;
      case 'lose': aim = null; ptr = null; SND.play('lose'); message('Sedají si ke stolu.', 1); hint = null; break;
    }
  }
  S.ev.length = 0;
}
let bellT = 0;

// ---------- hints: one at a time, only in the first run ----------
let hint = null, hq = {}; const till = f => { if (hint) hint.until = f; };
function setHint(kind, i, text, L, key) { if (seen.done && key) return; if (key && hq[key]) return; if (key) hq[key] = 1; hint = { kind, i, text, L, t: 0 }; }
function hints(dt) {
  if (hint) { hint.t += dt; if (hint.t > hint.L || (hint.until && hint.until())) hint = null; }
  if (S.phase !== 'play' || (seen.done && S.t > 0)) return; const G = S.gates, Y = S.yards;
  if (!hq.a) { setHint('gate', 0, 'Ťukni na bránu. Vpusť je dál.', 99, 'a'); till(() => G[0].want || G[0].burst); return; }
  if (hq.a && !hq.b && S.passable(G[0]) && !G[0].burst) { if (Y[1].n < 26) { if (!hint || hint.tag !== 'w') { hint = { kind: 'gate', i: 0, text: 'Počkej…', L: 9, t: 0, tag: 'w' }; } } else { setHint('gate', 0, 'Teď! Ťukni a zavři.', 6, 'b'); till(() => !G[0].want); } return; }
  if (hint) return;
  if (hq.b && !hq.c && Y[1].sealed && Y[1].sealT > 0.2) return setHint('yard', 1, 'Kdo je uvnitř, ten si časem sedne.', 3.6, 'c');
  if (!hq.c) return;
  const beam = S.beams.find(b => b.st === 0 && b.y > 10); if (beam && !hq.beam) { setHint('beam', beam, 'Nesou trám. Zaklíní bránu, kterou necháš otevřenou.', 5, 'beam'); return; }
  const G1 = S.groups[0]; if (S.t > 14 && !hq.sp) { setHint('flag', 0, 'Chyť praporec a táhni. Kopiníci udrží průchod.', 8, 'sp'); till(() => hq.moved); return; }
  const weak = G.find(q => !q.burst && !S.passable(q) && q.hp < q.max * 0.5 && q.press > 8); if (weak && !hq.weak) { setHint('gate', weak.i, 'Tahle praská. Otevři ji sám, než povolí.', 5, 'weak'); till(() => weak.want); return; }
  for (let y = 1; y < 5; y++) if (Y[y].pris > 18 && Y[y].calm > 3 && Y[y].sealed && !hq.cel) { const q = G[{ 1: 2, 2: 3, 3: 6, 4: 7 }[y]]; if (!S.passable(q)) { setHint('gate', q.i, 'Otevři dovnitř. Zajatci půjdou do sklepa.', 5, 'cel'); till(() => q.want); return; } }
  if (S.t > 70 && !hq.tw) { const t = S.towers.find(t => t.up); if (t) { setHint('tower', t.i, 'Podrž věž a táhni. Stín ukáže, kam spadne.', 7, 'tw'); till(() => aim); return; } }
  for (let y = 1; y < 6; y++) if (!Y[y].sealed && Y[y].n > 16 && !hq.kn) { setHint('flag', 2, 'Těžkooděnci rozrazí dav. Zatáhni je do něj.', 6, 'kn'); return; }
  if (!hq.bell && (Y[1].n + Y[2].n > 14) && S.t > 40 && S.bell <= 0) { setHint('bell', 0, 'Zvon svolá tvoje lidi dovnitř.', 4.5, 'bell'); return; }
}

// ---------- input ----------
let ptr = null, aim = null, hover = null;
const toW = e => [e.clientX / scale, e.clientY / scale];
const flagPos = k => { const G = S.groups[k]; let x = 0, y = 0, n = 0; for (const i of G.ids) if (S.st[i] < 2) { x += S.x[i]; y += S.y[i]; n++; } if (!n) return null; return G.fp = G.fp ? [G.fp[0] + (x / n - G.fp[0]) * 0.3, G.fp[1] + (y / n - G.fp[1]) * 0.3] : [x / n, y / n]; };
function pickAt(x, y, touch) {
  const u = 1 / scale, r = { }; let bd = 1;
  for (const q of S.gates) { const dx = Math.max(0, Math.abs(x - q.cx) - q.w / 2), dy = Math.max(0, Math.abs(y - q.cy + 2) - q.h / 2), d = Math.hypot(dx, dy) / ((touch ? 20 : 12) * u); if (d < bd) { bd = d; r.gate = q; } }
  const b = S.map.build.bell, d2 = Math.hypot(x - b.cx, (y - b.cy + 9) * 0.8) / (26 * u); if (d2 < 1 && (!r.gate || bd > 0.01)) { r.gate = null; r.bell = 1; }
  let fd = 1; for (let k = 0; k < 3; k++) { const f = S.groups[k].fp; if (!f || !S.groups[k].live) continue; const d = Math.min(Math.hypot(x - f[0] - 5, y - f[1] + 20) / ((touch ? 28 : 20) * u), Math.hypot(x - f[0], y - f[1] + 4) / ((touch ? 26 : 22) * u)); if (d < fd) { fd = d; r.flag = k; } }
  let td = 1; for (const t of S.towers) if (t.up) { const d = Math.hypot(x - t.x, clamp(y, t.y - 50, t.y) - y) / (22 * u); if (d < td) { td = d; r.tower = t; } }
  if (r.tower && r.flag != null) { if (td < fd) r.flag = null; else r.tower = null; }
  return r;
}
cv.addEventListener('pointerdown', e => {
  SND.init(); if (S.phase !== 'play' || paused || ptr) return; e.preventDefault(); const [x, y] = toW(e), t = e.pointerType === 'touch', h = pickAt(x, y, t); try { cv.setPointerCapture(e.pointerId); } catch (_) { }
  ptr = { id: e.pointerId, x, y, sx: e.clientX, sy: e.clientY, t: 0, touch: t, h, mode: 'press' };
  if (h.gate && h.tower == null && h.flag == null) { S.toggle(h.gate.i); ptr.mode = 'done'; }
});
cv.addEventListener('pointermove', e => {
  if (!ptr || ptr.id !== e.pointerId) { if (S && S.phase === 'play' && e.pointerType !== 'touch') { const [x, y] = toW(e); const h = pickAt(x, y, 0); hover = h; cv.style.cursor = h.flag != null || h.tower ? 'grab' : h.gate || h.bell ? 'pointer' : 'default'; } return; }
  [ptr.x, ptr.y] = toW(e); const far = Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy);
  if (ptr.mode === 'press' && far > (ptr.touch ? 11 : 6)) { if (ptr.h.flag != null) { ptr.mode = 'line'; ptr.anchor = null; ptr.dw = 0; ptr.lx = e.clientX; ptr.ly = e.clientY; hq.moved = 1; } else if (ptr.h.tower) { beginAim(ptr.h.tower); } else ptr.mode = 'done'; }
  if (ptr.mode === 'line') { if (Math.hypot(e.clientX - ptr.lx, e.clientY - ptr.ly) > 7) { ptr.dw = 0; ptr.lx = e.clientX; ptr.ly = e.clientY; } lineUpd(); }
  if (ptr.mode === 'aim') aimUpd();
});
function beginAim(t) { ptr.mode = 'aim'; aim = { t, ang: null, paths: [] }; hq.tw = 1; SND.play('tick'); aimUpd(); }
function aimUpd() { const t = aim.t, dx = ptr.x - t.x, dy = ptr.y - t.y, d = Math.hypot(dx, dy); if (d < 20 / scale) { aim.ang = null; aim.paths = []; return; } const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 16)) * (Math.PI / 16); if (a !== aim.ang) { aim.ang = a; aim.paths = S.preview(t.i, a); aim.n = -1; SND.play('tick'); } }
const LEN = [44, 58, 30];
function lineUpd() {
  const k = ptr.h.flag, off = ptr.touch ? 30 / scale : 0; let x = clamp(ptr.x, 4, W - 4), y = clamp(ptr.y - off, 8, H - 4); const M = S.map;
  const inside = (x, y) => { const c = S.cellAt(x, y); return !M.solid[c]; };
  if (!inside(x, y)) { let ok = 0; for (let r = 4; r < 26 && !ok; r += 4) for (let a = 0; a < 12 && !ok; a++) { const xx = x + Math.cos(a * 0.524) * r, yy = y + Math.sin(a * 0.524) * r; if (inside(xx, yy)) { x = xx; y = yy; ok = 1; } } ptr.bad = !ok; } else ptr.bad = false;
  if (ptr.bad) return; ptr.tx = x; ptr.ty = y; const a = ptr.anchor;
  if (a && Math.hypot(x - a[0], y - a[1]) > 12) { let dx = x - a[0], dy = y - a[1], l = Math.hypot(dx, dy), m = Math.min(1, 130 / l); ptr.line = [a[0], a[1], a[0] + dx * m, a[1] + dy * m]; }
  else { let q = null, bd = 24; if (k !== 1) for (const h of S.gates) { const d = Math.hypot(h.cx - x, h.cy - y); if (d < bd) { bd = d; q = h; } }
    if (q) { ptr.line = q.hor ? [q.cx - 13, q.cy + (y < q.cy - 9 ? -13 : 11), q.cx + 13, q.cy + (y < q.cy - 9 ? -13 : 11)] : [q.cx + (x < q.cx ? -9 : 9), q.cy - 13, q.cx + (x < q.cx ? -9 : 9), q.cy + 13]; }
    else { const L = LEN[k] / 2; let x1 = x - L, x2 = x + L; const Y0 = M.yard[S.cellAt(x, y)]; if (Y0 && Y0 < 7) { const R = M.rooms[Y0]; if (x1 < R.x + 5) { x2 += R.x + 5 - x1; x1 = R.x + 5; } if (x2 > R.x + R.w - 5) { x1 -= x2 - (R.x + R.w - 5); x2 = R.x + R.w - 5; } } ptr.line = [x1, y, x2, y]; } }
  ptr.slots = S.lineSlots(k, ptr.line);
}
const lift = e => {
  if (!ptr || ptr.id !== e.pointerId) return; const p = ptr; ptr = null;
  if (e.type === 'pointercancel') { aim = null; return; }
  if (p.mode === 'press') { if (p.h.gate) S.toggle(p.h.gate.i); else if (p.h.bell) { S.ring(); hq.bell = 1; } else if (p.h.tower) setHint('tower', p.h.tower.i, 'Podrž a táhni.', 1.6); else if (p.h.flag != null) setHint('flag', p.h.flag, 'Táhni, kam mají jít.', 1.6); }
  if (p.mode === 'line' && p.line && !p.bad) S.order(p.h.flag, ...p.line);
  if (p.mode === 'aim' && aim) { if (aim.ang != null) S.fell(aim.t.i, aim.ang); aim = null; }
};
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); addEventListener('contextmenu', e => e.preventDefault());
const ico = { p: '<svg viewBox="0 0 10 10"><path d="M2 1h2v8H2zM6 1h2v8H6z"/></svg>', r: '<svg viewBox="0 0 10 10"><path d="M2 1h2v1h2v1h1v1h1v2H7v1H6v1H4v1H2z"/></svg>', s: '<svg viewBox="0 0 10 10"><path d="M1 3h2V2h1V1h1v8H4V8H3V7H1zM6 3h1v4H6zM8 2h1v6H8z"/></svg>', m: '<svg viewBox="0 0 10 10"><path d="M1 3h2V2h1V1h1v8H4V8H3V7H1zM6 3h1v1h1V3h1v1H8v2h1v1H8V6H7v1H6V6h1V4H6z"/></svg>' };
function setPause(v) { if (S.phase !== 'play') v = false; paused = v; $('pz').innerHTML = v ? ico.r : ico.p; $('pz').setAttribute('aria-label', v ? 'Pokračovat' : 'Pauza'); $('paused').hidden = !v; SND.pause(v); ptr = null; aim = null; }
function setMute(v) { SND.mute(v); $('sn').innerHTML = v ? ico.m : ico.s; }
$('pz').onclick = () => setPause(!paused); $('sn').onclick = () => { SND.init(); setMute(!SND.muted); }; $('play').onclick = play; $('again').onclick = () => { seen.done = runs > 0 && S.stats.traps > 1; start((Math.random() * 1e6) | 0); play(); };
addEventListener('keydown', e => { if (e.key === 'm' || e.key === 'M') { setMute(!SND.muted); } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { if (aim || ptr && ptr.mode === 'line') { aim = null; ptr = null; } else setPause(!paused); } else if (e.key === 'Enter' && S.phase === 'title' && document.activeElement !== $('play')) play(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && S && S.phase === 'play') setPause(true); });
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const m = measure(); if (m.W === W && m.H === H && m.s === scale) return; layout(m); S.relayout(m.o, m.W, m.H); says = []; P = []; for (const G of S.groups) G.fp = null; ptr = null; aim = null; buildStatics(); }, 120); });

// ---------- drawing ----------
const list = [];
function man(i, x, y) {
  const k = S.kind[i], s = S.st[i]; let f = 0, back = 0, flip = S.vx[i] < -2 ? 1 : 0, z = 0; const t = clock, mv = S.moved[i];
  if (k === ANIM) { const p = ANIMALS[(((t * 7 + i) | 0) & 1 && mv > 0.12 ? 3 : 0) + S.look[i] % 3]; if (flip) { g.save(); g.translate(x, 0); g.scale(-1, 1); g.drawImage(p, -7, y - 11); g.restore(); } else g.drawImage(p, x - 7, y - 11); return; }
  const w4 = () => ((t * (6 + mv * 7) + i * 0.7) | 0) & 3, w2 = r => ((t * r + i * 0.37) | 0) & 1;
  if (k === ATT) {
    back = S.vy[i] < -5 ? 1 : 0;
    if (s === S_GO && S.wait[i]) { const q = i % 11; f = q < 3 ? FR.sit + 1 : q === 3 ? FR.eat + w2(1.5) : q === 4 && ((t * 0.3 + i * 0.13) % 1) < 0.2 ? FR.cheer + w2(4) : FR.walk; flip = (i * 7) & 1; }
    else if (s === S_GO) { if (S.phase === 'lose') { f = FR.cheer + w2(5); back = 0; } else if (S.hp[i] > 1.2 && (i % 3) === 0) f = FR.cheer + w2(6); else if (mv > 0.28) f = FR.walk + w4(); else if (S.nb[i] > 5) { f = (i % 4 === 0 ? FR.push : FR.walk) + (i % 4 === 0 ? w2(3) : (w2(1.6) ? 1 : 0)); flip = i & 1; } else { f = FR.walk; flip = i & 1; } }
    else if (s === S_TUMBLE) { f = FR.tumble + (S.z[i] > 0 ? w2(12) : 0); z = S.z[i]; flip = S.vx[i] < 0 ? 1 : 0; }
    else if (s === S_FLEE) f = FR.flee + w2(9); else if (s === S_TOSEAT || s === S_WALKCELL) f = FR.hands + w2(6);
    else if (s === S_SIT) { f = FR.sit + (S.tm[i] < 0 || (i % 5) ? 1 : 0); flip = i & 1; back = 0; } else if (s === S_DINE) { const d = Math.abs(S.sx[i] - S.x[i]) + Math.abs(S.sy[i] - S.y[i]); f = d < 3 ? FR.eat + w2(4) : FR.walk + w4(); back = d < 3 && S.sy[i] > S.map.build.table.cy ? 1 : 0; }
  } else if (k <= KNIGHT) { back = s === 2 ? S.vy[i] < -4 : S.vy[i] < -5 || (s === 0 && mv < 0.3 && k !== ARCH) ? 1 : 0; if (s === 1) { f = FR.tumble; z = S.z[i]; } else if (S.phase === 'win') { f = FR.cheer + w2(5); back = 0; } else if (mv > 0.22) f = FR.walk + w4(); else if (k === SPEAR && S.hp[i] < 0.97) f = FR.push + w2(5); else if (k === KNIGHT && S.groups[2].tired > 0) f = FR.sit + 1; else if (k === ARCH && S.tm[i] > 0 && S.tm[i] < 0.4) f = FR.push; if (s === 9) { f = FR.sit + 1; back = 0; } }
  else { if (s === 4) f = FR.hands + 0; else if (s === 3 || s === 5 || S.hp[i] > 1 && S.kind[i] === VILL && mv > 0.2) f = FR.flee + w2(8); else if (mv > 0.12) f = FR.walk + w4(); if (S.phase === 'win') f = FR.cheer + w2(4); }
  const row = k === ATT ? S.look[i] % 12 : k <= KNIGHT ? 11 + k : 15 + S.look[i] % 8;
  g.drawImage(ATLAS, (((flip ? 2 : 0) + (back ? 1 : 0)) * NFR + f) * CW, row * CH, CW, CH, x - FX, y - FY + 1 - (z | 0), CW, CH);
  if (s === S_TUMBLE && k === ATT && S.z[i] <= 0) { const a = t * 6 + i; g.fillStyle = '#ffe28a'; g.fillRect(x - 3 + Math.round(Math.cos(a) * 4), y - 7 + Math.round(Math.sin(a) * 1.5), 1, 1); g.fillRect(x - 3 - Math.round(Math.cos(a) * 4), y - 7 - Math.round(Math.sin(a) * 1.5), 1, 1); }
}
const css = c => `rgb(${c[0]},${c[1]},${c[2]})`, IRON = [css(C.wood[1]), css(C.wood[2]), css(C.wood[3]), css(C.steel[1]), '#241729', css(C.wood[4])];
function drawGate(q) {
  const shut = q.burst ? 0 : 1 - q.pos, w = clamp(1 - q.hp / q.max, 0, 1); const pr = q.press > 5 ? Math.min(1, (q.press - 5) / 34) : 0, bulge = (pr * 5.5 + q.kick * 3) * q.dir * (q.pos < 0.05 ? 1 : 0.3), jit = pr > 0.25 && !paused ? Math.round(Math.sin(clock * 31 + q.i) * pr * 0.9) : 0;
  if (q.hor) {
    const top = q.y - 5, full = q.h + 5, hh = Math.max(3, Math.round(full * shut));
    if (q.burst) { if (q.plug < 5) for (let i = 0; i < 28; i++) { const e = Math.min(i, 27 - i), l = 9 - e * 2.4 + hash2(i, q.i, 2) * 4; if (l > 0) { g.fillStyle = IRON[1 + (i % 3 === 0 ? 1 : 0)]; g.fillRect(q.x + i, q.y + q.h - l | 0, 1, l | 0); } } g.fillStyle = IRON[1]; g.fillRect(q.x - 1, q.y - 6, 30, 2); return; }
    if (shut > 0.02) { g.fillStyle = 'rgba(36,23,41,.55)'; g.fillRect(q.x, q.y, q.w, Math.min(q.h, hh)); }
    for (let i = 0; i < 28; i++) { const u = (i - 13.5) / 14, o = Math.round(bulge * (1 - u * u)) + (i % 5 === q.i % 5 ? jit : 0), bar = i % 4; const y0 = top + o; let len = hh; const br = w > 0.35 && hash2(i >> 2, q.i, 7) < (w - 0.3) * 0.8; if (br) len = Math.max(3, len * (0.35 + hash2(i >> 2, q.i, 3) * 0.3) | 0);
      if (bar < 3) { g.fillStyle = bar === 0 ? IRON[5] : bar === 1 ? IRON[2] : IRON[1]; g.fillRect(q.x + i, y0, 1, len); if (br && shut > 0.9) { g.fillRect(q.x + i, y0 + full - 6, 1, 6); } if (hh > 4) { g.fillStyle = IRON[4]; g.fillRect(q.x + i, y0 + len, 1, bar === 1 ? 2 : 1); } }
      else { g.fillStyle = IRON[4]; g.fillRect(q.x + i, y0, 1, len); }
      if (hh > 8) for (const r of [4, 11, 17]) if (r < len) { g.fillStyle = bar === 1 ? css(C.steel[3]) : IRON[3]; g.fillRect(q.x + i, y0 + r + (hh - full), 1, bar === 1 ? 2 : 2); } }
    g.fillStyle = '#241729'; g.fillRect(q.x - 2, q.y - 8, 32, 5); g.fillStyle = IRON[2]; g.fillRect(q.x - 1, q.y - 7, 30, 3); g.fillStyle = IRON[5]; g.fillRect(q.x - 1, q.y - 7, 30, 1);
    if (q.beam > 0) { g.fillStyle = '#241729'; g.fillRect(q.cx - 11, q.cy - 5, 22, 7); g.fillStyle = IRON[5]; g.fillRect(q.cx - 10, q.cy - 4, 20, 2); g.fillStyle = IRON[2]; g.fillRect(q.cx - 10, q.cy - 2, 20, 3); if (q.beam < 3) { g.fillStyle = '#241729'; g.fillRect(q.cx - 1, q.cy - 5, 1, 4); if (q.beam < 2) g.fillRect(q.cx, q.cy - 2, 2, 4); } }
  } else {
    const top = q.y - 4, full = q.h + 4, hh = Math.round(full * shut);
    if (q.burst) { g.fillStyle = IRON[2]; g.fillRect(q.x + 1, q.y - 2, 3, 7); g.fillRect(q.x + 4, q.y + q.h - 5, 3, 6); return; }
    for (let j = 0; j < hh; j++) { const u = (j / full) * 2 - 1, o = Math.round(bulge * (1 - u * u)) + (j % 5 === 2 ? jit : 0), b = j % 4; if (w > 0.4 && hash2(j >> 2, q.i, 7) < (w - 0.35) * 0.7) { g.fillStyle = IRON[1]; g.fillRect(q.x + o, top + j, 2, 1); continue; } g.fillStyle = b === 0 ? IRON[5] : b === 3 ? IRON[4] : b === 1 ? IRON[2] : IRON[1]; g.fillRect(q.x + o, top + j, q.w, 1); g.fillStyle = IRON[3]; g.fillRect(q.x + o + 2, top + j, 1, 1); g.fillRect(q.x + o + 6, top + j, 1, 1); }
    if (hh > 2 && hh < full) { g.fillStyle = css(C.steel[3]); g.fillRect(q.x, top + hh, q.w, 1); }
    if (q.beam > 0) { g.fillStyle = '#241729'; g.fillRect(q.cx - 9, q.cy - 3, 18, 6); g.fillStyle = IRON[5]; g.fillRect(q.cx - 8, q.cy - 2, 16, 4); }
  }
  if (q.fix) { const k = ((clock * 4) | 0) & 1; g.drawImage(ATLAS, (k ? FR.cheer : FR.walk) * CW, 22 * CH, CW, CH, Math.round(q.hor ? q.x + 5 : q.cx + 4) - FX, Math.round(q.hor ? q.y + q.h + 6 : q.cy + 4) - FY, CW, CH); if (k && Math.random() < 0.1) part({ x: q.x + 8, y: q.y + q.h, z: 8, vx: rn(-20, 20), vz: 40, gr: 200, L: 0.4, s: 1, c: '#ffe28a' }); }
}
function towerXf(t, th, ang) { // project an upright tower that leans by th towards ang
  const L = 69, ax = Math.cos(ang) * Math.sin(th) * (BAL.towerLen + 4) / L, ay = Math.sin(ang) * Math.sin(th) * (BAL.towerLen + 4) / L - Math.cos(th); let px = -ay, py = ax; const l = Math.hypot(px, py) || 1; const mix = clamp(l, 0, 1); px = px / l; py = py / l; if (l < 0.35) { px = 1; py = 0; } return [px, py, -ax, -ay];
}
function drawTower(t) {
  const sp = SP.tower;
  if (t.up) { const a = aim && aim.t === t && aim.ang != null; let th = a ? 0.05 + Math.sin(clock * 24) * 0.012 : 0; g.save(); const m = towerXf(t, th, a ? aim.ang : 0); if (a) g.setTransform(m[0], m[1], m[2], m[3], t.x, t.y); else g.translate(t.x, t.y); g.drawImage(sp.cv, -sp.ax, -sp.ay); g.restore(); if (a && Math.random() < 0.3) dust(t.x + rn(-8, 8), t.y, 1, 14, 3); g.drawImage(SP.blueF[((clock * 6 + t.i) | 0) & 3], t.x - 3, t.y - 69 - 28); return; }
  const f = t.fall; g.drawImage(SP.stump.cv, t.x - SP.stump.ax, t.y - SP.stump.ay);
  if (f && f.t < 0.68) { const k = clamp(f.t / 0.66, 0, 1), th = Math.pow(k, 2.6) * Math.PI / 2, m = towerXf(t, th, f.ang); g.save(); g.setTransform(m[0], m[1], m[2], m[3], t.x, t.y - 4 * (1 - k)); g.drawImage(sp.cv, -sp.ax, -sp.ay); g.restore(); }
}
function drawRam(r) { const x = Math.round(r.px + (r.x - r.px) * alpha), y = Math.round(r.py + (r.y - r.py) * alpha); g.save(); g.translate(x, y); const v = Math.abs(Math.sin(r.a)) > 0.6; const sw = Math.round(r.swing * 7); if (r.smashed) { g.fillStyle = IRON[1]; g.fillRect(-7, -4, 5, 9); g.fillRect(3, -6, 4, 6); g.fillStyle = IRON[2]; g.fillRect(-3, 0, 10, 3); g.restore(); return; }
  if (v) { g.fillStyle = '#241729'; for (const [a, b] of [[-9, -10], [-9, 3], [6, -10], [6, 3]]) g.fillRect(a, b, 3, 6); g.fillRect(-3, 6 + sw, 6, 12); g.fillStyle = css(C.wood[3]); g.fillRect(-2, 6 + sw, 4, 6); g.fillStyle = css(C.steel[1]); g.fillRect(-2, 12 + sw, 4, 5); g.fillStyle = css(C.steel[3]); g.fillRect(-2, 12 + sw, 1, 5); g.fillStyle = '#241729'; g.fillRect(-7, -14, 14, 23);
    for (let k = 0; k < 12; k++) { const e = k < 6 ? k : 11 - k; g.fillStyle = css(k < 6 ? C.wood[[1, 3, 4, 4, 5, 5][k]] : C.wood[[3, 2, 2, 1, 1, 0][k - 6]]); g.fillRect(-6 + k, -13 + (e < 1 ? 1 : 0), 1, 21 - (e < 1 ? 2 : 0)); } g.fillStyle = 'rgba(36,23,41,.4)'; for (let j2 = -9; j2 < 7; j2 += 5) g.fillRect(-6, j2, 12, 1); g.fillStyle = css(C.red[2]); g.fillRect(-1, -16, 2, 3); }
  else { const d = Math.cos(r.a) < 0 ? -1 : 1, hx = d > 0 ? 9 + sw : -17 - sw; g.fillStyle = '#241729'; g.fillRect(hx - 1, -5, 10, 6); g.fillStyle = css(C.steel[1]); g.fillRect(hx, -4, 8, 4); g.fillStyle = css(C.steel[3]); g.fillRect(hx, -4, 8, 1); for (const a of [-9, 4]) { g.fillStyle = '#241729'; g.fillRect(a, 0, 7, 7); g.fillStyle = css(C.wood[3]); g.fillRect(a + 1, 1, 5, 5); g.fillStyle = '#241729'; g.fillRect(a + 3, 3, 1, 1); }
    g.fillStyle = '#241729'; g.fillRect(-12, -15, 24, 17); for (let k = 0; k < 14; k++) { const e = k < 4 ? 4 - k : 0; g.fillStyle = css(C.wood[k < 1 ? 5 : k < 5 ? 4 : k < 9 ? 3 : k < 12 ? 2 : 1]); g.fillRect(-11 + e, -14 + k, 22 - e * 2, 1); } g.fillStyle = 'rgba(36,23,41,.4)'; for (let q = -8; q < 11; q += 5) g.fillRect(q, -13, 1, 13); g.fillStyle = css(C.red[2]); g.fillRect(-1, -17, 3, 2); }
  if (r.st === 2) { g.fillStyle = '#fff3d8'; g.fillRect(-1, -26, 1, 14); g.fillRect(0, -26, 8, 6); } g.restore(); }
function drawBeam(b) { if (b.st) return; const x = b.px + (b.x - b.px) * alpha, y = b.py + (b.y - b.py) * alpha - 9; g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(b.men.length === 2 ? b.a : 0.5); g.fillStyle = '#241729'; g.fillRect(-12, -3, 24, 6); g.fillStyle = IRON[5]; g.fillRect(-11, -2, 22, 2); g.fillStyle = IRON[3 - 1]; g.fillRect(-11, 0, 22, 2); g.restore(); }
function fire(x, y, w, t0) { for (let i = 0; i < w; i += 3) { const h = 5 + Math.sin(clock * 9 + i * 1.7) * 3 + hash2(i, (clock * 8) | 0, 1) * 5; g.fillStyle = '#e2583f'; g.fillRect(x + i, Math.round(y - h), 3, Math.round(h)); g.fillStyle = '#ffa348'; g.fillRect(x + i, Math.round(y - h * 0.6), 2, Math.round(h * 0.6)); g.fillStyle = '#ffe28a'; g.fillRect(x + i, Math.round(y - h * 0.3), 1, Math.round(h * 0.3)); } }
function render(dt) {
  const a = alpha; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bg, 0, 0); g.drawImage(dec, 0, 0);
  // tower shadows on the ground
  g.globalAlpha = 0.3; for (const t of S.towers) if (t.up) { g.setTransform(0.5, 0.5, -0.62, -0.26, t.x + 4, t.y); g.drawImage(SP.towerSil, -SP.tower.ax, -SP.tower.ay); } g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  for (const r of rub) if (S.rub[r.c] > r.th) { const p = SP.rub[r.s]; g.drawImage(p, Math.round(r.x - p.width / 2), Math.round(r.y - p.height - r.l * S.rub[r.c] / 16)); }
  if (aim && aim.ang != null) { const t = aim.t, m = towerXf(t, Math.PI / 2, aim.ang); g.globalAlpha = 0.5; g.setTransform(m[0], m[1], m[2], m[3], t.x, t.y); g.drawImage(SP.towerSil, -SP.tower.ax, -SP.tower.ay); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; }
  // men's shadows
  const n = S.n; list.length = 0;
  for (let i = 0; i < n; i++) { if (S.st[i] === S_GONE && S.kind[i] === ATT) continue; const x = Math.round(S.px[i] + (S.x[i] - S.px[i]) * a), y = Math.round(S.py[i] + (S.y[i] - S.py[i]) * a); if (y < -4 || x < -8 || x > W + 8) continue; g.drawImage(SHAD, x - 1, y - 2); list.push({ y, i, x }); }
  for (const s of statics) list.push(s); for (const r of S.rams) list.push({ y: r.y + 8, ram: r }); for (const b of S.beams) if (!b.st) list.push({ y: b.y + 2, beam: b });
  list.sort((p, q) => p.y - q.y);
  for (const o of list) {
    if (o.i !== undefined) { man(o.i, o.x, o.y); if (o.i === S.lord && S.st[o.i] < S_TOSEAT) { g.drawImage(SP.red[((clock * 6) | 0) & 3], o.x + 2, o.y - 34); g.fillStyle = '#ffd36b'; g.fillRect(o.x - 2, o.y - 13, 5, 1); g.fillRect(o.x - 2, o.y - 14, 1, 1); g.fillRect(o.x, o.y - 14, 1, 1); g.fillRect(o.x + 2, o.y - 14, 1, 1); } else if (S.kind[o.i] === ATT && o.i % (S.wait[o.i] ? 29 : 37) === 5 && S.st[o.i] === S_GO) g.drawImage(SP.red[((clock * 6 + o.i) | 0) & 3], o.x + 1, o.y - 33); continue; }
    if (o.gate !== undefined) { drawGate(S.gates[o.gate]); continue; } if (o.tower !== undefined) { drawTower(S.towers[o.tower]); continue; } if (o.ram) { drawRam(o.ram); continue; } if (o.beam) { drawBeam(o.beam); continue; }
    if (o.host) { const f = S.phase === 'lose' ? FR.hands + (((clock * 5) | 0) & 1) : S.phase === 'win' ? FR.cheer + (((clock * 4) | 0) & 1) : FR.eat + (((clock * 1.6) | 0) % 5 === 0 ? 1 : 0); g.drawImage(ATLAS, f * CW, 23 * CH, CW, CH, o.x - FX, o.y - FY, CW, CH); continue; }
    if (o.flag) { g.drawImage(SP.blueF[((clock * 6 + o.x) | 0) & 3], o.x, o.y - o.dy - 4 | 0); continue; }
    if (o.smoke) { if (Math.random() < dt * 3) part({ x: o.x, y: o.y, z: o.dy, vx: rn(2, 8), vz: rn(8, 14), L: rn(1.4, 2.6), s: rn(2, 4), c: any(['#e6dcd8', '#c9bdc6']), dust: 1, dr: 1 }); continue; }
    const sp = o.sp, burnt = o.b && S.burnt[o.b]; let cv2 = sp.cv; if (burnt) { if (!sp.burnt) sp.burnt = burntOf(sp.cv); cv2 = sp.burnt; }
    g.drawImage(cv2, o.x - sp.ax, Math.round(o.y - sp.ay));
    if (o.b === 'bell') { const sw = bellT > 0 ? Math.sin(bellT * 14) * 0.5 * Math.min(1, bellT) : 0; g.save(); g.translate(o.x + 6, Math.round(o.y - 21)); g.rotate(sw); g.drawImage(SP.bell, -7, 0); g.restore(); }
    if (burnt && S.t - burnt < 26) { const b = S.map.build[o.b]; fire(b.x + 4, b.y - 4 + (hash2(1, 1, 1) * 3 | 0), b.w - 8, burnt); if (Math.random() < dt * 14) part({ x: b.x + rn(4, b.w - 4), y: b.y + b.h, z: 24, vx: rn(4, 14), vz: rn(16, 30), L: rn(1.2, 2.4), s: rn(3, 6), c: any(['#4b4562', '#6d6478', '#3a3044']), dust: 1, dr: 1 }); }
    else if (o.b === 'bakery' && !burnt && Math.random() < dt * 4) part({ x: o.x + 8, y: o.y, z: 36, vx: rn(3, 9), vz: rn(8, 15), L: rn(1.2, 2.4), s: rn(2, 4), c: any(['#f3e6dc', '#d5c8cc']), dust: 1, dr: 1 });
    else if (o.b === 'smithy' && !burnt && Math.random() < dt * 3) part({ x: o.x + rn(8, 14), y: o.y, z: 6, vx: rn(-8, 8), vz: rn(20, 40), gr: 80, L: 0.5, s: 1, c: '#ffc860' });
  }
  // own banners on top, they are the handles
  for (let k = 0; k < 3; k++) { const f = flagPos(k); if (!f || !S.groups[k].live) continue; const x = Math.round(f[0]), y = Math.round(f[1]), grab = ptr && ptr.mode === 'line' && ptr.h.flag === k || !ptr && hover && hover.flag === k; if (S.phase === 'play' || S.phase === 'title') { g.globalAlpha = 0.9; g.fillStyle = grab ? '#ffd36b' : '#b5d6fa'; for (let q = 0; q < 16; q++) { const an = q / 16 * 6.283 + clock * 0.6; g.fillRect(Math.round(x + Math.cos(an) * 8), Math.round(y + Math.sin(an) * 4), q & 1 ? 1 : 2, 1); } g.globalAlpha = 1; } g.drawImage(SP.flags[k][((clock * 6 + k) | 0) & 3], x - 3, y - 31 - (grab ? 2 : 0)); if (k === 2 && S.groups[2].tired > 0) { const u = 1 - S.groups[2].tired / 13; g.fillStyle = '#241729'; g.fillRect(x - 6, y + 6, 14, 3); g.fillStyle = '#b5d6fa'; g.fillRect(x - 5, y + 7, Math.round(12 * u), 1); } }
  // arrows
  for (const q of S.arrows) { const t = clamp((q.t + a * DT) / q.T, 0, 1), arc = Math.sin(t * Math.PI) * 14, x = q.x0 + (q.x1 - q.x0) * t, y = q.y0 + (q.y1 - q.y0) * t - arc, t2 = Math.max(0, t - 0.1), x2 = q.x0 + (q.x1 - q.x0) * t2, y2 = q.y0 + (q.y1 - q.y0) * t2 - Math.sin(t2 * Math.PI) * 14; for (let k = 0; k < 5; k++) { g.fillStyle = k === 4 ? '#ffffff' : '#fff3d8'; g.fillRect(Math.round(x2 + (x - x2) * k / 4), Math.round(y2 + (y - y2) * k / 4), 1, 1); } }
  // particles
  for (let k = P.length - 1; k >= 0; k--) { const p = P[k]; p.t += dt; if (p.t >= p.L) { if (p.stay && dg) { dg.fillStyle = '#2a1c33'; dg.fillRect(Math.round(p.x), Math.round(p.y) + 1, p.long ? 4 : 2, 1); dg.fillStyle = p.c; dg.fillRect(Math.round(p.x), Math.round(p.y), p.long ? 4 : 2, 1); } P.splice(k, 1); continue; } const d = Math.pow(p.dr, dt * 60); p.vx *= d; p.vy *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.vz -= p.gr * dt; p.z += p.vz * dt; if (p.z < 0) { p.z = 0; p.vz *= -0.35; p.vx *= 0.5; p.vy *= 0.5; } const q = 1 - p.t / p.L, s = Math.max(1, Math.round(p.dust ? p.s * (0.5 + 0.8 * Math.sin(q * 2.4)) : p.s)); g.fillStyle = p.c; if (p.dust) g.globalAlpha = Math.min(0.8, q * 1.1); g.fillRect(Math.round(p.x - s / 2), Math.round(p.y - p.z - s / 2), s, s); g.globalAlpha = 1; }
  if (aim && aim.ang != null) { const t = aim.t, A = aim.ang; g.setTransform(Math.cos(A), Math.sin(A), -Math.sin(A), Math.cos(A), t.x, t.y); g.globalAlpha = 0.34; g.fillStyle = '#2a1c40'; g.fillRect(8, -BAL.towerW / 2, BAL.towerLen - 6, BAL.towerW); g.globalAlpha = 1; for (const [c, d] of [['#2a1c33', 1], ['#ffd36b', 0]]) { g.fillStyle = c; const off = (clock * 14) % 8; for (let u = -off; u < BAL.towerLen; u += 8) for (const v of [-BAL.towerW / 2 - 1, BAL.towerW / 2]) { const q = Math.max(10, u + 3), e = Math.min(BAL.towerLen + 2, u + 8); if (e > q) g.fillRect(q, v + d, e - q, 2 - d); } g.fillRect(BAL.towerLen + d, -BAL.towerW / 2, 2 - d, BAL.towerW); } g.setTransform(1, 0, 0, 1, 0, 0); }
  // preview route as footprints
  if (aim) for (const path of aim.paths) for (let k = 0; k < path.length; k += 2) { const ph = ((clock * 9 - k * 0.5) % 9 + 9) % 9; const lit = ph < 3; const [x, y] = path[k], o = k % 4 ? 2 : -2, nx0 = path[Math.min(path.length - 1, k + 1)], vert = Math.abs(nx0[1] - y) >= Math.abs(nx0[0] - x); const X0 = Math.round(x + (vert ? o : 0)), Y0 = Math.round(y + (vert ? 0 : o)); g.fillStyle = '#2a1c33'; g.fillRect(X0 - 2, Y0 - 2, vert ? 4 : 6, vert ? 6 : 4); g.fillStyle = lit ? '#ffffff' : '#ffb84a'; g.fillRect(X0 - 1, Y0 - 1, vert ? 2 : 4, vert ? 4 : 2); }
  if (aim && aim.ang != null) { for (let i = 0; i < n; i++) if (S.kind[i] === ATT && S.st[i] < 2 && S.inShadow(aim.t, aim.ang, S.x[i], S.y[i]) >= 0) { g.fillStyle = '#fff3d8'; g.fillRect(S.x[i] | 0, (S.y[i] | 0) - 18, 2, 3); g.fillRect(S.x[i] | 0, (S.y[i] | 0) - 14, 2, 1); } }
  // ghost line
  if (ptr && ptr.mode === 'line' && ptr.slots && !ptr.bad) { const L = ptr.slots; for (let k = 0; k < L.slots.length; k++) { const [x, y] = L.slots[k], r = (k / L.per) | 0; g.fillStyle = '#241729'; g.fillRect(Math.round(x) - 2, Math.round(y) - 5, 5, 6); g.fillStyle = r === 0 ? '#ffffff' : r < 3 ? '#b5d6fa' : '#6ea4ea'; g.fillRect(Math.round(x) - 1, Math.round(y) - 4, 3, 4); } if (ptr.anchor) { g.fillStyle = '#ffd36b'; g.fillRect(Math.round(ptr.anchor[0]) - 2, Math.round(ptr.anchor[1]) - 9, 5, 5); } }
  drawNerve();
  // blit
  const f = scale * dpr; let ox = 0, oy = 0; if (shake > 0.2) { ox = Math.round(Math.sin(clock * 71) * shake * 0.6) * Math.max(1, Math.round(f / 2)); oy = Math.round(Math.cos(clock * 57) * shake * 0.7) * Math.max(1, Math.round(f / 2)); }
  if (big) { const bx = big.getContext('2d'); bx.imageSmoothingEnabled = false; bx.drawImage(wc, 0, 0, big.width, big.height); ctx.imageSmoothingEnabled = true; ctx.drawImage(big, ox, oy, W * f, H * f); } else { ctx.imageSmoothingEnabled = false; ctx.drawImage(wc, ox, oy, W * f, H * f); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); overlay(dt); ctx.setTransform(1, 0, 0, 1, 0, 0);
}
let nv = 1;
function drawNerve() { // the enemy's courage is a long red pennant that gets eaten away
  if (S.phase === 'title') return; nv += (S.nerve - nv) * 0.06; const full = Math.min(150, W * 0.42), L = 6 + full * nv, x0 = Math.round((W - full) / 2 - (W < 300 ? 26 : 0)), y0 = 9; g.fillStyle = '#241729'; g.fillRect(x0 - 3, 3, 4, 24); g.fillStyle = css(C.wood[4]); g.fillRect(x0 - 2, 4, 2, 22); g.fillStyle = css(C.gold[4]); g.fillRect(x0 - 3, 2, 4, 3);
  const amp = 1 + (1 - nv) * 1.4; g.fillStyle = 'rgba(36,23,41,.35)'; g.fillRect(x0 + 1, y0 + 3, full, 5);
  for (let i = 0; i < L; i++) { const o = Math.round(Math.sin(i * 0.13 - clock * 5) * amp * Math.min(1, i / 14)), sh = Math.cos(i * 0.13 - clock * 5), hh = Math.round(11 - i / full * 3), tear = i > L - 9 ? (hash2(i, 1, 4) * (9 - (L - i)) * 1.1) | 0 : hash2(i >> 1, 5, 6) > 0.9 + nv * 0.1 ? 3 : 0; g.fillStyle = '#3a1428'; g.fillRect(x0 + 1 + i, y0 - 1 + o, 1, hh + 2 - tear); g.fillStyle = css(C.red[sh > 0.45 ? 3 : sh < -0.45 ? 1 : 2]); g.fillRect(x0 + 1 + i, y0 + o, 1, hh - tear); }
}
function wrap(t, w) { const out = []; let l = ''; for (const q of t.split(' ')) { const s = l ? l + ' ' + q : q; if (ctx.measureText(s).width > w && l) { out.push(l); l = q; } else l = s; } out.push(l); return out; }
function bubble(x, y, text, o) { const vw = innerWidth, vh = innerHeight, fs = o.big ? 17 : 14; ctx.font = `${o.big ? 700 : 600} ${fs}px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`; const ls = wrap(text, Math.min(o.big ? 250 : 200, vw - 40)), w = Math.max(...ls.map(l => ctx.measureText(l).width)) + (o.big ? 26 : 18), lh = fs * 1.28, h = ls.length * lh + (o.big ? 18 : 11); let bx = clamp(x - w / 2, 8, vw - w - 8), below = o.below || y - h - 12 < 58, by = below ? y + 12 : y - h - 12; by = clamp(by, 58, vh - h - 8);
  ctx.globalAlpha = o.a ?? 1; ctx.fillStyle = o.bg; ctx.strokeStyle = '#2a1c33'; ctx.lineWidth = 2; const ax = clamp(x, bx + 12, bx + w - 12); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, w, h, 5) : ctx.rect(bx, by, w, h); ctx.stroke(); ctx.fill(); ctx.beginPath(); if (below) { ctx.moveTo(ax - 7, by); ctx.lineTo(ax, by - 9); ctx.lineTo(ax + 7, by); } else { ctx.moveTo(ax - 7, by + h); ctx.lineTo(ax, by + h + 9); ctx.lineTo(ax + 7, by + h); } ctx.stroke(); ctx.fill(); ctx.fillStyle = o.fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ls.forEach((l, i) => ctx.fillText(l, bx + w / 2, by + (o.big ? 9 : 5.5) + lh * (i + 0.5) + 0.5)); ctx.globalAlpha = 1; }
function overlay(dt) {
  if (S.phase !== 'title') { ctx.font = '600 12px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; const full = Math.min(150, W * 0.42), x0 = Math.round((W - full) / 2 - (W < 300 ? 26 : 0)); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(42,28,51,.8)'; ctx.lineJoin = 'round'; ctx.strokeText('Odvaha nezvaných', (x0 + 2) * scale, 24 * scale); ctx.fillStyle = '#fff3d8'; ctx.fillText('Odvaha nezvaných', (x0 + 2) * scale, 24 * scale); }
  for (let k = says.length - 1; k >= 0; k--) { const s = says[k]; s.t += dt; if (s.t > s.L) { says.splice(k, 1); continue; } const a = Math.min(1, s.t * 9, (s.L - s.t) * 4); bubble(s.x * scale, (s.y - 12) * scale - Math.min(1, s.t * 8) * 4, s.text, { bg: s.red ? '#ffe3d2' : '#fff3d8', fg: s.red ? '#7a2436' : '#24386e', a }); }
  if (hint && S.phase === 'play') {
    let x, y, r = 24; const h = hint; if (h.kind === 'gate') { const q = S.gates[h.i]; x = q.cx; y = q.cy; r = 26; } else if (h.kind === 'yard') { const R = S.map.rooms[h.i]; x = R.cx; y = R.cy; r = 0; } else if (h.kind === 'flag') { const f = S.groups[h.i].fp || [W / 2, H / 2]; x = f[0] + 3; y = f[1] - 18; } else if (h.kind === 'tower') { x = S.towers[h.i].x; y = S.towers[h.i].y - 24; r = 30; } else if (h.kind === 'bell') { x = S.map.build.bell.cx; y = S.map.build.bell.cy - 10; } else { x = h.i.x; y = h.i.y - 6; if (h.i.st) { hint = null; return; } }
    x *= scale; y *= scale; if (r) { const p = red() ? 0.5 : (clock * 1.5) % 1; ctx.strokeStyle = '#2a1c33'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.globalAlpha = 0.6; ctx.stroke(); ctx.globalAlpha = 1; ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 3; ctx.stroke(); ctx.globalAlpha = 1 - p; ctx.beginPath(); ctx.arc(x, y, r + p * 16, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
    bubble(x, y - r, h.text, { big: 1, bg: '#ffd36b', fg: '#2a1c33', a: Math.min(1, h.t * 8) });
  }
}
function ending() {
  const st = S.stats, held = S.pris + st.cellar, win = S.phase === 'win', names = ['hlavní brána', 'boční brána', 'brána ke kovárně', 'brána ke kapli', 'branka u sýpky', 'branka u kaple', 'brána na horní dvůr', 'brána na horní dvůr', 'dveře do síně'];
  const people = n => n === 1 ? 'nezvaný' : n < 5 ? 'nezvaní' : 'nezvaných'; let h, r;
  if (win) { h = 'Večeře je tvoje'; r = `${held} ${people(held)} sedí u tebe a ptá se, kdy se bude jíst. Zbytek si vzpomněl, že má doma na plotně.`; }
  else { h = 'Sedí u tvé večeře'; const lb = st.burst.length ? st.burst[st.burst.length - 1] : -1; r = st.traps === 0 ? 'Nikoho jsi uvnitř nezavřel, tak došli až do síně.' : lb === 8 || !S.gates[8].burst && S.gates[8].want ? (S.gates[8].burst ? `Padly i dveře do síně a nikdo za nimi nestál.` : 'Dveře do síně zůstaly otevřené a prošli jimi.') : `Povolila ${names[lb]} a za ní už je nikdo nezastavil.`; }
  $('eh').textContent = h; $('er').textContent = r; const burnt = Object.keys(S.burnt), fix = [st.felled ? (st.felled === 1 ? 'jednu věž' : st.felled + ' věže') : '', st.burst.length ? (st.burst.length === 1 ? 'jednu bránu' : st.burst.length < 5 ? st.burst.length + ' brány' : st.burst.length + ' bran') : '', ...burnt.map(b => ({ bakery: 'pekárnu', granary: 'sýpku', smithy: 'kovárnu', chapel: 'kapli' })[b])].filter(Boolean);
  const bill = fix.length ? 'Zítra opravit: ' + (fix.length > 1 ? fix.slice(0, -1).join(', ') + ' a ' + fix[fix.length - 1] : fix[0]) + '.' : 'Hrad stojí celý, jen je v něm nějak plno.';
  $('es').textContent = (win ? bill : (st.best ? `Největší úlovek najednou: ${st.best}. ` : '') + bill) + (win ? ' Opravdové hrady taky mívaly několik bran za sebou: kdo prošel první, stál před druhou.' : '');
  $('end').className = win ? 'low' : 'high'; $('end').hidden = false; requestAnimationFrame(() => $('end').classList.add('on')); hint = null;
}

// ---------- loop ----------
let lastT = 0, acc = 0, perf = { n: 0, ms: 0, max: 0 }, manual = false;
function frame(t) {
  requestAnimationFrame(frame); let dt = Math.min(0.1, (t - lastT) / 1000 || 0); lastT = t; const t0 = performance.now();
  if (paused) { render(0); return; }
  if (ptr) { ptr.t += dt; if (ptr.mode === 'press' && ptr.h.tower && ptr.t > 0.22) beginAim(ptr.h.tower); if (ptr.mode === 'line' && !ptr.anchor && ptr.line && !ptr.bad) { ptr.dw += dt; if (ptr.dw > 0.38) { ptr.anchor = [ptr.tx, ptr.ty]; SND.play('tick'); try { navigator.vibrate && navigator.vibrate(12); } catch (_) { } } } }
  const want = aim ? 0.28 : ptr && ptr.mode === 'line' ? 0.55 : 1; slow += (want - slow) * 0.25; clock += dt; shake *= Math.pow(0.0009, dt); if (bellT > 0) bellT -= dt;
  if (stopT > 0) { stopT -= dt; dt = 0; } if (!manual) { acc += dt * slow; let k = 0; while (acc >= DT && k++ < 5) { S.step(); events(); acc -= DT; } if (acc > DT) acc = 0; alpha = acc / DT; }
  hints(dt); if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('msg').className = ''; }
  let pr = 0; for (const q of S.gates) if (!q.burst && q.pos < 0.1) pr = Math.max(pr, Math.min(1, q.press / 40)); if (pr > 0.2 && S.phase === 'play') SND.creak(pr); SND.crowd(clamp((S.active || 0) / 260, 0, 1), S.phase === 'play' ? pr : 0, S.phase === 'win' ? 1 : 0);
  if ((S.phase === 'win' || S.phase === 'lose') && !endShown && S.t - S.endT > (S.phase === 'win' ? 4 : 4.4)) { endShown = true; ending(); }
  render(dt); const ms = performance.now() - t0; perf.n++; perf.ms += ms; (perf.a = perf.a || []).push(ms); if (perf.a.length > 600) perf.a.shift(); perf.max = Math.max(perf.max, ms);
}
const G0 = window.__game = { get sim() { return S; }, state: () => S.info(), step(sec, bot) { for (let k = 0; k < sec / DT; k++) { if (bot) bot(S); S.step(); events(); if (S.phase !== 'play' && S.phase !== 'title' && k > 200 && 0) break; } }, start(seed) { start(seed || 1); $('title').hidden = true; S.play(); clock = 0; lastSay = -9; hq = {}; runs++; }, toggle: i => S.toggle(i), fell: (i, a) => S.fell(i, a), order: (k, ...l) => S.order(k, ...l), ring: () => S.ring(), aim(i, x, y) { ptr = { id: -1, x, y, mode: 'aim', h: {}, t: 0 }; aim = { t: S.towers[i], ang: null, paths: [] }; aimUpd(); }, release() { ptr = null; aim = null; }, manual(v) { manual = v; }, scale: () => scale, perf: () => { const r = { avg: perf.ms / perf.n, p10: perf.a.slice().sort((a, b) => a - b)[perf.a.length / 10 | 0], med: perf.a.slice().sort((a, b) => a - b)[perf.a.length >> 1], max: perf.max, n: perf.n }; perf = { n: 0, ms: 0, max: 0 }; return r; }, pause: setPause, noHints() { seen.done = 1; hint = null; } };
sprites(); setMute(false); $('pz').innerHTML = ico.p; start((Math.random() * 1e6) | 0); requestAnimationFrame(frame);
