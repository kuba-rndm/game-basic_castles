// All pixel art, painted by code.
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hx = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const css = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const COAT = [[hx('#27418c'), hx('#3f6fd0'), hx('#86b2f4')], [hx('#7c1f38'), hx('#cf3f3a'), hx('#ff8658')]];
const SK = hx('#f0c49c'), SKd = hx('#c78f6e'), STEEL = [hx('#6d7894'), hx('#aeb9cc'), hx('#eef2f5')], WOODC = [hx('#5a3a3a'), hx('#a7774b')], HOSE = hx('#3b2f45'), HOSE2 = hx('#5a4653'), GOLDC = hx('#ffcf4e'), STRAW = [hx('#b0803a'), hx('#ecc75e')], INK = hx('#241a33'), CREAM = hx('#f3e6c8'), HORSEC = [[hx('#5a3a34'), hx('#8a5a40'), hx('#b98256')], [hx('#4a3338'), hx('#74473a'), hx('#a56a48')]];
const SW = 34, SH = 34, OX = 16, OY = 25; // sprite cell and its feet point
const POSES = 11; // 0 stand 1,2 walk 3 brace 4 strike 5 waver 6,7 run 8 cheer 9 tumble 10 sit
const KINDS = 9; // foot spear bow horse guard lord duke cook limpsoup
const TINTS = 3;

function paintSprite(kind, team, dir, pose, tint) { // dir 0 right 1 up 2 down; returns map of pixels
  const P = new Map(); const coat = COAT[team];
  const pale = [0, .34, .62][tint], gray = team ? hx('#9a8a8c') : hx('#8a92a4');
  const T = (c) => pale ? mix(mix(c, gray, pale), [70, 66, 84], pale * .22) : c;
  const put = (x, y, c, raw) => { P.set((y + OY) * SW + x + OX, raw ? c : T(c)); };
  const rect = (x, y, w, h, c) => { for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) put(x + a, y + b, c); };
  const line = (x0, y0, x1, y1, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) put(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c); };
  if (kind === 3 || kind === 5 || kind === 6) { rider(); return P; }
  man(0, 0); return P;

  function man(X, Y) {
    if (pose === 9) { // tumbling
      rect(X - 5, Y - 3, 5, 3, coat[1]); rect(X - 5, Y - 3, 5, 1, coat[2]); rect(X, Y - 3, 3, 3, SK); rect(X + 2, Y - 4, 2, 4, kind === 1 || kind === 4 ? STEEL[1] : STRAW[1]); rect(X - 8, Y - 4, 3, 1, HOSE); rect(X - 8, Y - 1, 3, 1, HOSE); put(X - 9, Y - 5, HOSE2); return; }
    if (pose === 10) { // sitting, seeing stars
      rect(X - 3, Y - 6, 5, 5, coat[1]); rect(X - 3, Y - 6, 1, 5, coat[2]); rect(X + 1, Y - 2, 4, 2, HOSE); put(X + 5, Y - 3, HOSE2); rect(X - 2, Y - 9, 4, 3, SK); rect(X - 2, Y - 10, 4, 1, hx('#7a5238')); put(X + 1, Y - 8, INK); put(X - 4, Y - 12, GOLDC, 1); put(X + 3, Y - 13, GOLDC, 1); put(X, Y - 14, CREAM, 1); return; }
    const run = pose >= 6 && pose <= 7, walk = pose === 1 || pose === 2, a = pose === 1 || pose === 6;
    let lean = run ? 1 : pose === 3 ? 1 : pose === 4 ? 1 : pose === 5 ? -1 : 0, low = pose === 3 ? 2 : pose === 5 ? 1 : 0;
    // legs
    if (dir === 0) { if (walk || run) { const s = run ? 3 : 2; if (a) { line(X - 1, Y - 3, X - s, Y, HOSE); line(X + 1, Y - 3, X + s, Y, HOSE2); } else { line(X, Y - 3, X - 1, Y, HOSE); line(X + 1, Y - 3, X + 1, Y - 1, HOSE2); } } else if (pose === 3 || pose === 4) { line(X - 1, Y - 2, X - 3, Y, HOSE); line(X + 1, Y - 2, X + 2, Y, HOSE2); } else { rect(X - 2, Y - 3, 1, 4, HOSE); rect(X + 1, Y - 3, 1, 4, HOSE2); } }
    else { const u = walk || run ? (a ? 1 : 0) : 0, v = walk || run ? (a ? 0 : 1) : 0; rect(X - 2, Y - 3, 2, 4 - u * 2, HOSE); rect(X + 1, Y - 3, 2, 4 - v * 2, HOSE2); lean = 0; }
    // body
    const top = Y - 9 + low, h = 6 - (low > 1 ? 1 : 0), L_ = (r) => lean && r < 3 ? lean : 0;
    for (let r = 0; r < h; r++) { const o = X + L_(r); rect(o - 2, top + r, 5, 1, coat[1]); put(o - 2, top + r, coat[2]); put(o + 2, top + r, coat[0]); }
    if (kind === 4) { for (let r = 0; r < h; r++) put(X + L_(r), top + r, GOLDC); rect(X - 2 + L_(0), top, 5, 1, STEEL[1]); } else if (kind === 0) rect(X - 2, top + h - 2, 5, 1, WOODC[0]); else if (kind === 1) { for (let r = 1; r < h - 1; r++) put(X + L_(r), top + r, CREAM); }
    if (kind === 7) { rect(X - 2, top + 1, 5, h - 1, CREAM); rect(X - 2, top + 1, 1, h - 1, [255, 255, 255]); }
    // head
    const hy = top - 4 + (pose === 5 ? 1 : 0), hxo = X + lean, back = pose === 5 && dir === 0;
    rect(hxo - 1, hy, 4, 4, SK); if (dir === 1) rect(hxo - 1, hy, 4, 4, hx('#8a5c3e')); else if (dir === 2) { put(hxo - 1 + 0, hy + 2, INK); put(hxo + 2, hy + 2, INK); put(hxo + 1, hy + 3, SKd); } else if (back) { put(hxo - 1, hy + 2, INK); put(hxo + 2, hy + 3, SKd); } else { put(hxo + 2, hy + 2, INK); put(hxo - 1, hy + 3, SKd); }
    if (kind === 0) { rect(hxo - 3, hy, 8, 1, STRAW[0]); rect(hxo - 1, hy - 2, 4, 2, STRAW[1]); put(hxo + 2, hy - 1, STRAW[0]); }
    else if (kind === 1) { rect(hxo - 2, hy + 0, 6, 1, STEEL[0]); rect(hxo - 1, hy - 2, 4, 2, STEEL[1]); put(hxo, hy - 2, STEEL[2]); put(hxo - 1, hy - 1, STEEL[2]); }
    else if (kind === 2) { rect(hxo - 2, hy - 1, 5, 2, coat[0]); rect(hxo - 2, hy + 1, 1, 3, coat[0]); put(hxo - 1, hy - 2, coat[1]); put(hxo, hy - 2, coat[1]); put(hxo - 3, hy, coat[0]); }
    else if (kind === 4) { rect(hxo - 1, hy - 1, 4, 3, STEEL[1]); rect(hxo - 1, hy - 1, 1, 3, STEEL[2]); put(hxo + 2, hy + 1, STEEL[0]); rect(hxo, hy - 4, 2, 3, GOLDC); put(hxo - 1, hy - 4, GOLDC); }
    else if (kind === 7) { rect(hxo - 1, hy - 1, 4, 1, CREAM); rect(hxo - 2, hy - 4, 6, 3, [255, 255, 255]); put(hxo + 3, hy - 3, STEEL[1]); put(hxo + 3, hy - 2, STEEL[1]); }
    // arms and tools
    const hy2 = top + 2, fx = X + lean;
    if (kind === 7) { line(fx + 3, hy2, fx + 5, hy2 - 5, WOODC[1]); rect(fx + 4, hy2 - 8, 3, 3, STEEL[1]); put(fx + 5, hy2 - 7, STEEL[0]); return; }
    if (pose === 8) { line(fx - 3, hy2, fx - 4, top - 4, SK); line(fx + 3, hy2, fx + 4, top - 4, SK); if (kind === 1) line(fx + 4, top + 2, fx + 4, top - 11, WOODC[1]); else if (kind !== 2) line(fx + 4, top - 2, fx + 4, top - 8, WOODC[1]); put(fx + 4, top - 9, STEEL[2]); return; }
    if (run && tint === 2) { line(fx - 3, hy2, fx - 5, hy2 - 3, SK); line(fx + 3, hy2, fx + 5, hy2 - 4, SK); return; } // dropped everything
    if (kind === 1) {
      const level = pose === 3 || pose === 4;
      if (dir === 0) { if (level) { const r = pose === 4 ? 14 : 11; line(fx - 4, hy2 + 1, fx + r - 1, hy2 - 0, WOODC[1]); put(fx + r, hy2, STEEL[2]); put(fx + r - 1, hy2 - 1, STEEL[2]); } else { line(fx + 4, Y - 1, fx + 4 - (pose === 5 ? 2 : 0), Y - 19, WOODC[1]); put(fx + 4 - (pose === 5 ? 2 : 0), Y - 20, STEEL[2]); put(fx + 4 - (pose === 5 ? 2 : 0), Y - 21, STEEL[2]); } rect(fx + 1, top + 1, 3, 5, coat[0]); rect(fx + 1, top + 1, 2, 4, GOLDC); put(fx + 1, top + 2, coat[1]); put(fx + 2, top + 3, coat[1]); }
      else { const s = dir === 1 ? -1 : 1; if (level) { line(X + 3, hy2 + 2, X + 3, hy2 + s * (pose === 4 ? 15 : 12), WOODC[1]); put(X + 3, hy2 + s * (pose === 4 ? 16 : 13), STEEL[2]); } else { line(X + 4, Y, X + 4, Y - 19, WOODC[1]); put(X + 4, Y - 20, STEEL[2]); put(X + 4, Y - 21, STEEL[2]); } if (dir === 2) { rect(X - 4, top + 1, 3, 5, GOLDC); put(X - 3, top + 3, coat[1]); put(X - 4, top + 5, coat[0]); } else { rect(X - 4, top + 1, 2, 5, STRAW[0]); } }
    } else if (kind === 2) {
      const up = pose === 4; put(fx + 3, hy2, SK); if (dir === 0 || up) { const bx = fx + 4, by = up ? hy2 - 5 : hy2; line(bx, by - 4, bx + 1, by - 2, WOODC[1]); line(bx + 1, by - 2, bx + 1, by + 2, WOODC[1]); line(bx + 1, by + 2, bx, by + 4, WOODC[1]); if (up) { line(fx + 1, hy2, fx + 3, by, SK); line(fx + 2, by, bx + 3, by - 3, CREAM); } } else { line(X + 4, hy2 - 4, X + 5, hy2, WOODC[1]); line(X + 5, hy2, X + 4, hy2 + 4, WOODC[1]); } rect(X - 3, top + 1, 1, 4, WOODC[0]); put(X - 3, top, CREAM);
    } else {
      const st_ = pose === 4, gd = kind === 4;
      if (st_) { if (dir === 0) { line(fx + 2, hy2, fx + 6, hy2 - 1, WOODC[1]); rect(fx + 6, hy2 - 3, 2, 4, STEEL[gd ? 2 : 1]); put(fx + 3, hy2, SK); } else { const s = dir === 1 ? -1 : 1; line(X + 3, hy2, X + 3, hy2 + s * 7, WOODC[1]); rect(X + 2, hy2 + s * 8, 3, 2, STEEL[gd ? 2 : 1]); } }
      else if (pose === 3) { line(fx + 1, hy2 + 2, fx - 5, hy2 - 4, WOODC[1]); rect(fx - 7, hy2 - 6, 2, 3, STEEL[1]); put(fx + 2, hy2 + 1, SK); }
      else { const tilt = pose === 5 ? 2 : 0; line(fx + 3, hy2 + 1, fx + 3 + tilt, hy2 - 7 + tilt * 3, WOODC[1]); rect(fx + 3 + tilt, hy2 - 9 + tilt * 3, 2, 3, STEEL[gd ? 2 : 1]); put(fx + 3, hy2, SK); }
      if (gd && dir !== 1) { rect(fx - 4, top + 1, 2, 4, coat[0]); put(fx - 4, top + 2, GOLDC); }
    }
  }
  function rider() {
    const rect = (x, y, w, h, c) => { const raw = c === H[0] || c === H[1] || c === H[2]; for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) put(x + a, y + b, c, raw); };
    const line = (x0, y0, x1, y1, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) put(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c, c === H[0] || c === H[1]); };
    const lord = kind !== 3, H = lord ? (team ? [hx('#2a2230'), hx('#4a3b48'), hx('#6f5a66')] : [hx('#b9ab9c'), hx('#e6dccb'), hx('#fffaf0')]) : HORSEC[team];
    const mv = pose === 1 || pose === 2 || pose >= 6, a = pose === 1 || pose === 6;
    if (pose === 9 || pose === 10) { rect(-8, -5, 13, 5, H[1]); rect(-8, -5, 13, 1, H[2]); rect(5, -4, 4, 3, H[1]); rect(-12, -2, 4, 1, H[0]); rect(-4, -8, 5, 3, coat[1]); rect(-1, -9, 3, 3, SK); return; }
    if (dir === 0) {
      const y0 = mv && a ? -1 : 0; rect(-8, -9 + y0, 13, 5, H[1]); rect(-8, -9 + y0, 13, 1, H[2]); rect(-7, -5 + y0, 11, 1, H[0]);
      line(4, -9 + y0, 7, -13 + y0, H[1]); line(5, -8 + y0, 8, -12 + y0, H[1]); line(3, -9 + y0, 6, -13 + y0, H[0]); rect(7, -14 + y0, 4, 3, H[1]); rect(7, -14 + y0, 3, 1, H[2]); put(9, -13 + y0, INK); put(7, -15 + y0, H[0]); line(-9, -9 + y0, -11, -5 + y0, H[0]);
      if (mv) { if (a) { line(3, -4, 8, -2, H[0]); line(2, -4, 5, 0, H[1]); line(-7, -4, -11, -1, H[0]); line(-6, -4, -9, 0, H[1]); } else { line(3, -4, 2, 0, H[0]); line(4, -4, 5, -1, H[1]); line(-7, -4, -5, 0, H[0]); line(-6, -4, -7, -1, H[1]); } } else { rect(3, -4, 1, 5, H[0]); rect(1, -4, 1, 4, H[1]); rect(-7, -4, 1, 5, H[0]); rect(-5, -4, 1, 4, H[1]); }
      rect(-4, -8 + y0, 6, 3, coat[1]); rect(-4, -6 + y0, 6, 1, coat[0]); if (lord) rect(-4, -5 + y0, 6, 1, GOLDC);
      torso(-1, -9 + y0);
      if (!lord) { if (pose >= 6 || pose === 4) { line(-3, -12 + y0, 15, -10 + y0, WOODC[1]); put(16, -10 + y0, STEEL[2]); } else { line(3, -9 + y0, 5, -22 + y0, WOODC[1]); put(5, -23 + y0, STEEL[2]); rect(3, -21 + y0, 2, 2, coat[2]); } }
    } else {
      const s = dir === 1, y0 = mv && a ? -1 : 0; rect(-3, -8 + y0, 6, 6, H[1]); rect(-3, -8 + y0, 1, 6, H[2]); rect(-3, -2, 1, mv && a ? 2 : 3, H[0]); rect(2, -2, 1, mv && a ? 3 : 2, H[0]); if (s) { line(0, -6 + y0, 0, -2 + y0, H[0]); rect(-1, -20 + y0, 0, 0, H[1]); }
      rect(-4, -9 + y0, 8, 3, coat[1]); rect(-4, -9 + y0, 1, 3, coat[2]); if (lord) rect(-4, -6 + y0, 8, 1, GOLDC);
      torso(-1, -9 + y0); if (!s) { rect(-2, -9 + y0, 4, 5, H[1]); rect(-2, -9 + y0, 1, 5, H[2]); rect(-1, -4 + y0, 2, 1, H[0]); put(-2, -8 + y0, INK); put(1, -8 + y0, INK); }
      if (!lord) { if (pose >= 6 || pose === 4) { line(4, -10 + y0, 4, s ? -24 + y0 : 4, WOODC[1]); put(4, s ? -25 + y0 : 5, STEEL[2]); } else { line(4, -8 + y0, 4, -22 + y0, WOODC[1]); put(4, -23 + y0, STEEL[2]); rect(2, -21 + y0, 2, 2, coat[2]); } }
    }
    function torso(X, Y) {
      for (let r = 0; r < 5; r++) { rect(X - 1, Y - 5 + r, 4, 1, coat[1]); put(X - 1, Y - 5 + r, coat[2]); put(X + 2, Y - 5 + r, coat[0]); }
      if (lord) { rect(X - 3, Y - 4, 2, 6, team ? hx('#4a1430') : hx('#1f3270')); rect(X - 1, Y - 5, 4, 1, GOLDC); }
      rect(X - 1, Y - 9, 4, 4, SK); if (dir === 1) rect(X - 1, Y - 9, 4, 4, hx('#8a5c3e')); else put(X + 2, Y - 7, INK); if (dir === 2) put(X - 1, Y - 7, INK);
      if (kind === 5) { rect(X - 1, Y - 11, 4, 2, GOLDC); put(X - 1, Y - 12, GOLDC); put(X + 1, Y - 12, GOLDC); put(X + 3, Y - 12, GOLDC); if (dir !== 1) rect(X, Y - 6, 2, 1, hx('#8a5c3e')); }
      else if (kind === 6) { rect(X - 1, Y - 11, 4, 3, STEEL[0]); put(X - 1, Y - 10, STEEL[2]); rect(X - 3, Y - 14, 3, 4, CREAM); put(X, Y - 13, CREAM); }
      else { rect(X - 1, Y - 11, 4, 3, STEEL[1]); rect(X - 1, Y - 11, 1, 3, STEEL[2]); put(X + 3, Y - 9, STEEL[0]); }
      if (lord) line(X + 3, Y - 3, X + 5, Y - 1, SK);
    }
  }
}
// atlas: one canvas for bodies, one for shadows (sun low in the upper left, shadows fall to the lower right)
function makeAtlas() {
  const cols = POSES * 4, rows = KINDS * 2 * TINTS, mk = () => { const c = document.createElement('canvas'); c.width = cols * SW; c.height = rows * SH; return c; };
  const body = mk(), g = body.getContext('2d'), im = g.createImageData(body.width, body.height), D8 = im.data, ink = [34, 26, 48];
  const shW = 40, shC = document.createElement('canvas'); shC.width = cols * shW; shC.height = KINDS * SH; const sg_ = shC.getContext('2d'); sg_.fillStyle = '#2a1f45';
  for (let kind = 0; kind < 8; kind++) for (let team = 0; team < 2; team++) for (let tint = 0; tint < TINTS; tint++) { if ((kind > 4) && tint) continue;
    const row = (kind * 2 + team) * TINTS + tint; for (let pose = 0; pose < POSES; pose++) for (let d = 0; d < 4; d++) {
      const P = paintSprite(kind, team, d === 3 ? 0 : d, pose, tint), ox = (pose * 4 + d) * SW, oy = row * SH; const flip = d === 3;
      const W = (k, c, al) => { let x = k % SW; const y = (k / SW) | 0; if (flip) x = 2 * OX - x; if (x < 0 || x >= SW || y < 0 || y >= SH) return; const q = ((oy + y) * body.width + ox + x) * 4; D8[q] = c[0]; D8[q + 1] = c[1]; D8[q + 2] = c[2]; D8[q + 3] = al; };
      for (const k of P.keys()) for (const n of [k - 1, k + 1, k - SW, k + SW]) if (!P.has(n)) W(n, ink, 215); for (const [k, c] of P) W(k, c, 255);
      if (!team && !tint) { const sx = (pose * 4 + d) * shW, sy = kind * SH; for (const k of P.keys()) { let x = k % SW; const y = (k / SW) | 0; if (flip) x = 2 * OX - x; const h = OY - y; if (h < -1 || h > 17) continue; sg_.fillRect(sx + x + Math.round(h * .85) - 4, sy + OY + Math.round(h * .28), 1, 1); } }
    } }
  g.putImageData(im, 0, 0); return { body, shadow: shC, shW };
}
const CARP = ['....oooo.....o.', '..oooooooo..oo.', '.oxooOoOoooooo.', 'ooooOoOoOooooo.', '.oooooOoOoo.oo.', '..ooooooo...oo.', '....oo.......o.'];
const GOOSE = ['..ww...........', '.xwww..........', 'yywww......w...', '..www..wwwww...', '..wwwwwwwwwww..', '...wwwwwwwww...', '....wwwwwww....', '.....y..y......'];
