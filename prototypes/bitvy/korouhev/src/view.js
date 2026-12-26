// Drawing, input, sound. Reads the simulation, sends only {down,u,v}.
const $ = (id) => document.getElementById(id), cv = $('c'), g2 = cv.getContext('2d', { alpha: false });
const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
let sim, aw, ah, px, dpr, portrait, K, ox, oy, ground, gctx, gtemp, shC, shx, AT, props = [], seed = 1, mode = 'title', paused = false, muted = false;
let parts = [], shake = 0, slow = 1, clock = 0, endShown = false, stats, quipT = 6, banners, cook = null, foam = [];
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16);
const toS = (u, v) => portrait ? [ox + u * K, oy + (D - v) * K] : [ox + v * K, oy + u * K];
const toW = (X, Y) => portrait ? [(X - ox) / K, D - (Y - oy) / K] : [(Y - oy) / K, (X - ox) / K];

function layout() {
  dpr = Math.min(2, window.devicePixelRatio || 1); const W = innerWidth * dpr, H = innerHeight * dpr; portrait = H > W; px = Math.max(1, Math.round(Math.min(W, H) / 430));
  aw = Math.ceil(W / px); ah = Math.ceil(H / px); cv.width = aw; cv.height = ah; cv.style.width = aw * px / dpr + 'px'; cv.style.height = ah * px / dpr + 'px'; g2.imageSmoothingEnabled = false;
  const lo = portrait ? ah : aw, sh = portrait ? aw : ah; K = Math.min(sh / (L + 22), lo / 600); ox = portrait ? (aw - L * K) / 2 : (aw - D * K) / 2; oy = portrait ? (ah - D * K) / 2 : (ah - L * K) / 2;
  if (portrait && ah - D * K > 60) oy = (ah - D * K) * .36; // more room for the castle at the bottom
  shC = document.createElement('canvas'); shC.width = aw; shC.height = ah; shx = shC.getContext('2d'); bakeGround();
}
function vnoise(s) { const r = rngOf(s), n = 64, t = new Float32Array(n * n).map(() => r()); return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), q = (a, b) => t[((b % n + n) % n) * n + (a % n + n) % n]; return (q(xi, yi) * (1 - u) + q(xi + 1, yi) * u) * (1 - v) + (q(xi, yi + 1) * (1 - u) + q(xi + 1, yi + 1) * u) * v; }; }
const GR = ['#40562f', '#506a34', '#647d3a', '#7b9142', '#94a54c', '#aeb95b', '#c9cb72'].map(hx), MU = ['#4b3636', '#614639', '#785942', '#92714f', '#ab8b62'].map(hx), WA = ['#2f5b86', '#3f79a6', '#5b9cc0', '#93c8d8', '#d6eef0'].map(hx), FO = ['#2c3f2c', '#384e30', '#496136', '#5d7540'].map(hx);
function bakeGround() {
  const T = sim.T; ground = document.createElement('canvas'); ground.width = aw; ground.height = ah; gctx = ground.getContext('2d'); const im = gctx.createImageData(aw, ah), d = im.data, n1 = vnoise(seed * 3 + 1), n2 = vnoise(seed * 5 + 2), n3 = vnoise(77);
  const H = T.hill; foam = [];
  for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) {
    const [u, v] = toW(x + .5, y + .5), b = bayer[(y & 3) * 4 + (x & 3)], q = (y * aw + x) * 4; let R_ = GR, t = 2.5 + (n1(x / 58, y / 58) - .5) * 3 + (n2(x / 15, y / 15) - .5) * 1.1;
    const fu = Math.sin((portrait ? v : u) * .9 + n1(x / 40, y / 40) * 3); if (v < 80 + n2(x / 22, y / 22) * 50 && n1(x / 90 + 9, y / 90) > .42) { t += fu * .55 + .5; } // furrows on our fields
    
    const dx = (u - H.u) / H.r, dy = (v - H.v) / H.r, dh = Math.hypot(dx, dy); // hill, lit from the upper left
    if (dh < 1.04) { const h = (a, c) => { const z = Math.hypot(a - H.u, c - H.v) / H.r; return z < 1 ? (1 - z * z) ** 2 : 0; }, [u2, v2] = toW(x + 4, y + 4); const gr = (h(u, v) - h(u2, v2)) * 24; t += -gr * 1.9 + h(u, v) * 1.5; const hh = h(u, v) * 4.2, fr = hh - Math.floor(hh); if (fr < .1 && h(u, v) > .06) t -= 1.1; }
    const kd = kindSoft(T, u, v, n2, x, y);
    if (kd === 1) { R_ = MU; t = 1.7 + (n2(x / 9, y / 6) - .5) * 4; if (n1(x / 11 + 4, y / 7) > .74) { R_ = WA; t = 1.2 + n2(x / 5, y / 3) * 1.4; } }
    if (kd === 2) { R_ = FO; t = 1.3 + (n2(x / 8, y / 8) - .5) * 3; }
    if (kd === 3) { R_ = WA; t = 1.4 + (n2(x / 14, y / 5) - .5) * 2.4; } if (kd === 4) { R_ = MU; t = 2.6; } if (kd === 5) { R_ = WA; t = 4; }
    let i = Math.floor(t + b); i = i < 0 ? 0 : i >= R_.length ? R_.length - 1 : i; let c = R_[i]; const w = 1.0 + (n3(x / 120, y / 120) - .5) * .1 - ((x / aw + y / ah) - 1) * .07; d[q] = c[0] * w * 1.03; d[q + 1] = c[1] * w; d[q + 2] = c[2] * w * .96; d[q + 3] = 255;
  }
  gctx.putImageData(im, 0, 0);
  const r = rngOf(seed * 31 + 5), dot = (x, y, w, h, c) => { gctx.fillStyle = c; gctx.fillRect(x | 0, y | 0, w, h); };
  for (let i = 0; i < aw * ah / 340; i++) { const x = r() * aw, y = r() * ah, [u, v] = toW(x, y), kd = T.kind[T.idx(u, v)]; if (kd && kd !== 2) continue; const z = r(); if (z < .62) { dot(x, y, 1, 2, '#55702f'); dot(x + 2, y - 1, 1, 3, '#b7c25f'); dot(x + 1, y + 1, 1, 1, '#4a6130'); } else if (z < .72) { dot(x, y, 1, 1, ['#f6f0dc', '#f3c64e', '#d9705a'][(r() * 3) | 0]); dot(x, y + 1, 1, 1, '#4a6130'); } else if (z < .77) { dot(x, y, 3, 2, '#a7a3a0'); dot(x, y, 2, 1, '#dcd6cb'); dot(x + 1, y + 2, 4, 1, '#4b4a3c'); } }
  // stream foam points and a plank bridge
  if (T.bridge) { const [x, y] = toS(T.bridge.u, T.bridge.v); const w = portrait ? 11 * K : 13 * K, h = portrait ? 13 * K : 11 * K; for (let k = -1; k <= 1; k += 1) { } gctx.fillStyle = '#3a2a30'; gctx.fillRect((x - w - 1) | 0, (y - h - 1) | 0, 2 * w + 3, 2 * h + 4); for (let a = 0; a < (portrait ? 2 * h : 2 * w); a += 3) { gctx.fillStyle = a % 2 ? '#a5764b' : '#bb8a58'; portrait ? gctx.fillRect((x - w) | 0, (y - h + a) | 0, 2 * w, 2) : gctx.fillRect((x - w + a) | 0, (y - h) | 0, 2, 2 * h); } }
  if (T.stream) for (let i = 0; i < 90; i++) { const k = (r() * (T.stream.length - 1)) | 0, f = r(), a = T.stream[k], b = T.stream[k + 1], u = a[0] + (b[0] - a[0]) * f + (r() - .5) * 9, v = a[1] + (b[1] - a[1]) * f + (r() - .5) * 9; if (T.kind[T.idx(u, v)] !== 3) continue; const [x, y] = toS(u, v); foam.push([x | 0, y | 0, r() * 9]); }
  // track from the castle to the front
  { const c0 = castleAt(), n = 90; for (let i = 0; i < n; i++) { const f = i / n, u = c0.u + (L * .5 - c0.u) * f * f + Math.sin(f * 7 + seed) * 9, v = c0.v + (250 - c0.v) * f, [x, y] = toS(u, v); for (let k = 0; k < 16; k++) { const a = r() * 6.3, z = r() * 6 * (1 - f * .5); dot(x + Math.cos(a) * z, y + Math.sin(a) * z * .7, 2, 1, r() < .5 ? '#b89968' : '#9c7f56'); } } }
  props = []; const addP = (u, v, k, s) => { const [x, y] = toS(u, v); if (x > -20 && y > -10 && x < aw + 20 && y < ah + 30) props.push({ x: x | 0, y: y | 0, k, s }); };
  if (T.wood) { for (let i = 0, m = 0; i < 90 && m < 17; i++) { const u = T.wood.u + (r() - .5) * 2 * T.wood.ru, v = T.wood.v + (r() - .5) * 2 * T.wood.rv, [x, y] = toS(u, v); if (T.kind[T.idx(u, v)] !== 2 || props.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) * 1.3 < 19)) continue; addP(u, v, r() < .3 ? 'fir' : 'oak', (r() * 3) | 0); m++; } }
  const vm = portrait ? [-240, 40, 610, 900] : [-40, 60, 590, 700]; for (let i = 0; i < 70; i++) { const s = r() < .5, v = s ? vm[0] + r() * (vm[1] - vm[0]) : vm[2] + r() * (vm[3] - vm[2]), u = -20 + r() * (L + 40), c = castleAt(), [x, y] = toS(u, v), [cx_, cy_] = toS(c.u, c.v); if (Math.abs(x - cx_) < 78 && y > cy_ - 84 && y < cy_ + 34) continue; if (props.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) < 17)) continue; const [tx_, ty_] = toS(L / 2, D + 6); if (Math.abs(x - tx_) + Math.abs(y - ty_) < 74) continue; const T3 = T.stream && T.kind[T.idx(u, v)] === 3; if (T3) continue; addP(u, v, r() < .4 ? 'fir' : r() < .7 ? 'oak' : 'bush', (r() * 3) | 0); }
  const c = castleAt(); addP(c.u, c.v, 'castle', 0); for (let i = 0; i < 5; i++) addP(L / 2 + (i - 2) * 38 + r() * 8, D + 2 + (i % 2) * 20 - (portrait ? 0 : 16), i === 2 ? 'pavilion' : 'tent', i);
  for (const p of props) p.im = PROP(p.k, p.s); props.sort((a, b) => a.y - b.y);
  for (const p of props) { gctx.fillStyle = 'rgba(42,31,69,.36)'; const im2 = p.im, m = im2.mask; for (const [mx, my] of m) { const h = im2.oy - my; if (h < 0 || h > 60) continue; if ((mx + my) & 1 && h > 6) { } gctx.fillRect(p.x + mx - im2.ox + ((h * .8) | 0), p.y + ((h * .3) | 0), 1, 1); } }
  if (props.length) { const fresh = gctx.getImageData(0, 0, 1, 1); }
}
function castleAt() { return portrait ? { u: L * .42, v: -118 * (ah > 700 ? 1 : .4) } : { u: 128, v: 24 }; }
function kindSoft(T, u, v, n2, x, y) { const e = (n2(x / 6, y / 6) - .5) * 7, k = T.kind[T.idx(u + e, v + e)]; if (k === 3 || (T.stream && k !== 1)) { let m = 1e9; for (let i = 0; i < T.stream.length - 1; i++) m = Math.min(m, segD(u, v, T.stream[i], T.stream[i + 1])); m += e * .25; if (m < 7) return 3; if (m < 8) return 5; if (m < 10) return 4; return k === 3 ? 0 : k; } return k; }
const propCache = {};
function PROP(k, s) {
  const key = k + s; if (propCache[key]) return propCache[key]; const w = k === 'castle' ? 150 : k === 'pavilion' ? 44 : 36, h = k === 'castle' ? 118 : k === 'pavilion' ? 46 : 40, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), r = rngOf(s * 97 + k.length * 13), X = w >> 1, Y = h - (k === 'castle' ? 14 : 4);
  const R = (x, y, a, b, col) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, a, b); };
  const blob = (cx_, cy_, rad, ry, cols) => { for (let y = -ry; y <= ry; y++) for (let x = -rad; x <= rad; x++) { const q = (x * x) / (rad * rad) + (y * y) / (ry * ry) + (r() - .5) * .35; if (q > 1) continue; const l = (-x / rad - y / ry) * .5 + .5 + (r() - .5) * .35, i = clamp(Math.floor(l * cols.length + bayer[((y + 90) & 3) * 4 + ((x + 90) & 3)] - .5), 0, cols.length - 1); R(cx_ + x, cy_ + y, 1, 1, cols[i]); } };
  if (k === 'oak') { const cs = [['#24402f', '#35603a', '#4f8142', '#79a54c', '#b0c65e'], ['#4a3a2c', '#7a5a2f', '#a88236', '#cfae48', '#ecd56e'], ['#2c4630', '#476b38', '#688c42', '#93ad4f', '#c4cb66']][s]; R(X - 1, Y - 9, 3, 10, '#5a3a3a'); R(X - 1, Y - 9, 1, 10, '#8d6246'); blob(X - 4, Y - 17, 7, 6, cs); blob(X + 5, Y - 16, 7, 6, cs); blob(X, Y - 23, 8, 7, cs); }
  if (k === 'fir') { const cs = ['#1f3a3a', '#2c5444', '#3f7350', '#6b9a5a']; R(X, Y - 4, 2, 5, '#5a3a3a'); for (let i = 0; i < 26; i++) { const wd = 1 + ((i % 9) * .75 + i * .16); for (let x = -wd; x <= wd; x++) R(X + x, Y - 30 + i, 1, 1, cs[clamp(((-x / wd + 1) * 1.7 + r() * .9) | 0, 0, 3)]); } }
  if (k === 'bush') blob(X, Y - 4, 7, 5, ['#2f5136', '#4c753c', '#7a9c48', '#aebf5c']);
  if (k === 'tent' || k === 'pavilion') { const p = k === 'pavilion', W2 = p ? 18 : 12, H2 = p ? 17 : 13, y0 = Y; for (let y = 0; y < H2; y++) { const wd = Math.round((y + 1) / H2 * W2); for (let x = -wd; x <= wd; x++) { const st = Math.floor((x / (y + 4)) * 7 + 50) % 2; R(X + x, y0 - H2 - 6 + y, 1, 1, st ? (x < 0 ? '#e8624a' : '#a8323c') : (x < 0 ? '#fff0d4' : '#cbb6a6')); } } for (let x = -W2; x <= W2; x++) R(X + x, y0 - 6, 1, 7, Math.floor((x + 40) / 4) % 2 ? (x < 0 ? '#d2503f' : '#8f2c3a') : (x < 0 ? '#f3e2c6' : '#b9a398')); R(X - 2, y0 - 5, 5, 6, '#3a2433'); R(X, y0 - H2 - 14, 1, 9, '#5a3a3a'); R(X + 1, y0 - H2 - 14, 6, 3, '#ffcf4e'); }
  if (k === 'castle') paintCastle(R, X, Y, r);
  // dark outline and silhouette mask
  const im = g.getImageData(0, 0, w, h), d = im.data, mask = [], a = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 200; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a(x, y)) mask.push([x, y]); const edge = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) edge.push([x, y]); g.fillStyle = '#2b2138'; for (const [x, y] of edge) g.fillRect(x, y, 1, 1);
  return propCache[key] = { c, ox: X, oy: Y, mask };
}
function paintCastle(R, X, Y, r) {
  const wl = ['#6b6480', '#958ca0', '#c4b9b9', '#ecdfca', '#fff4dc'];
  const wall = (x, y, w, h, round) => { for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { let l = round ? 3.7 - (a / w) * 3.4 : 2.9; l += (r() - .5) * .5; const br_ = b % 5 === 4 || (a + ((b / 5) | 0) * 4) % 9 === 0; if (br_ && r() < .7) l -= .8; R(x + a, y + b, 1, 1, wl[clamp(Math.floor(l + bayer[(b & 3) * 4 + (a & 3)]), 0, 4)]); } };
  const cren = (x, y, w) => { for (let a = 0; a < w; a += 6) { R(x + a, y - 4, 4, 4, '#ecdfca'); R(x + a + 3, y - 4, 1, 4, '#958ca0'); } };
  const cone = (x, y, w, h) => { for (let b = 0; b < h; b++) { const wd = Math.round((b + 1) / h * (w / 2 + 2)); for (let a = -wd; a <= wd; a++) { const l = 3.4 - ((a + wd) / (2 * wd + 1)) * 3.2 + (b % 3 === 0 ? -.6 : 0) + bayer[(b & 3) * 4 + (a & 3)] - .5; R(x + a, y - h + b, 1, 1, ['#3a2140', '#7c2f3f', '#b84a3f', '#e2744a', '#f7a868'][clamp(Math.round(l), 0, 4)]); } } R(x, y - h - 8, 1, 8, '#4a3440'); R(x + 1, y - h - 8, 7, 4, '#3f6fd0'); R(x + 1, y - h - 8, 7, 1, '#86b2f4'); };
  const win = (x, y) => { R(x, y, 2, 4, '#3a2a3e'); R(x, y + 1, 1, 2, '#ffd36b'); };
  // hill under it
  // back keep
  wall(X - 14, Y - 72, 30, 44); R(X - 17, Y - 78, 36, 8, '#7a5038'); for (let a = 0; a < 36; a += 3) R(X - 17 + a, Y - 78, 1, 8, '#a7704a'); R(X - 17, Y - 70, 36, 1, '#3a2a3e'); for (let b = 0; b < 15; b++) { const wd = 19 - b; for (let a = -wd; a <= wd; a++) R(X + 1 + a, Y - 79 - b, 1, 1, ['#3a2140', '#7c2f3f', '#b84a3f', '#e2744a'][clamp(3 - (((a + wd) / (2 * wd + 1)) * 3.4) - (b % 3 === 0 ? .6 : 0) + .4 | 0, 0, 3)]); } R(X + 1, Y - 104, 1, 11, '#4a3440'); R(X + 2, Y - 104, 11, 6, '#3f6fd0'); R(X + 2, Y - 104, 11, 1, '#86b2f4'); R(X + 5, Y - 102, 4, 2, '#ffcf4e'); win(X - 8, Y - 62); win(X, Y - 62); win(X + 8, Y - 62); win(X - 4, Y - 50); win(X + 5, Y - 50);
  // hall behind the wall
  wall(X + 18, Y - 44, 28, 20); for (let b = 0; b < 11; b++) R(X + 16 + b * .6, Y - 45 - b, 32 - b * 1.2, 1, b % 3 ? '#c55a40' : '#8f3a3f'); win(X + 24, Y - 38); win(X + 32, Y - 38); win(X + 40, Y - 38);
  R(X - 44, Y - 42, 22, 18, '#e8d9b8'); R(X - 44, Y - 42, 22, 1, '#7a5038'); for (let b = 0; b < 9; b++) R(X - 46 + b, Y - 43 - b, 26 - b * 2, 1, b % 2 ? '#d9b04c' : '#b98a3c'); R(X - 34, Y - 42, 1, 18, '#7a5038'); win(X - 41, Y - 37); win(X - 29, Y - 37); R(X - 26, Y - 58, 4, 9, '#a59a9c');
  // curtain wall, towers, gate
  wall(X - 56, Y - 24, 112, 24); cren(X - 56, Y - 24, 112); R(X - 56, Y - 1, 112, 1, '#5a5470');
  wall(X - 66, Y - 42, 18, 42, 1); cren(X - 66, Y - 42, 18); cone(X - 57, Y - 42, 18, 20); win(X - 59, Y - 32); win(X - 59, Y - 16);
  wall(X + 48, Y - 46, 18, 46, 1); cren(X + 48, Y - 46, 18); cone(X + 57, Y - 46, 18, 22); win(X + 55, Y - 36); win(X + 55, Y - 18);
  wall(X - 13, Y - 34, 26, 34); cren(X - 13, Y - 34, 26); R(X - 6, Y - 16, 12, 16, '#2b2138'); R(X - 5, Y - 18, 10, 2, '#2b2138'); for (let a = -5; a < 6; a += 3) R(X + a, Y - 16, 1, 9, '#7a7488'); R(X - 6, Y - 11, 12, 1, '#7a7488'); R(X - 4, Y - 29, 8, 8, '#3f6fd0'); R(X - 2, Y - 27, 4, 3, '#ffcf4e');
  for (let i = 0; i < 26; i++) { const x = X - 64 + r() * 128; if (Math.abs(x - X) > 9) R(x, Y - 1 + r() * 2, 2, 2, ['#4c753c', '#7a9c48', '#aebf5c'][(r() * 3) | 0]); }
  for (let y = 0; y < 10; y++) R(X - 6 - y * .3, Y + y, 12 + y * .6, 1, y % 2 ? '#b89968' : '#a5875c');
}

// ---------- particles, small things
const part = (x, y, vx, vy, life, col, s, grav) => { if (parts.length < 520) parts.push({ x, y, vx, vy, t: 0, life, col, s, g: grav || 0 }); };
const DUST = ['#cdb98a', '#b8a272', '#dccb9f'];
const dust = (x, y, n, sp) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, s = Math.random() * sp; part(x, y - 1, Math.cos(a) * s, Math.sin(a) * s * .6 - 5, .4 + Math.random() * .7, DUST[(Math.random() * 3) | 0], 1 + (Math.random() * 2.4 | 0), -4); } };
const bake = (x, y, w, h, c) => { gctx.fillStyle = c; gctx.fillRect(x | 0, y | 0, w, h); };
let wear = 0;
function litter(e) { const [x, y] = toS(e.x, e.y), z = Math.random(); if (e.type === SPEAR) { bake(x, y, 9, 1, '#6d4a3c'); bake(x + 9, y, 1, 1, '#dfe6ea'); } if (z < .5) { bake(x, y - 2, 3, 5, '#3a3040'); bake(x - 1, y - 1, 5, 3, '#3a3040'); bake(x, y - 1, 3, 3, css(COAT[e.team][0])); bake(x, y - 1, 2, 1, css(COAT[e.team][1])); if (z < .15) bake(x + 1, y, 1, 1, '#e2b04a'); } else if (z < .8) { bake(x, y, 5, 1, '#8f6a34'); bake(x + 1, y - 1, 3, 1, '#ecc75e'); } }

const QU = { rout: ['Nechal jsem doma oheň!', 'Mně volali!', 'Já jsem jen pekař!', 'Jdu pro posily!', 'Viděl někdo korouhev?'], rally: ['Tak jo, ještě chvíli.', 'Já jen vázal botu.', 'Pán je tady!', 'Zpátky! Teda dopředu!'], horse: ['S dovolením!', 'Uhni, pěší!'], spear: ['Stojím, kde mě postavili.', 'Přes kopí nikdo nechoď.'], plant: ['Dýchat!', 'K praporu!', 'Držet a nadechnout!'], soup: ['Polívka pomohla.', 'Kuchař říkal, že můžu.'], hoarse: ['Tohle už jsme slyšeli.', 'Pane, mluvíš chraptivě.'], red: ['Kde je kníže?', 'Za husu a zpět!'] };
let bub = null; function quip(kind, u, v, force) { if (mode !== 'play' || (!force && clock < quipT)) return; const a = QU[kind], s = a[(Math.random() * a.length) | 0], [x, y] = toS(u, v); quipT = clock + 6 + Math.random() * 4; bub = { u, v, t: 2.4 }; const el = $('bub'); el.textContent = s; el.style.opacity = 1; placeBub(); }
function placeBub() { const [x, y] = toS(bub.u, bub.v), s = px / dpr, el = $('bub'), w = el.offsetWidth / 2 + 6; el.style.transform = `translate(${clamp(x * s, w, innerWidth - w)}px,${Math.max(30, (y - 26) * s)}px) translate(-50%,-100%)`; }

// ---------- hints, one at a time
let hq = [], hNow = null, seen = {}; const hint = (id, txt, dur, done) => { if (seen[id]) return; seen[id] = 1; hq.push({ id, txt, dur: dur || 5, done, t: 0 }); };
function hints(dt) {
  if (sim.over) { hq = []; hNow = null; $('hint').classList.remove('on'); return; }
  const el = $('hint'); if (!hNow && hq.length) { hNow = hq.shift(); el.textContent = hNow.txt; el.classList.add('on'); }
  if (hNow) { hNow.t += dt; if ((hNow.done && hNow.t > .8 && hNow.done()) || hNow.t > hNow.dur) { hNow = null; if (!hq.length) el.classList.remove('on'); else el.classList.remove('on'); } }
}

// ---------- sound
let AC = null, AU = {}; function audio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { AC = new C(); } catch (e) { return; }
  const m = AU.m = AC.createGain(); m.gain.value = muted ? 0 : .8; const cp = AC.createDynamicsCompressor(); m.connect(cp); cp.connect(AC.destination);
  const len = AC.sampleRate * 3, b = AU.noise = AC.createBuffer(1, len, AC.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < len; i++) { l = l * .6 + (Math.random() * 2 - 1) * .4; d[i] = l; }
  const loop = (f, q, rate) => { const s = AC.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; const bf = AC.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = f; bf.Q.value = q; const g = AC.createGain(); g.gain.value = 0; s.connect(bf); bf.connect(g); g.connect(m); s.start(); return { g, bf }; };
  AU.mur = loop(420, .9, .8); AU.mur2 = loop(950, 2.2, 1); AU.low = loop(110, 1.5, .5); AU.breath = loop(240, 3, .6);
}
const now = () => AC.currentTime;
function noise(f, q, vol, dur, type, f2, delay) { if (!AC || muted) return; const s = AC.createBufferSource(); s.buffer = AU.noise; s.loop = true; const b = AC.createBiquadFilter(), g = AC.createGain(), t = now() + (delay || 0); b.type = type || 'bandpass'; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dur); b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.06, dur * .2)); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(b); b.connect(g); g.connect(AU.m); s.start(t, Math.random() * 2); s.stop(t + dur + .05); }
function tone(f, vol, dur, type, f2, delay, lp) { if (!AC || muted) return; const o = AC.createOscillator(), g = AC.createGain(), t = now() + (delay || 0); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + dur); let out = g; if (lp) { const b = AC.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = lp; g.connect(b); out = b; } o.connect(g); out.connect(AU.m); o.start(t); o.stop(t + dur + .05); }
const roar = (p, team, d) => { for (let i = 0; i < 4 + p * 5; i++) { const f = (team ? 118 : 150) * (1 + Math.random() * .5); tone(f, .035 + .03 * p, .8 + p * .9, 'sawtooth', f * (.72 + Math.random() * .2), (d || 0) + Math.random() * .16, 900); } noise(620, 1.1, .3 + .4 * p, .9 + p, 'bandpass', 380, d); };
const horn = (f, d, v) => { for (const k of [1, 1.005, 2.01]) { tone(f * k, .09 * (v || 1) / (k > 1.5 ? 2 : 1), 1.1, 'sawtooth', f * k * 1.01, d, 1100); } };
const drum = (d) => { tone(95, .5, .28, 'sine', 45, d); noise(180, 1, .2, .12, 'lowpass', 0, d); };
const bell = (d) => { for (const [k, v] of [[1, .2], [2.02, .12], [2.98, .1], [4.2, .05]]) tone(392 * k, v, 2.4, 'sine', 0, d); };
let clinkT = 0; function clink(n) { if (clock < clinkT) return; clinkT = clock + .05 + Math.random() * .09; const f = 1500 + Math.random() * 2600; tone(f, .035, .09, 'triangle', f * .8); if (Math.random() < .5) noise(320 + Math.random() * 300, 2, .12, .07); }
function ambience() {
  if (!AC || !sim) return; let e = 0, r = 0; for (let i = 0; i < sim.n; i++) { if (sim.A.st[i] === LINE && sim.A.ed[i] < 14) e++; else if (sim.A.st[i] === ROUT) r++; } if (mode === 'title') e = 8; const t = now(), q = paused ? .15 : 1, lo = sim.lords[0];
  AU.mur.g.gain.setTargetAtTime((.05 + Math.min(e, 150) / 150 * .3) * q, t, .3); AU.mur.bf.frequency.setTargetAtTime(380 + r * 4, t, .5); AU.mur2.g.gain.setTargetAtTime((Math.min(r, 90) / 90 * .22 + e / 150 * .05) * q, t, .3); AU.mur2.bf.frequency.setTargetAtTime(800 + r * 6, t, .4); AU.low.g.gain.setTargetAtTime(Math.min(e, 150) / 150 * .4 * q, t, .4);
  AU.breath.g.gain.setTargetAtTime(lo.breath * .8 * q, t, .1); AU.breath.bf.frequency.setTargetAtTime(170 + lo.breath * 330, t, .1);
}
function setMute(m) { muted = m; if (AC) AU.m.gain.setTargetAtTime(m ? 0 : .8, now(), .03); $('snd').classList.toggle('off', m); }

// ---------- events from the simulation
const SH_ = (a) => { if (!calm) shake = Math.min(7, Math.max(shake, a)); };
function events() {
  const lo = sim.lords[0]; let soup = 0;
  for (const e of sim.ev) { const [x, y] = e.x !== undefined ? toS(e.x, e.y) : [0, 0];
    switch (e.k) {
      case 'fall': dust(x, y, e.h ? 7 : 4, 30); part(x, y - 10, (Math.random() - .5) * 50, -46, .8, e.type === FOOT ? '#ecc75e' : '#aeb9cc', 3, 130); if (e.h || Math.random() < .4) noise(170, 1, .3, .16, 'lowpass'); clink(); break;
      case 'litter': litter(e); break;
      case 'hit': if (Math.random() < .4) dust(x, y, 1, 24); clink(); break;
      case 'ram': dust(x, y, 6, 50); SH_(1.6); noise(140, 1, .4, .16, 'lowpass'); clink(); break;
      case 'arrow': if (Math.random() < .5) { bake(x, y - 3, 1, 3, '#6d4a3c'); bake(x, y - 4, 1, 1, e.team ? '#fff' : '#f3e6c8'); } if (Math.random() < .3) { dust(x, y, 1, 10); noise(900, 2, .05, .05); } break;
      case 'volley': noise(1800, 1.4, .16, .55, 'bandpass', 700); tone(210, .05, .12, 'triangle', 120); break;
      case 'plant': if (e.team === 0) { dust(x, y, 8, 26); noise(150, 1, .4, .14, 'lowpass'); tone(130, .25, .16, 'sine', 70); quip('plant', e.x, e.y); } break;
      case 'surge': if (e.n > 6) { roar(e.p, e.team); dust(x, y, 14 + e.p * 22 | 0, 80); if (e.team === 0) { SH_(2 + e.p * 4); stats.surges++; } else SH_(1.2); } break;
      case 'charge': horn(e.team ? 233 : 311, 0, .9); roar(.6, e.team, .2); for (let i = 0; i < 12; i++) noise(130, 1, .3, .08, 'lowpass', 0, .1 + i * .13); SH_(3); quip('horse', e.x, e.y); if (!e.team) stats.charges++; break;
      case 'aim': hint('aim', 'Jejich lučištníci míří na tebe. Ujeď ze stínu.', 4.5); noise(2600, 5, .1, .5, 'bandpass', 1500); break;
      case 'lordhit': SH_(4); tone(500, .16, .3, 'square', 180, 0, 1500); dust(x, y, 6, 40); break;
      case 'bare': if (e.team === 0) { hint('bare', 'Tvoje stráž je pryč. Drž se za svými.', 5); bell(0); } else hint('bare1', 'Kníže přišel o stráž. Jdi po něm!', 5); break;
      case 'crisis': horn(196, 0); horn(196, .7); hint('crisis', 'Dvě rány naráz: kníže a jejich jízda jinde. Vyber si.', 6); bell(.6); break;
      case 'redhorse': horn(196, 0); break;
      case 'reserve': for (let i = 0; i < 12; i++) drum(i * .42 + (i % 4 === 3 ? -.12 : 0)); horn(147, .2); hint('reserve', 'Z tábora jde záloha. Prolom je dřív, než dojde.', 6); break;
      case 'climax': horn(165, 0); horn(220, .8); horn(165, 1.6); bell(.4); hint('climax', 'Kníže jede na tebe. Korouhev proti korouhvi!', 6); break;
      case 'flee': hint('flee', 'Kníže couvá. Dokud je zezadu volno, uteče ti.', 5); break;
      case 'rally': for (let i = 0; i < 3; i++) part(x + (Math.random() - .5) * 6, y - 14, (Math.random() - .5) * 14, -22, .6, '#ffcf4e', 1, 10); if (!e.team) { stats.rally++; if (Math.random() < .3) quip('rally', e.x, e.y); } break;
      case 'banner': slow = .28; SH_(7); noise(120, 1, .8, .7, 'lowpass'); tone(110, .5, .9, 'sine', 40); if (e.team) { roar(1, 0, .5); roar(1, 0, 1.6); for (let i = 0; i < 5; i++) bell(1.2 + i * .8); horn(311, 1.2); horn(392, 1.9); } else { roar(.8, 1, .6); horn(147, 1.2); horn(123, 2.1); } dust(x, y, 40, 70); break;
    } }
  sim.ev.length = 0;
}
function teach(dt) {
  if (mode !== 'play' || sim.over) return; const lo = sim.lords[0], t = sim.t;
  hint('ride', 'Táhni po poli. Pán s korouhví jede za tebou.', 9, () => stats.rode > 90); if (stats.rode > 90) hint('hold', 'Drž na místě u řady. Muži se srazí a nabírají dech.', 12, () => lo.breath > .55); if (lo.breath > .55) hint('rel', 'Teď pusť!', 6, () => stats.surges > 0); if (stats.surges > 0) hint('lead', 'Hned táhni dál a veď je skrz. Kde tě nevidí, ztrácejí odvahu.', 7);
  if (t > 26 && !sim.log.horse) hint('horse', 'Projeď kolem své jízdy. Přidá se, a když pustíš, zaútočí.', 6); if (t > 40 && (sim.log.r1 || 0) > 12) hint('turn', 'Jsi skrz? Zahni do boku. Strach se šíří od souseda k sousedovi.', 6); if (lo.planted > 2 && lo.voice < .25) { hint('hoarse', 'Tady tě už slyšeli dost. Zkus jiné místo.', 5); quip('hoarse', lo.x, lo.y); }
}

// ---------- frame
const buckets = [], order = []; let bcount;
const F1 = (v) => Math.round(v);
function dirOf(u, v) { const sx = portrait ? u : v, sy = portrait ? -v : u; return Math.abs(sx) >= Math.abs(sy) * .9 ? (sx >= 0 ? 0 : 3) : sy < 0 ? 1 : 2; }
function draw(al, dt) {
  const A = sim.A, n = sim.n, g = g2; g.drawImage(ground, 0, 0); const T = clock;
  for (const f of foam) { const p = (T * .8 + f[2]) % 3; if (p < 1) { g.fillStyle = p < .5 ? '#d6eef0' : '#93c8d8'; g.fillRect(f[0] + (p * 3 | 0), f[1], 2, 1); } }
  // where my voice carries: warm, slightly trodden light on the grass
  const lo = sim.lords[0]; if (lo.alive && mode === 'play') { const [x, y] = toS(lo.px + (lo.x - lo.px) * al, lo.py + (lo.y - lo.py) * al), r = sim.seeR(lo) * K; g.fillStyle = lo.breath > .05 ? '#ffe9a0' : '#f4e3a4'; const v = .25 + .75 * lo.voice, m = lo.planted ? 1 : .55; for (let i = 0; i < 64; i++) { const a = i / 64 * 6.2832 + (lo.planted ? 0 : T * .15); if (i / 64 > v && lo.voice < .97) continue; if (!lo.planted && i & 1) continue; const rr = r * (lo.planted ? 1 - .12 * lo.breath + Math.sin(T * 5 + i) * .008 : 1); g.fillRect(x + Math.cos(a) * rr | 0, y + Math.sin(a) * rr | 0, 2, 1); } }
  for (const m of sim.marks) { const [x, y] = toS(m.x, m.y), q = 1 - m.t / 2.7, r = 19 * K * (1.5 - .5 * Math.min(1, q * 1.5)); g.fillStyle = '#3a1230'; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (a * a + b * b < r * r && ((a | 0) + (b | 0)) % 2 === 0) g.fillRect((x + a) | 0, (y + b) | 0, 1, 1); g.fillStyle = '#ff6a4a'; for (let i = 0; i < 30; i++) { if ((i + (T * 12 | 0)) % 3 === 0) continue; const a = i / 30 * 6.2832; g.fillRect(x + Math.cos(a) * r | 0, y + Math.sin(a) * r | 0, 2, 2); } }
  // collect men, sort by row
  if (!bcount || bcount.length !== ah + 80) { bcount = new Int16Array(ah + 80).fill(-1); } bcount.fill(-1); const nx = draw.nx || (draw.nx = new Int16Array(CAP + 10)), PX = draw.px || (draw.px = new Int16Array(CAP + 10)), PY = draw.py || (draw.py = new Int16Array(CAP + 10)), FR = draw.fr || (draw.fr = new Int16Array(CAP + 10)), RW = draw.rw || (draw.rw = new Int16Array(CAP + 10));
  shx.clearRect(0, 0, aw, ah);
  const push = (i, x, y, kind, team, pose, d, tint) => { if (x < -20 || x > aw + 20 || y < -4 || y > ah + 30) return; PX[i] = x; PY[i] = y; FR[i] = pose * 4 + d; RW[i] = (kind * 2 + team) * TINTS + tint; const b = clamp(y + 20, 0, ah + 79); nx[i] = bcount[b]; bcount[b] = i; shx.drawImage(AT.shadow, FR[i] * AT.shW, kind * SH, AT.shW, SH, x - OX + 4, y - OY, AT.shW, SH); };
  const vis = lo.alive ? sim.seeR(lo) : 0, won = sim.over === 1, lost = sim.over === 2;
  for (let i = 0; i < n; i++) { const st = A.st[i]; if (st === GONE || st === HOME) continue; const u = A.px[i] + (A.x[i] - A.px[i]) * al, v = A.py[i] + (A.y[i] - A.py[i]) * al, t = A.team[i], f = sim.F[t], ty = A.type[i], vx = A.vx[i], vy = A.vy[i], sp = Math.hypot(vx, vy), c = A.c[i]; let [x, y] = toS(u, v); x = Math.round(x); y = Math.round(y);
    let pose = 0, d, tint = c > .47 ? 0 : c > .25 ? 1 : 2; const ph = (T * (sp > 34 ? 9 : 5) + A.jit[i] * 7) | 0;
    if (st === DOWN) { pose = Math.hypot(vx, vy) > 6 || A.tm[i] < 0 ? 9 : 10; d = A.jit[i] < .5 ? 0 : 3; tint = 1; if (sp > 6) y -= Math.min(5, sp * .12) | 0; }
    else if (st === ROUT) { pose = 6 + (ph & 1); d = dirOf(vx, vy); tint = 2; if (ph & 1) y--; }
    else if (st === LIMP) { pose = ph & 1 ? 5 : 1; d = dirOf(vx, vy); tint = 2; }
    else { const run = A.sg[i] > 0, eng = A.ed[i] < 14 && sim.started; d = sp > 16 && !eng ? dirOf(vx, vy) : dirOf(0, f);
      if (sim.over) { if ((won && t === 0) || (lost && t === 1)) { pose = ((T * 4 + A.jit[i] * 9) | 0) % 3 ? 8 : 0; if (pose === 8 && ((T * 8 + A.jit[i] * 5) | 0) & 1) y -= 2; tint = 0; d = portrait ? (i % 3 ? 2 : 0) : i & 1 ? 0 : 2; } }
      else if (!sim.started) { pose = (T * .7 + A.jit[i] * 13) % 5 < .7 && ty !== HORSE ? 8 : 0; if (pose && ((T * 7) | 0) & 1) y--; }
      else if (ty === HORSE) { pose = A.fol[i] >= 2 ? 6 + (ph & 1) : sp > 14 ? 1 + (ph & 1) : A.hit[i] > 0 ? 4 : 0; if (pose && ph & 1) y--; }
      else if (ty === BOW) pose = A.hit[i] > 0 || (t && sim.marks.length && sim.marks[0].t > .8) ? 4 : sp > 9 ? 1 + (ph & 1) : c < .3 ? 5 : 0;
      else if (A.br[i] > .1 && !run) { pose = 3; const j = A.br[i]; if (Math.sin(T * (5 + j * 9) + A.jit[i] * 6) > .55) { if (portrait) y += f; else x -= f; } if (Math.random() < dt * j * 1.1) part(x + (portrait ? 0 : 3 * f), y - 9, portrait ? 4 : 10 * f, -7, .5, '#f3eee0', 1, 0); }
      else if (A.hit[i] > 0) { pose = 4; const j = portrait ? 0 : f; x += j * 2; if (portrait) y -= f * 2; }
      else if (run) { pose = 6 + (ph & 1); if (Math.random() < dt * 1.5) dust(x, y, 1, 14); }
      else if (c < .3) { pose = 5; if (((T * .6 + A.jit[i] * 5) % 2.2) < 1) d = d === 0 ? 3 : d === 3 ? 0 : d === 1 ? 2 : 1; }
      else if (sp > 13) pose = 1 + (ph & 1); else if (eng) pose = ((T * 1.6 + A.jit[i] * 9) % 2) < .7 ? 3 : 0; else if (t === 0 && lo.moved < .3 && Math.hypot(u - lo.x, v - lo.y) < 46 && ((T * 2 + A.jit[i] * 5) % 2) < 1) { pose = 8; if (((T * 8) | 0) & 1) y--; } }
    push(i, x, y, ty, t, pose, d === undefined ? 0 : d, ty === GUARD ? 0 : tint);
  }
  // lords
  for (const L_ of sim.lords) { const i = CAP + L_.team; let [x, y] = toS(L_.px + (L_.x - L_.px) * al, L_.py + (L_.y - L_.py) * al); x = Math.round(x); y = Math.round(y); const sp = Math.hypot(L_.vx, L_.vy), ph = (T * 9) | 0; let d; if (sp > 12) L_.face = dirOf(L_.vx, L_.vy); d = L_.face === undefined ? dirOf(0, sim.F[L_.team]) : L_.face; L_.sx = x; L_.sy = y; const gone = !L_.alive && L_.team === 1; push(i, x, y - (sp > 12 && ph & 1 ? 1 : 0), 5 + L_.team, L_.team, gone ? 10 : sp > 12 ? 6 + (ph & 1) : 0, d, 0); }
  if (cook) { const k = CAP + 2; push(k, Math.round(cook.x), Math.round(cook.y), 7, 0, cook.walk ? 1 + ((T * 6 | 0) & 1) : cook.up ? 8 : 0, cook.d || 0, 0); }
  g.globalAlpha = .34; g.drawImage(shC, 0, 0); g.globalAlpha = 1;
  let pi = 0; for (let b = 0; b < bcount.length; b++) { while (pi < props.length && props[pi].y + 20 <= b) { const p = props[pi++], im = p.im; g.drawImage(im.c, p.x - im.ox, p.y - im.oy); } for (let i = bcount[b]; i >= 0; i = nx[i]) g.drawImage(AT.body, FR[i] * SW, RW[i] * SH, SW, SH, PX[i] - OX, PY[i] - OY, SW, SH); }
  while (pi < props.length) { const p = props[pi++], im = p.im; g.drawImage(im.c, p.x - im.ox, p.y - im.oy); }
  // smoke from the kitchen
  if (Math.random() < dt * 5) { const p = props.find((q) => q.k === 'castle'); if (p) part(p.x - 24, p.y - 58, 3 + Math.random() * 4, -9, 2.6, '#e6dfd6', 2, -1); }
  for (const a of sim.arrows) { if (a.t < 0) continue; const q = a.t / a.d, h = Math.sin(q * Math.PI) * 46, [x, y] = toS(a.x0 + (a.x - a.x0) * q, a.y0 + (a.y - a.y0) * q), q2 = q - .05, h2 = Math.sin(q2 * Math.PI) * 46, [x2, y2] = toS(a.x0 + (a.x - a.x0) * q2, a.y0 + (a.y - a.y0) * q2); g.fillStyle = 'rgba(42,31,69,.35)'; g.fillRect(x | 0, y | 0, 2, 1); const dx = x - x2, dy = (y - h) - (y2 - h2), m = Math.hypot(dx, dy) || 1; for (let i = 0; i < 6; i++) { g.fillStyle = i === 0 ? '#eef2f5' : i > 4 ? (a.team ? '#ff8a62' : '#9cc3ff') : '#5a3a3a'; g.fillRect((x - dx / m * i) | 0, (y - h - dy / m * i) | 0, 1, 1); } }
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; if (p.t > p.life) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const s = p.t / p.life > .65 ? Math.max(1, p.s - 1) : p.s; g.fillStyle = p.col; g.fillRect(p.x | 0, p.y | 0, s, s); }
  flag(sim.lords[1], T, dt); flag(sim.lords[0], T, dt);
}
function flag(L_, T, dt) {
  const g = g2, t = L_.team, x = L_.sx - 3, y0 = L_.sy - 13, big = t ? 0 : 2; L_.dip = (L_.dip || 0) + ((L_.planted && !sim.over ? 5 * L_.breath : 0) - (L_.dip || 0)) * .2; let fall = 0; if (!L_.alive) { L_.fallT = Math.min(1, (L_.fallT || 0) + dt * 1.6); fall = L_.fallT * L_.fallT; if (L_.fallT === 1 && !L_.thud) { L_.thud = 1; dust(L_.sx + 24, L_.sy, 20, 50); SH_(4); } }
  const len = 30 + big, ang = -Math.PI / 2 + fall * 1.62, X0 = x, Y0 = y0 + 10 + fall * 4 - L_.dip * -.4, cs = Math.cos(ang), sn = Math.sin(ang);
  for (let i = 0; i <= len; i++) { const a = X0 + cs * i, b = Y0 + sn * i; g.fillStyle = '#2b2138'; g.fillRect((a | 0) - 1, b | 0, 3, 1); } for (let i = 0; i <= len; i++) { g.fillStyle = i % 7 < 3 ? '#e9c987' : '#b78a58'; g.fillRect((X0 + cs * i) | 0, (Y0 + sn * i) | 0, 1, 1); }
  const tx = X0 + cs * len, ty = Y0 + sn * len; g.fillStyle = '#ffcf4e'; g.fillRect((tx | 0) - 1, (ty | 0) - 3, 3, 3);
  if (fall > .9) { const c = COAT[t]; for (let i = 0; i < 24; i++) for (let j = 0; j < 7; j++) { g.fillStyle = css(c[(i + j * 2 >> 2) % 3]); g.fillRect((tx - i) | 0, (ty + 2 + j) | 0, 1, 1); } return; }
  const w = 25 + big, h = 16 + (big >> 1), sp = Math.hypot(L_.vx, L_.vy), amp = 1.6 + Math.min(1.6, sp / 70), fr = 7 + sp / 20, dr = L_.dip * .9, C = COAT[t], EM = t ? GOOSE : CARP, dirx = 1; const full = L_.breath > .93 && Math.sin(T * 22) > 0;
  for (let i = -1; i <= w; i++) { const wv = Math.sin(T * fr - i * .42) * amp * (i / w) + dr * (i / w), top = (ty + 1 + wv + (i / w) * 1.5) | 0, sh = Math.cos(T * fr - i * .42), hh = i > w - 5 ? h : h; for (let j = -1; j <= hh; j++) { const notch = i > w - 6 && Math.abs(j - h / 2) < (i - (w - 6)) * 1.0; if (notch) continue; const X = (tx + 1 + i * dirx) | 0, Y = top + j; if (i === -1 || j === -1 || j === hh || i === w) { g.fillStyle = '#2b2138'; g.fillRect(X, Y, 1, 1); continue; } let c = sh > .45 ? C[2] : sh < -.5 ? C[0] : C[1]; if (j === 0 || j === h - 1) c = GOLDC; const a = i - 4, b = j - ((h - EM.length) >> 1); if (b >= 0 && b < EM.length && a >= 0 && a < 15) { const m = EM[b][a]; if (m === 'o') c = sh < -.5 ? hx('#e0a63a') : GOLDC; if (m === 'O') c = hx('#c98a2e'); if (m === 'w') c = sh < -.5 ? hx('#d9ccd0') : [255, 250, 240]; if (m === 'x') c = INK; if (m === 'y') c = hx('#ffb03a'); } if (full) c = mix(c, [255, 250, 210], .55); g.fillStyle = css(c); g.fillRect(X, Y, 1, 1); } }
}

let last = 0, acc = 0, simMs = 0, drawMs = 0, wearT = 0, ambT = 0;
function frame(ts) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts; if (!sim) return;
  if (innerWidth !== frame.w || innerHeight !== frame.h) { frame.w = innerWidth; frame.h = innerHeight; layout(); }
  if (!paused) { clock += dt; const sl = slow; slow = Math.min(1, slow + dt * .5); acc += dt * (sl < 1 ? sl : 1); const t0 = performance.now(); let k = 0; while (acc >= DT && k++ < 3) { tick(); acc -= DT; } if (acc > DT) acc = 0; simMs = simMs * .95 + (performance.now() - t0) * .05; hints(dt); teach(dt); if (bub) { bub.t -= dt; if (bub.t < 0) { bub = null; $('bub').style.opacity = 0; } } }
  const t1 = performance.now(); draw(clamp(acc / DT, 0, 1), paused ? 0 : dt); if (paused && loupe) drawLoupe(); drawMs = drawMs * .95 + (performance.now() - t1) * .05;
  if (shake > .2 && !paused) { shake *= Math.exp(-dt * 7); const s = px / dpr; cv.style.transform = `translate(${Math.round((Math.random() - .5) * shake) * s}px,${Math.round((Math.random() - .5) * shake) * s}px)`; } else if (shake) { shake = 0; cv.style.transform = ''; }
  if ((ambT -= dt) < 0) { ambT = .15; ambience(); }
}
function tick() {
  const lo = sim.lords[0]; sim.step(); if (sim.started) { stats.rode += Math.hypot(lo.x - lo.px, lo.y - lo.py); }
  events(); const A = sim.A;
  for (let k = 0; k < 5; k++) { const i = (Math.random() * sim.n) | 0; if (A.st[i] < DOWN && sim.started && (A.ed[i] < 15 || A.st[i] === ROUT || A.type[i] === HORSE) && (Math.abs(A.vx[i]) + Math.abs(A.vy[i]) > 3)) { const [x, y] = toS(A.x[i], A.y[i]); if (sim.T.kind[sim.T.idx(A.x[i], A.y[i])] !== 3) bake(x + Math.random() * 6 - 3, y + Math.random() * 3, 2, 1, Math.random() < .5 ? '#8d7a48' : '#77673f'); } }
  { const i = (Math.random() * sim.n) | 0; if (sim.t > 9 && A.st[i] === ROUT) quip(A.team[i] ? 'red' : 'rout', A.x[i], A.y[i]); else if (A.st[i] === LINE && A.type[i] === SPEAR && !A.team[i] && A.c[i] < .2 && A.ed[i] < 14) quip('spear', A.x[i], A.y[i]); else if (A.st[i] === LINE && A.res[i] && !A.team[i] && sim.t > 25) quip('soup', A.x[i], A.y[i]); }
  if (sim.over) after();
}
function after() {
  const t = sim.overT, lo = sim.lords[0]; if (sim.over === 2 && t > 2.2) { if (!cook) { const c = castleAt(), [x, y] = toS(portrait ? c.u : lo.x + (lo.x > 210 ? -60 : 60), portrait ? c.v + 10 : -10); cook = { x, y }; } const gx = lo.sx - 17, gy = lo.sy + 3, dx = gx - cook.x, dy = gy - cook.y, d = Math.hypot(dx, dy); cook.walk = d > 3; if (d > 3) { const s = Math.max(1.4, d / 60); cook.x += dx / d * s; cook.y += dy / d * s; cook.d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 3) : dy < 0 ? 1 : 2; } else { cook.d = 0; if (!cook.said) { cook.said = 1; const el = $('bub'); el.textContent = 'Pane… polívka pro tři sta lidí. Kde jsou?'; const [u, v] = toW(cook.x, cook.y); bub = { u, v, t: 60 }; el.style.opacity = 1; placeBub(); } } }
  if (t > (sim.over === 1 ? 6.5 : 8.5) && !endShown) { endShown = true; showEnd(); }
}
const WHY = { 2: { arrow: 'Stál jsi dlouho na jednom místě a jejich lučištníci si toho všimli.', melee: 'Stráž padla a ty jsi zůstal mezi nimi sám.', army: 'Muži tě moc dlouho neviděli. Tak se šli zeptat domů.' }, 1: { melee: 'Husa spadla do trávy a odvaha s ní. Zprávu si předali po celé řadě.', arrow: 'Tví lučištníci trefili, kam jsi ukázal: přímo ke knížeti.', army: 'Jejich řada povolila jako rukáv. Kníže už neměl koho vést.' } };
function showEnd() { const w = sim.over === 1, m = (sim.t / 60) | 0, s = String((sim.t % 60) | 0).padStart(2, '0'); $('eh').textContent = w ? 'Pole je tvoje' : 'Korouhev padla'; $('ep').textContent = WHY[sim.over][sim.why] || ''; $('es').textContent = `Bitva ${m}:${s} · výpadů ${stats.surges} · vrácených ze strachu ${stats.rally}`; $('end').classList.add('on'); $('end').classList.toggle('low', !w || sim.lords[0].sy < ah * .5); }

const DN = { hrr: ['Kníže Zdivoch', 'Prchlivý. Útočí brzo a často, ale nenechá své vydechnout.'], 'lstivý': ['Kníže Hanibor', 'Lstivý. Udeří vždycky tam, kde zrovna nejsi.'], 'paličák': ['Kníže Tvrdoň', 'Paličatý. Do stejného místa buší, dokud nepovolí.'] };
function start(s, go) { seed = s || ((Math.random() * 1e6) | 0) + 1; sim = makeSim(seed); stats = { rode: 0, surges: 0, charges: 0, rally: 0 }; parts = []; cook = null; endShown = false; hq = []; hNow = null; bub = null; $('bub').style.opacity = 0; $('hint').classList.remove('on'); slow = 1; acc = 0; quipT = clock + 14; frame.w = 0; $('end').classList.remove('on'); const d = DN[sim.duke]; $('foe').innerHTML = ''; const b = document.createElement('b'); b.textContent = d[0] + '. '; $('foe').append(b, d[1]); if (go) play(); }
function play() { mode = 'play'; if (!seen.once) seen = { once: 0 }; sim.started = true; sim.inp.down = false; $('title').classList.remove('on'); $('end').classList.remove('on'); horn(311, 0); horn(233, .5); roar(1, 0, .4); roar(1, 1, .7); }
function setPause(p) { if (mode !== 'play') return; paused = p; loupe = null; sim.inp.down = false; $('pau').classList.toggle('on', p); $('ptxt').classList.toggle('on', p); if (!p) $('ptxt').textContent = PT; else $('ptxt').textContent = PT; }
const PT = 'Pauza. Přejeď po poli a prohlédni si muže zblízka.';

// pause: a magnifying glass that also says who you are looking at
let loupe = null; const NM = ['Sedláci s cepy', 'Kopiníci', 'Lučištníci', 'Jízda', 'Osobní stráž'], TR = ['Tlačí podle odvahy. Hodně vidět, hodně slyšet.', 'Drží místo, i když se bojí. Do výpadu se jim nechce.', 'Stojí vzadu. Šípy padají tam, kam ukazuje korouhev.', 'Projeď kolem a jede s tebou. Pustíš, vyrazí. Na kopí zepředu ne.', 'Stojí mezi pánem a vším ostatním.'];
function drawLoupe() { const g = g2, r = 46, z = 3, x = loupe[0] | 0, y = clamp((loupe[1] | 0) - (loupe[2] ? 66 : 0), r, ah - r), sx = loupe[0] | 0, sy = loupe[1] | 0; const t = document.createElement('canvas'); t.width = t.height = r * 2; const q = t.getContext('2d'); q.imageSmoothingEnabled = false; q.beginPath(); q.arc(r, r, r - 1, 0, 7); q.fill(); q.globalCompositeOperation = 'source-in'; q.drawImage(cv, sx - r / z, sy - r / z, r * 2 / z, r * 2 / z, 0, 0, r * 2, r * 2); g.drawImage(t, x - r, y - r); g.strokeStyle = '#2b2138'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.strokeStyle = '#ffcf4e'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
function describe() { const [u, v] = toW(loupe[0], loupe[1] + 6), A = sim.A; let b = -1, bd = 500; for (let i = 0; i < sim.n; i++) { if (A.st[i] >= DOWN) continue; const d = (A.x[i] - u) ** 2 + (A.y[i] - v) ** 2; if (d < bd) { bd = d; b = i; } } const T = sim.T, k = T.kind[T.idx(u, v)]; if (b < 0) { $('ptxt').textContent = k === 1 ? 'Bahno. Brzdí všechny, koně nejvíc.' : k === 2 ? 'Les. Nic tu není vidět, ani korouhev. Šípy uvíznou ve větvích.' : k === 3 ? 'Potok. Kdo se brodí, ten netlačí.' : T.h[T.idx(u, v)] > .2 ? 'Kopec. Odtud je korouhev vidět nejdál.' : PT; return; } const c = A.c[b], s = A.st[b] === ROUT ? 'Utíká.' : c > .6 ? 'Stojí pevně.' : c > .35 ? 'Začíná váhat.' : 'Kouká, kudy domů.'; $('ptxt').textContent = `${NM[A.type[b]]}${A.team[b] ? ' knížete' : ''}: ${s} ${TR[A.type[b]]}`; }

// ---------- input
let pid = null, lastXY = null; function point(e) { const s = dpr / px, off = e.pointerType === 'mouse' ? 0 : 46; const [u, v] = toW(e.clientX * s, (e.clientY - off) * s); lastXY = [e.clientX * s, e.clientY * s, e.pointerType !== 'mouse']; if (paused) { loupe = lastXY; describe(); return; } sim.inp.u = clamp(u, 4, L - 4); sim.inp.v = clamp(v, 10, D - 10); }
cv.addEventListener('pointerdown', (e) => { audio(); e.preventDefault(); if (mode !== 'play') return; if (pid !== null && !paused) return; pid = e.pointerId; try { cv.setPointerCapture(pid); } catch (_) { } point(e); if (!paused) { sim.inp.down = true; const [x, y] = toS(sim.inp.u, sim.inp.v); dust(x, y, 3, 14); } });
cv.addEventListener('pointermove', (e) => { if (mode !== 'play') return; if (paused ? (e.pointerType === 'mouse' || e.pointerId === pid) : e.pointerId === pid) point(e); });
const up = (e) => { if (e.pointerId !== pid) return; pid = null; if (sim) sim.inp.down = false; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('blur', () => { if (mode === 'play' && !sim.over && sim.inp.down) { pid = null; sim.inp.down = false; } });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !sim.over) setPause(true); });
$('go').onclick = () => { audio(); play(); }; $('again').onclick = () => { audio(); start(0, true); }; $('pau').onclick = () => { audio(); setPause(!paused); }; $('snd').onclick = () => { audio(); setMute(!muted); };
addEventListener('keydown', (e) => { if (e.repeat) return; const k = e.key.toLowerCase(); if (k === 'm') { audio(); setMute(!muted); } else if (k === 'p' || k === 'escape') setPause(!paused); else if ((k === 'enter' || k === ' ') && document.activeElement.tagName !== 'BUTTON') { if (mode === 'title') $('go').click(); else if (endShown) $('again').click(); } });
AT = makeAtlas(); start(); $('title').classList.add('on'); requestAnimationFrame(frame);
window.__game = { state: () => ({ mode, seed, t: sim.t, over: sim.over, why: sim.why, alive: sim.alive.slice(), phase: sim.phase, lord: { ...sim.lords[0] }, duke: { ...sim.lords[1] }, n: sim.n, simMs, drawMs, paused, endShown }), step: (s) => { for (let i = 0; i < s * 30; i++) tick(); }, start: (s, go = true) => { paused = false; start(s, go); }, cmd: (down, u, v) => { sim.inp.down = !!down; if (u !== undefined) { sim.inp.u = u; sim.inp.v = v; } }, sim: () => sim, toClient: (u, v) => { const [x, y] = toS(u, v), s = px / dpr; return [x * s, y * s]; }, makeSim, TUNE };
