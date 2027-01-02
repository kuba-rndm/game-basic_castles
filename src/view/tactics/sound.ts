// Sounds of the tactics mode, all synthesised. Starts with the first click.
type Fx = Record<string, () => void>;

export function makeSound() {
  let ac: AudioContext | null = null;
  let out: GainNode;
  let nb: AudioBuffer;
  let mur: GainNode;
  let muted = false;
  const last: Record<string, number> = {};
  const now = () => ac!.currentTime;
  const init = () => {
    if (ac) {
      if (ac.state === 'suspended') void ac.resume();
      return;
    }
    try { ac = new AudioContext(); } catch { return; }
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 5;
    out = ac.createGain();
    out.gain.value = muted ? 0 : 0.7;
    out.connect(comp);
    comp.connect(ac.destination);
    nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = nb.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * 0.92 + w * 0.08; d[i] = w * 0.45 + b * 2.2; }
    const n = ac.createBufferSource();
    n.buffer = nb;
    n.loop = true;
    mur = ac.createGain();
    mur.gain.value = 0;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 480;
    f.Q.value = 0.8;
    n.connect(f);
    f.connect(mur);
    mur.connect(out);
    n.start();
  };
  const env = (g: GainNode, t: number, a: number, p: number, d: number) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(p, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  };
  const noise = (t: number, dur: number, f: number, q: number, vol: number, type: BiquadFilterType = 'bandpass', f2 = 0) => {
    const s = ac!.createBufferSource();
    s.buffer = nb;
    s.loop = true;
    const fl = ac!.createBiquadFilter();
    fl.type = type;
    fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    fl.Q.value = q;
    const g = ac!.createGain();
    env(g, t, 0.004, vol, dur);
    s.connect(fl);
    fl.connect(g);
    g.connect(out);
    s.start(t, Math.random());
    s.stop(t + dur + 0.1);
  };
  const tone = (t: number, f: number, f2: number, dur: number, vol: number, type: OscillatorType = 'sine', a = 0.004) => {
    const o = ac!.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ac!.createGain();
    env(g, t, a, vol, dur);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + dur + a + 0.1);
  };
  const horn = (t: number, f: number, d: number) => {
    const lp = ac!.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(300, t);
    lp.frequency.linearRampToValueAtTime(1300, t + 0.12);
    lp.frequency.linearRampToValueAtTime(700, t + d);
    const g = ac!.createGain();
    env(g, t, 0.07, 0.2, d);
    for (const k of [1, 1.005, 2.01]) {
      const o = ac!.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f * k;
      const v = ac!.createGain();
      v.gain.value = k > 2 ? 0.2 : 0.5;
      o.connect(v);
      v.connect(lp);
      o.start(t);
      o.stop(t + d + 0.3);
    }
    lp.connect(g);
    g.connect(out);
  };
  const cheer = (v: number, d: number) => {
    const t = now();
    noise(t, d, 620, 2.2, v, 'bandpass', 760);
    noise(t, d, 1150, 3.5, v * 0.8, 'bandpass', 950);
  };
  const crash = (v: number) => {
    const t = now();
    tone(t, 90, 30, 0.6, 0.8 * v);
    noise(t, 0.6, 500, 0.6, 0.7 * v, 'lowpass', 110);
    for (let i = 0; i < 9; i++) noise(t + i * i * 0.007, 0.1, 600 + Math.random() * 1500, 1.8, 0.4 * v);
  };
  const fx: Fx = {
    bow: () => { const t = now(); tone(t, 320, 170, 0.07, 0.05, 'triangle'); noise(t, 0.12, 3600, 2, 0.05, 'bandpass', 1500); },
    gun: () => { const t = now(); noise(t, 0.16, 1400, 0.7, 0.35, 'lowpass', 300); tone(t, 160, 60, 0.1, 0.2); },
    cannon: () => { const t = now(); tone(t, 110, 28, 0.7, 0.9); noise(t, 0.5, 700, 0.6, 0.7, 'lowpass', 90); },
    throw: () => { const t = now(); tone(t, 130, 70, 0.2, 0.4, 'triangle'); noise(t, 0.12, 900, 1.5, 0.35); noise(t + 0.05, 0.5, 500, 1, 0.12, 'bandpass', 1200); },
    ballista: () => { const t = now(); tone(t, 240, 90, 0.12, 0.25, 'triangle'); noise(t, 0.08, 1800, 2, 0.2); },
    clash: () => { const t = now(); const f = 1500 + Math.random() * 1800; tone(t, f, f * 0.94, 0.1, 0.035, 'triangle'); noise(t, 0.04, 2400, 3, 0.07); },
    charge: () => { const t = now(); tone(t, 150, 50, 0.2, 0.5); noise(t, 0.14, 900, 1, 0.4); },
    ram: () => { const t = now(); tone(t, 84, 38, 0.4, 0.8); noise(t, 0.12, 500, 1, 0.5, 'lowpass'); noise(t + 0.02, 0.16, 1500, 3, 0.2); },
    impact: () => { const t = now(); tone(t, 74, 28, 0.35, 0.55); noise(t, 0.3, 700, 0.6, 0.5, 'lowpass', 150); },
    breach: () => crash(1),
    gate: () => crash(0.9),
    smash: () => crash(0.6),
    oil: () => noise(now(), 1.3, 3000, 0.7, 0.3, 'bandpass', 900),
    ladder: () => { const t = now(); noise(t, 0.1, 1200, 2, 0.35); tone(t, 200, 120, 0.12, 0.3, 'triangle'); noise(t + 0.2, 0.1, 1400, 2, 0.3); },
    topple: () => { const t = now(); noise(t, 0.4, 900, 1.5, 0.35, 'bandpass', 300); tone(t + 0.35, 120, 60, 0.2, 0.4); },
    horn: () => { const t = now(); horn(t, 146.8, 0.7); horn(t + 0.55, 196, 1.2); },
    rout: () => { const t = now(); [220, 185, 147].forEach((f, i) => tone(t + i * 0.12, f, f * 0.96, 0.16, 0.16, 'triangle')); },
    waver: () => { const t = now(); for (const d of [0, 0.16]) tone(t + d, 150, 96, 0.12, 0.32, 'triangle'); },
    flank: () => { const t = now(); noise(t, 0.09, 2600, 3, 0.3); tone(t + 0.02, 420, 620, 0.1, 0.14, 'triangle'); },
    coin: () => { const t = now(); tone(t, 1250, 0, 0.07, 0.1, 'triangle'); tone(t + 0.06, 1670, 0, 0.14, 0.1, 'triangle'); },
    cheer: () => cheer(0.4, 1.2),
    alarm: () => { const t = now(); for (let k = 0; k < 5; k++) for (const [r, v] of [[1, 0.2], [1.19, 0.12], [2, 0.1]]) tone(t + k * 0.3, 523 * r, 0, 0.9, v, 'sine', 0.002); },
    order: () => { const t = now(); tone(t, 330, 0, 0.08, 0.1, 'triangle'); tone(t + 0.07, 440, 0, 0.1, 0.1, 'triangle'); },
    pick: () => tone(now(), 700, 680, 0.04, 0.08, 'triangle'),
    no: () => tone(now(), 130, 100, 0.12, 0.2, 'square'),
    win: () => { const t = now(); cheer(0.6, 2.6); [196, 247, 294, 392].forEach((f, i) => horn(t + 0.3 + i * 0.16, f, 0.5 + i * 0.35)); },
    lose: () => { const t = now(); [220, 207, 185, 147].forEach((f, i) => horn(t + i * 0.34, f, 0.5)); },
  };
  const gaps: Record<string, number> = { bow: 0.06, clash: 0.05, gun: 0.05, impact: 0.08, charge: 0.08, order: 0.1, topple: 0.2, rout: 0.5, waver: 1.5, flank: 1.2, breach: 0.15 };
  return {
    init,
    play(k: string): void {
      if (!ac || muted || !fx[k]) return;
      const t = now();
      if (t - (last[k] ?? -9) < (gaps[k] ?? 0.03)) return;
      last[k] = t;
      fx[k]();
    },
    /** Murmur of the fight, 0 to 1. */
    crowd(v: number): void {
      if (ac) mur.gain.setTargetAtTime(v * 0.16, now(), 0.3);
    },
    mute(v: boolean): void {
      muted = v;
      if (ac) out.gain.setTargetAtTime(v ? 0 : 0.7, now(), 0.02);
    },
    close(): void {
      void ac?.close();
      ac = null;
    },
    get muted() { return muted; },
  };
}
