import * as THREE from 'three';
// 地上的火：把地面分成 4 米一格，每格记住“还能烧多久、烧得多旺、焦了多少”。火海、焦土、地面反光都从这里来。
// Fire on the ground: the ground is split into 4 m cells, each remembering how long it can still burn, how fiercely, and how charred it is. The sea of fire, scorched earth and ground glow all come from here.
export const NC = 64, CELL = 4, SPAN = NC * CELL; const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const hash = (i, k) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
export class FireField {
  constructor(world) {
    const n = NC * NC; this.n = n; this.burn = new Float32Array(n); this.heat = new Float32Array(n); this.char = new Float32Array(n); this.tall = new Float32Array(n).fill(1); this.X = new Float32Array(n); this.Z = new Float32Array(n);
    this.data = new Uint8Array(n * 4); const t = this.tex = new THREE.DataTexture(this.data, NC, NC, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; world.gu.tCell.value = t;
    this.h1 = Float32Array.from({ length: n }, (_, i) => hash(i, 1)); this.h2 = Float32Array.from({ length: n }, (_, i) => hash(i, 2)); this.h3 = Float32Array.from({ length: n }, (_, i) => hash(i, 3)); this.h4 = Float32Array.from({ length: n }, (_, i) => hash(i, 4)); this.total = 0; this.near = 0; this.live = false;
  }
  idx(x, z) { const i = ((Math.floor(x / CELL) % NC) + NC) % NC, j = ((Math.floor(z / CELL) % NC) + NC) % NC; return j * NC + i; }
  // 在 (x,z) 点着一片，r 半径，life 烧多久，tall 火焰高度倍数 | Ignite a patch at (x,z): r = radius, life = burn time, tall = flame height multiplier
  ignite(x, z, r, life, tall = 1) { const k = Math.ceil(r / CELL); for (let b = -k; b <= k; b++) for (let a = -k; a <= k; a++) { const d = Math.hypot(a, b) * CELL; if (d > r + .1) continue; const i = this.idx(x + a * CELL, z + b * CELL), v = life * (1 - .45 * d / (r + CELL)); if (v > this.burn[i]) this.burn[i] = v; if (tall > this.tall[i]) this.tall[i] = tall; } this.live = true; }
  // 弹坑里是熔岩，不长火苗 | Inside the crater there is molten rock, not flames
  quench(x, z, r) { const k = Math.ceil(r / CELL); for (let b = -k; b <= k; b++) for (let a = -k; a <= k; a++) if (Math.hypot(a, b) * CELL <= r) { const i = this.idx(x + a * CELL, z + b * CELL); this.burn[i] = 0; this.heat[i] *= .5; } }
  douse(k) { for (let i = 0; i < this.n; i++) this.burn[i] = Math.min(this.burn[i], k); }
  clear() { this.burn.fill(0); this.heat.fill(0); this.char.fill(0); this.tall.fill(1); this.upload(); this.live = false; this.total = this.near = 0; }
  // 火不烧施法者：离人 safe 米以内的火自己矮下去 | Fire never burns its caster: flames within `safe` metres of them sink away
  step(dt, focus, safe, spread) {
    if (!this.live) return; const { burn, heat, char, tall, X, Z, n } = this; let sum = 0, near = 0, any = 0; const fx = focus.x, fz = focus.z;
    for (let i = 0; i < n; i++) {
      let x = (i % NC + .5) * CELL, z = ((i / NC | 0) + .5) * CELL; x += Math.round((fx - x) / SPAN) * SPAN; z += Math.round((fz - z) / SPAN) * SPAN; X[i] = x; Z[i] = z;
      if (burn[i] <= 0 && heat[i] < .004) { heat[i] = 0; tall[i] = 1; continue; }
      const d = Math.hypot(x - fx, z - fz); burn[i] = Math.max(0, burn[i] - dt); const g = cl(burn[i] / 3) * sm(safe - 1.5, safe + 4, d); const k = g > heat[i] ? 1.7 : .55; heat[i] += (g - heat[i]) * (1 - Math.exp(-k * dt)); char[i] = Math.min(1, char[i] + heat[i] * dt * .55); any = Math.max(any, burn[i], heat[i]); sum += heat[i]; near += heat[i] * Math.exp(-d * .045);
    }
    // 蔓延：烧得旺的格子点着旁边的格子 | Spreading: cells burning fiercely ignite their neighbours
    const tries = dt * spread * 900; for (let q = 0; q < tries; q++) { const i = Math.random() * n | 0; if (heat[i] < .55 || burn[i] < 1.5) continue; const a = (i % NC + (Math.random() * 3 | 0) - 1 + NC) % NC, b = ((i / NC | 0) + (Math.random() * 3 | 0) - 1 + NC) % NC, j = b * NC + a; const v = burn[i] * .78; if (v > burn[j]) { burn[j] = v; tall[j] = Math.max(tall[j], tall[i] * .96); } }
    this.total = sum; this.near = near; if (any <= .004) this.live = false; this.upload();
  }
  upload() { const { data, heat, char, n } = this; for (let i = 0; i < n; i++) { data[i * 4] = heat[i] * 255; data[i * 4 + 1] = char[i] * 255; data[i * 4 + 3] = 255; } this.tex.needsUpdate = true; }
  // 画火海：近处矮、远处高，十几米的火浪一层叠一层（901 章）| Draw the sea of fire: low nearby, tall further out, waves over ten metres high layered one behind another (ch. 901)
  draw(L, t, focus, H, gain, lod) {
    if (this.total <= 0) return; const { heat, tall, X, Z, h1, h2, h3, h4, n } = this;
    for (let i = 0; i < n; i++) {
      const q = heat[i]; if (q < .02) continue; const x = X[i] + (h1[i] - .5) * 3.4, z = Z[i] + (h2[i] - .5) * 3.4, d = Math.hypot(x - focus.x, z - focus.z); if (d > 135) continue; const near = sm(4, 27, d), top = H * tall[i]; const k = Math.pow(q, .75);
      if (d > 60 && h4[i] < lod) continue;
      if (h3[i] < .50) { const h = (2.4 + (top - 2.4) * near) * (.55 + .75 * h4[i]) * (.25 + .75 * k), w = h * (1.0 + .5 * h1[i]) + 1.4; L.push(x, -.05 * h, z, w, h, 1, t * (26 - 8 * near) + h2[i] * 64, gain * (.42 + .38 * k), .9, (h1[i] - .5) * .16, 1, (h2[i] - .5) * .16, 0, h4[i] < .5 ? -1 : 1, (1 - k) * .55); }
      else { const h = (1.7 + (top * .7 - 1.7) * near) * (.45 + .85 * h4[i]) * (.3 + .7 * k), w = h * .82 + .35; L.push(x, -.04 * h, z, w, h, 0, t * (30 - 10 * near) + h1[i] * 64, gain * (.5 + .4 * k), .8, (h2[i] - .5) * .2, 1, (h1[i] - .5) * .2, 0, h2[i] < .5 ? -1 : 1, (1 - k) * .55); }
      // 近处多加一层细碎的火舌，走近了看也有层次 | Extra layer of finer tongues nearby, so it holds up when you walk close
      if (d < 44) for (let j = 0; j < 2; j++) { const a = h1[(i * 7 + j * 13) % n], b = h2[(i * 5 + j * 29) % n], c = h3[(i * 3 + j * 17) % n], h = (1.3 + 5.2 * near * b) * (.5 + .5 * k) * (.6 + .6 * c); L.push(X[i] + (a - .5) * 5, -.06 * h, Z[i] + (c - .5) * 5, h * (j ? .72 : .95), h, j ? 2 : 0, t * 34 + b * 64, gain * (.55 + .4 * k), .7, (a - .5) * .3, 1, (b - .5) * .3, 0, a < .5 ? 1 : -1, (1 - k) * .6); }
    }
  }
}
