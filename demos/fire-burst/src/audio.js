// 全部用代码合成的声音，不依赖外部文件 | All sounds are synthesized in code; no external audio files
export class Sound {
  constructor() { this.ok = false; this.vol = 0.8; }
  init(ctx) {
    if (this.ok) return; const C = window.AudioContext || window.webkitAudioContext; if (!ctx && !C) return; this.c = ctx || new C(); const c = this.c;
    this.master = c.createGain(); this.master.gain.value = this.vol; this.duck = c.createBiquadFilter(); this.duck.type = 'lowpass'; this.duck.frequency.value = 20000; this.duckG = c.createGain();
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = .002; comp.release.value = .22;
    this.bus = c.createGain(); this.bus.connect(this.duck).connect(this.duckG).connect(comp); this.boom = c.createGain(); this.boom.gain.value = .82; this.boom.connect(comp); const lim = c.createWaveShaper(); const lc = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; lc[i] = Math.abs(x) < .7 ? x : Math.sign(x) * (.7 + .28 * Math.tanh((Math.abs(x) - .7) / .28)); } lim.curve = lc; comp.connect(this.master).connect(lim).connect(c.destination);
    const mk = (len, fn) => { const b = c.createBuffer(1, c.sampleRate * len, c.sampleRate); fn(b.getChannelData(0)); return b; };
    this.white = mk(2, (d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
    this.brown = mk(4, (d) => { let v = 0; for (let i = 0; i < d.length; i++) { v = (v + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = v * 3.5; } });
    this.crack = mk(4, (d) => { const sr = c.sampleRate; for (let k = 0; k < 150; k++) { const s = (Math.random() * (d.length - 900)) | 0, a = Math.pow(Math.random(), 2.4), n = 40 + Math.random() * 500 | 0; for (let i = 0; i < n; i++) d[s + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / n * 6); } });
    const ir = c.createBuffer(2, c.sampleRate * 1.9, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < d.length; i++) { const x = i / d.length; lp += ((Math.random() * 2 - 1) - lp) * (.5 - .4 * x); d[i] = lp * Math.pow(1 - x, 3.2); } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .5; this.rev.connect(rg).connect(comp);
    // 掌心火的持续声 | Sustained sound of the fire in the palm
    this.fireG = c.createGain(); this.fireG.gain.value = 0; this.fireG.connect(this.bus); const l1 = this.loop(this.brown, 'lowpass', 620, .8), l2 = this.loop(this.crack, 'highpass', 900, .55), l3 = this.loop(this.white, 'bandpass', 900, .035); [l1, l2, l3].forEach((x) => x.connect(this.fireG));
    this.flyG = c.createGain(); this.flyG.gain.value = 0; this.flyF = c.createBiquadFilter(); this.flyF.type = 'bandpass'; this.flyF.frequency.value = 700; this.flyF.Q.value = .6; this.loop(this.white, 'lowpass', 2600, .55).connect(this.flyF); this.loop(this.brown, 'lowpass', 400, 1.3).connect(this.flyG); this.flyF.connect(this.flyG); this.flyG.connect(this.bus);
    this.burnG = c.createGain(); this.burnG.gain.value = 0; this.burnG.connect(this.bus); this.loop(this.crack, 'highpass', 500, .8).connect(this.burnG); this.loop(this.brown, 'lowpass', 380, .9).connect(this.burnG); this.ok = true;
  }
  loop(buf, type, f, g) { const c = this.c, s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * 2); const q = c.createBiquadFilter(); q.type = type; q.frequency.value = f; const a = c.createGain(); a.gain.value = g; s.connect(q).connect(a); return a; }
  setVol(v) { this.vol = v; if (this.ok) this.master.gain.setTargetAtTime(v, this.c.currentTime, .03); }
  lvl(n, v) { if (this.ok) this[n].gain.setTargetAtTime(v, this.c.currentTime, .05); }
  env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  tone(t, f0, f1, dur, peak, type = 'sine', out = this.bus, wet = 0) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(8, f1), t + dur); this.env(g, t, .004, peak, dur); o.connect(g).connect(out); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w).connect(this.rev); } o.start(t); o.stop(t + dur + .1); }
  noise(t, type, f0, f1, dur, peak, a = .005, q = .7, out = this.bus, wet = 0, buf = this.white) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + a + dur); this.env(g, t, a, peak, dur); s.connect(b).connect(g).connect(out); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w).connect(this.rev); } s.start(t, Math.random()); s.stop(t + a + dur + .1); }
  star(i) { if (!this.ok) return; const t = this.c.currentTime, f = 523 * Math.pow(2, [0, 2, 3, 7, 8, 12, 15][i] / 12); this.tone(t, f * 2, f * 1.995, .42, .085, 'sine', this.bus, .8); this.tone(t, f * 5.02, f * 5, .10, .028, 'sine', this.bus, .5); this.noise(t, 'bandpass', 5200, 3000, .05, .05, .001, 2); }
  converge(d) { if (!this.ok) return; const t = this.c.currentTime; this.noise(t, 'bandpass', 260, 3200, .08, .30, Math.max(.05, d), 1.4, this.bus, .3); this.tone(t, 90, 330, Math.max(.08, d), .10, 'sawtooth'); }
  ignite() { if (!this.ok) return; const t = this.c.currentTime; this.tone(t, 170, 46, .30, .55); this.noise(t, 'lowpass', 2600, 240, .32, .42, .004, .6, this.bus, .3); }
  toss() { if (!this.ok) return; const t = this.c.currentTime; this.noise(t, 'bandpass', 380, 1700, .26, .42, .07, .9); this.noise(t + .02, 'lowpass', 900, 260, .42, .30, .03); }
  hush(d) { if (!this.ok) return; const t = this.c.currentTime, f = this.duck.frequency, g = this.duckG.gain; f.cancelScheduledValues(t); f.setTargetAtTime(260, t, .012); f.setTargetAtTime(20000, t + d + .25, .25); g.cancelScheduledValues(t); g.setTargetAtTime(.25, t, .012); g.setTargetAtTime(1, t + d + .25, .2); this.noise(t, 'bandpass', 2400, 1500, .06, .10, .002, 3, this.boom); }
  clench() { if (!this.ok) return; const t = this.c.currentTime; this.noise(t, 'bandpass', 700, 240, .07, .28, .002, 1.2); this.tone(t, 120, 60, .09, .2); }
  explode(dist, S = 1) {
    if (!this.ok) return; const c = this.c, t = c.currentTime + Math.min(.3, dist / 343), k = 1 / (1 + dist * .022), far = Math.max(700, 9000 - dist * 95), O = this.boom, b = 1 / Math.sqrt(S);
    const sh = c.createWaveShaper(); const cv = new Float32Array(512); for (let i = 0; i < 512; i++) cv[i] = Math.tanh((i / 256 - 1) * 2.6); sh.curve = cv; const sg = c.createGain(); sg.gain.value = .85 * k; sh.connect(sg).connect(O);
    this.noise(t, 'highpass', 1800, 900, .045, .85 * k, .0008, .5, O, .5); // 炸裂的一声 | The sharp crack of the blast
    this.tone(t, 150 * b, 30 * b, .95, 1.15, 'sine', sh); this.tone(t + .01, 74 * b, 24, 1.5, .75, 'sine', sh); // 低频冲击 | Low-frequency impact
    this.noise(t, 'lowpass', far, 170, .75, 1.25 * k, .002, .5, sh, .55); this.noise(t + .03, 'bandpass', 760, 120, .55, .8 * k, .004, .8, O, .4);
    for (let i = 0; i < 3; i++) this.noise(t + .05 + i * .15, 'bandpass', 1500 - i * 260, 230, .42, (.50 - i * .09) * k, .06, .7, O, .25); // 一圈圈火浪扫过 | Rings of fire sweeping past, one after another
    this.noise(t + .1, 'lowpass', 300, 60, 2.7, 1.5 * k, .12, .5, O, .2, this.brown); this.noise(t + .25, 'highpass', 900, 700, 2.8, .8 * k, .1, .5, O, .15, this.crack);
  }
}
