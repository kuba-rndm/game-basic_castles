// ===== AUDIO: all synthesised, starts on the first touch =====
const SND = (() => {
  let ac, out, nb, mur, murF, voc, vocG, tense, tenseG, muted = false, last = {};
  const now = () => ac.currentTime, ok = () => ac && !muted;
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { ac = new A(); } catch (e) { return; }
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; out = ac.createGain(); out.gain.value = 0.8; out.connect(comp); comp.connect(ac.destination);
    nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * 0.92 + w * 0.08; d[i] = w * 0.45 + b * 2.2; }
    // crowd: breathy noise through two formants plus a choir of low rough voices
    const n = ac.createBufferSource(); n.buffer = nb; n.loop = true; mur = ac.createGain(); mur.gain.value = 0; murF = ac.createBiquadFilter(); murF.type = 'bandpass'; murF.frequency.value = 420; murF.Q.value = 0.9; n.connect(murF); murF.connect(mur); mur.connect(out); n.start();
    vocG = ac.createGain(); vocG.gain.value = 0; const vf = ac.createBiquadFilter(); vf.type = 'bandpass'; vf.frequency.value = 560; vf.Q.value = 1.6; vocG.connect(vf); vf.connect(out); voc = vf;
    for (let i = 0; i < 9; i++) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 88 + i * 13 + Math.random() * 6; const g = ac.createGain(); g.gain.value = 0.05; const l = ac.createOscillator(); l.frequency.value = 0.5 + Math.random() * 1.9; const lg = ac.createGain(); lg.gain.value = 0.05; l.connect(lg); lg.connect(g.gain); const l2 = ac.createOscillator(); l2.frequency.value = 3 + Math.random() * 3; const l2g = ac.createGain(); l2g.gain.value = 5; l2.connect(l2g); l2g.connect(o.frequency); o.connect(g); g.connect(vocG); o.start(); l.start(); l2.start(); }
  }
  const env = (g, t, a, p, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  function noise(t, dur, f, q, vol, type = 'bandpass', f2) { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q; const g = ac.createGain(); env(g, t, 0.004, vol, dur); s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.1); }
  function tone(t, f, f2, dur, vol, type = 'sine', a = 0.004) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); const g = ac.createGain(); env(g, t, a, vol, dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + a + 0.1); }
  const lim = (k, gap) => { const t = now(); if (last[k] && t - last[k] < gap) return true; last[k] = t; return false; };
  const FXS = {
    release: () => { const t = now(); noise(t, 0.05, 2600, 3, 0.25); for (let i = 0; i < 4; i++) noise(t + i * 0.028, 0.03, 3400 - i * 300, 8, 0.2); },
    slam: () => { const t = now(); tone(t, 118, 34, 0.42, 0.95); tone(t, 62, 30, 0.6, 0.6); noise(t, 0.12, 900, 0.7, 0.7, 'lowpass'); noise(t, 0.3, 2100, 6, 0.28); tone(t, 392, 372, 0.34, 0.1, 'triangle'); tone(t + 0.01, 611, 590, 0.26, 0.07, 'triangle'); noise(t + 0.09, 0.2, 3000, 5, 0.1); },
    raise: () => { const t = now(); for (let i = 0; i < 7; i++) { noise(t + i * 0.055, 0.035, 1700 + (i & 1) * 700, 9, 0.22); } tone(t, 70, 120, 0.4, 0.13, 'sawtooth', 0.05); },
    pour: () => { const t = now(); cheer(0.42, 0.9); },
    wedge: () => { const t = now(); tone(t, 150, 70, 0.2, 0.7); noise(t, 0.2, 700, 2, 0.5); noise(t + 0.05, 0.35, 1900, 9, 0.2); },
    beamhit: () => { const t = now(); tone(t, 210, 90, 0.16, 0.6, 'triangle'); noise(t, 0.12, 1300, 1.4, 0.6); noise(t + 0.03, 0.1, 2600, 3, 0.3); },
    beamset: () => { const t = now(); tone(t, 170, 80, 0.2, 0.6); noise(t, 0.12, 800, 1.5, 0.5); },
    burst: () => { const t = now(); for (let i = 0; i < 9; i++) noise(t + i * i * 0.007, 0.08 + Math.random() * 0.1, 600 + Math.random() * 1900, 1.8, 0.55); tone(t, 95, 32, 0.6, 0.9); noise(t, 0.6, 500, 0.6, 0.6, 'lowpass', 120); cheer(0.5, 1.2, 0.12); },
    ramhit: () => { const t = now(); tone(t, 84, 38, 0.4, 0.95); noise(t, 0.12, 500, 1, 0.6, 'lowpass'); noise(t + 0.02, 0.16, 1500, 3, 0.25); },
    crack: () => { const t = now(); for (let i = 0; i < 6; i++) noise(t + i * 0.07 + Math.random() * 0.03, 0.05, 1200 + Math.random() * 1600, 2, 0.45); noise(t, 0.9, 140, 0.8, 0.5, 'lowpass', 420); tone(t, 55, 42, 0.8, 0.35, 'sawtooth', 0.1); },
    slab: i => { const t = now(); if (lim('slab', 0.022)) return; tone(t, 74 - i * 2, 28, 0.35, 0.5); noise(t, 0.25, 700, 0.6, 0.5, 'lowpass', 150); },
    fallen: () => { const t = now(); tone(t, 58, 24, 1.1, 1); noise(t, 1.5, 480, 0.5, 0.7, 'lowpass', 90); for (let i = 0; i < 14; i++) noise(t + 0.15 + Math.random() * 1.1, 0.05, 500 + Math.random() * 1600, 3, 0.16); },
    shot: () => { if (lim('shot', 0.05)) return; const t = now(); tone(t, 320, 170, 0.07, 0.06, 'triangle'); noise(t, 0.12, 3600, 2, 0.05, 'bandpass', 1500); },
    hit: () => { if (lim('hit', 0.05)) return; noise(now(), 0.05, 900, 2, 0.12); },
    give: () => { if (lim('give', 0.035)) return; const t = now(), f = 1500 + Math.random() * 1800; tone(t, f, f * 0.96, 0.13, 0.055, 'triangle'); tone(t + 0.05, f * 1.4, f * 1.3, 0.08, 0.03, 'triangle'); },
    clean: () => { const t = now(); [392, 494, 587].forEach((f, i) => { tone(t + i * 0.1, f, f, 0.35, 0.13, 'triangle', 0.01); }); },
    trap: () => { const t = now(); noise(t + 0.25, 0.5, 620, 2.5, 0.35, 'bandpass', 330); },
    horn: () => { const t = now(); horn(t, 146.8, 0.9); horn(t + 0.75, 196, 1.5); },
    final: () => { const t = now() + 0.2; horn(t, 146.8, 0.8); horn(t + 0.6, 174.6, 0.8); horn(t + 1.2, 220, 2); },
    bell: () => { const t = now(); for (let k = 0; k < 4; k++) for (const [r, v, d] of [[0.5, 0.18, 2.2], [1, 0.26, 1.6], [1.19, 0.16, 1.2], [1.5, 0.1, 0.9], [2, 0.14, 0.8], [2.74, 0.06, 0.5]]) tone(t + k * 0.42, 523 * r, 0, d, v * (k & 1 ? 0.7 : 1), 'sine', 0.002); },
    honk: () => { if (lim('honk', 0.5)) return; const t = now(); tone(t, 420, 300, 0.12, 0.2, 'sawtooth'); tone(t + 0.15, 440, 290, 0.16, 0.2, 'sawtooth'); },
    order: () => { const t = now(); tone(t, 330, 0, 0.1, 0.12, 'triangle'); tone(t + 0.08, 440, 0, 0.14, 0.12, 'triangle'); noise(t + 0.05, 0.25, 2400, 5, 0.08); },
    tick: () => tone(now(), 900, 880, 0.04, 0.1, 'triangle'),
    bash: () => { if (lim('bash', 0.04)) return; const t = now(); tone(t, 170, 70, 0.12, 0.35); noise(t, 0.08, 1700, 3, 0.3); },
    dud: () => tone(now(), 130, 100, 0.12, 0.25, 'square'),
    burn: () => { noise(now(), 1.4, 700, 0.8, 0.4, 'bandpass', 1500); },
    win: () => { const t = now(); cheer(0.7, 2.6, 0.1); [392, 494, 587, 784].forEach((f, i) => { horn(t + 0.3 + i * 0.16, f / 2, 0.5 + i * 0.35); }); },
    lose: () => { const t = now(); [220, 207, 185, 147].forEach((f, i) => horn(t + i * 0.34, f, 0.5)); for (let i = 0; i < 16; i++) tone(t + 1.2 + Math.random() * 2, 1800 + Math.random() * 1500, 0, 0.12, 0.05, 'triangle'); },
  };
  function horn(t, f, d) { const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(300, t); lp.frequency.linearRampToValueAtTime(1300, t + 0.12); lp.frequency.linearRampToValueAtTime(700, t + d); const g = ac.createGain(); env(g, t, 0.07, 0.24, d); for (const k of [1, 1.005, 2.01]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * k * 0.97, t); o.frequency.linearRampToValueAtTime(f * k, t + 0.08); const v = ac.createGain(); v.gain.value = k > 2 ? 0.2 : 0.5; o.connect(v); v.connect(lp); o.start(t); o.stop(t + d + 0.3); } lp.connect(g); g.connect(out); }
  function cheer(v, d, dl = 0) { const t = now() + dl; for (const [f, q] of [[620, 2.2], [1150, 3.5]]) { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.setValueAtTime(f * 0.8, t); fl.frequency.linearRampToValueAtTime(f * 1.15, t + d * 0.3); fl.frequency.linearRampToValueAtTime(f * 0.85, t + d); fl.Q.value = q; const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.12); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(fl); fl.connect(g); g.connect(out); s.start(t); s.stop(t + d + 0.1); } }
  return {
    init, play(k, a) { if (ok() && FXS[k]) try { FXS[k](a); } catch (e) { /* audio must never stop the game */ } },
    creak(p) { if (!ok() || lim('creak', 0.16 + 0.5 * (1 - p))) return; const t = now(), f = 70 + p * 80 + Math.random() * 40; const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (1.2 + p * 0.5), t + 0.16); const fl = ac.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 700 + p * 900; fl.Q.value = 7; const g = ac.createGain(); env(g, t, 0.03, 0.1 + p * 0.3, 0.2); o.connect(fl); fl.connect(g); g.connect(out); o.start(t); o.stop(t + 0.35); },
    crowd(amount, press, fear) { if (!ac) return; const t = now(), m = muted ? 0 : 1; mur.gain.setTargetAtTime(m * (0.02 + amount * 0.13), t, 0.25); murF.frequency.setTargetAtTime(330 + press * 260 + fear * 500, t, 0.3); vocG.gain.setTargetAtTime(m * (amount * 0.16 + press * 0.3) * (0.75 + 0.25 * Math.sin(t * (4 + press * 3))), t, 0.08); voc.frequency.setTargetAtTime(420 + press * 330 + fear * 420, t, 0.2); },
    mute(v) { muted = v; if (ac) out.gain.setTargetAtTime(v ? 0 : 0.8, now(), 0.02); }, get muted() { return muted; }, pause(v) { if (ac) v ? ac.suspend() : ac.resume(); },
  };
})();
