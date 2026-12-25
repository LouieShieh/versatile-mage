import * as THREE from 'three';
import { P } from './params.js';
import { StarTrack } from './startrack.js';
const lerp = (a, b, k) => a + (b - a) * k, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const sphere = () => { const z = rnd(-1, 1), a = rnd(Math.PI * 2), s = Math.sqrt(1 - z * z); return V(Math.cos(a) * s, z, Math.sin(a) * s); };

// 爆炸对物体的作用集中在这里。以后加能被破坏的建筑、箱子、墙，只要往 bodies 里放
// { center():Vector3, onBlast({origin, dist, falloff, impulse, heat, inCore, inOuter}) } 即可。
// Everything the explosion does to objects is handled here. To add destructible buildings, crates
// or walls later, just put an object with the two methods above into `bodies`.
export function applyBlast(bodies, origin, p = P) {
  for (const b of bodies) {
    const c = b.center(); const d = c.clone().sub(origin); const dist = d.length(); const reach = p.outerR * p.pushRange; if (dist > reach) continue;
    const falloff = dist <= p.coreR ? 1 : Math.pow(1 - (dist - p.coreR) / (reach - p.coreR), 1.15); const dir = dist > 1e-3 ? d.divideScalar(dist) : V(0, 1, 0);
    b.onBlast({ origin, dist, falloff, impulse: dir.multiplyScalar(p.push * falloff), heat: cl(1 - dist / p.outerR), inCore: dist <= p.coreR, inOuter: dist <= p.outerR });
  }
}

export class Spell {
  constructor({ scene, vols, sparks, world, mage, sound, bodies }) {
    Object.assign(this, { scene, vols, sparks, world, mage, sound, bodies }); this.track = new StarTrack(scene);
    this.state = 'idle'; this.u = 0; this.t = 0; this.wantThrow = false; this.events = {}; this.aim = V(0, 1, 20);
    this.hand = { position: V(), visible: false, k: 0 }; this.handGlow = vols.glow([.62, .055, .014], .05); this.bend = V();
    const L = (sh) => { const l = new THREE.PointLight(0xffffff, 0, 60, 2); l.color.setRGB(1, .20, .045); if (sh) { l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.bias = -.002; l.shadow.normalBias = .03; l.shadow.camera.near = .06; l.shadow.camera.far = 45; l.shadow.radius = 3; } scene.add(l); return l; };
    this.light = L(true); this.boomLight = L(true);
    this.bolts = [0, 1, 2].map(() => ({ on: false, bolt: { visible: false, len: 1, dir: V() }, seed: { visible: false, position: V(), R: 0 }, seedv: 0, glow: vols.glow([1.0, .09, .022], .05), p: V(), v: V(), o: V(), s: 0, st: '', t: 0, n: V(0, 1, 0) }));
    this.booms = [0, 1, 2].map(() => ({ on: false, flash: vols.glow([1, 1, 1], .02), halo: vols.glow([1, .2, .06], .35), p: V(), t: 0, air: 0, H: 0 }));
    this.flash = 0; this.last = { dist: 0 };
  }
  busy() { return this.state === 'cast' || this.state === 'hold'; }
  press() { if (this.state === 'cast' || this.state === 'hold') return; this.state = 'cast'; this.u = 0; this.n = 0; this.conv = false; this.wantThrow = false; this.held = true; this.track.seed = rnd(100); this.mage.set('cast'); }
  release() { this.held = false; if (this.state === 'hold') this.throwIt(); else if (this.state === 'cast') this.wantThrow = true; }
  cancel() { if (this.state === 'cast' || this.state === 'hold') { if (this.state === 'hold') for (let i = 0; i < 40; i++) this.ember(this.hand.position, .5, .5); this.state = 'idle'; this.mage.set('idle'); this.track.hide(); this.sound.lvl('fireG', 0); } }
  throwIt() { this.state = 'throw'; this.tt = 0; this.mage.set('throw'); this.sound.toss(); }
  // 握拳引爆：飞行途中、落地后都可以 | Clench the fist to detonate: works both in flight and after landing
  detonateAll() { let hit = false; for (const b of this.bolts) if (b.on && b.st !== 'hush') { hit = true; this.toHush(b, true); } if (hit) { this.mage.set('clench'); this.sound.clench(); } return hit; }
  armed() { return this.bolts.some((b) => b.on && b.st !== 'hush'); }
  ember(p, sp, T) { const d = sphere(); this.sparks.add(p.x + d.x * .06, p.y + d.y * .06, p.z + d.z * .06, d.x * sp, d.y * sp + .5, d.z * sp, rnd(.5, 1.3), rnd(.0022, .005), rnd(.6, .95) + T * .3, 1, 1.4, -.55); }
  launch() {
    const b = this.bolts.find((x) => !x.on) || this.bolts[0]; b.on = true; b.st = 'fly'; b.t = 0; b.s = 0; b.p.copy(this.mage.palm).addScaledVector(this.mage.palmN, .05); b.o.copy(b.p);
    const to = this.aim.clone().sub(b.p), L = to.length(), v = P.speed; const flat = Math.hypot(to.x, to.z); // 低抛弧线 | Low arc
    let dir = to.clone().normalize(); if (this.aimHit) { const g = P.gravity, y = to.y, D = v ** 4 - g * (g * flat * flat + 2 * y * v * v); if (D > 0 && flat > .5) { const an = Math.atan2(v * v - Math.sqrt(D), g * flat); dir.set(to.x / flat * Math.cos(an), Math.sin(an), to.z / flat * Math.cos(an)); } }
    b.v.copy(dir).multiplyScalar(v); b.seedv = rnd(64);
    for (let i = 0; i < 46; i++) { const d = sphere().multiplyScalar(rnd(.5, 2.6)); this.sparks.add(b.p.x, b.p.y, b.p.z, d.x + b.v.x * rnd(.05, .28), d.y + 1 + b.v.y * .1, d.z + b.v.z * rnd(.05, .28), rnd(.3, .9), rnd(.002, .005), rnd(.7, 1.1), 0, 2.2, 5); }
    this.state = 'idle'; this.last.thrown = b; this.events.launch?.(b); return b;
  }
  toHush(b, now) { b.st = 'hush'; b.t = 0; b.hd = now ? Math.min(.09, P.hush) : P.hush; this.sound.hush(b.hd); this.sound.lvl('flyG', 0); }
  boom(b) {
    const e = this.booms.find((x) => !x.on) || this.booms.reduce((a, x) => x.t > a.t ? x : a); e.on = true; e.t = 0; e.p.copy(b.p); const S = P.outerR / 3; e.air = b.p.y > 1.5 * S ? 1 : 0; e.H = Math.min(b.p.y, 1.5 * S); e.S = S; e.core = P.coreR; e.outer = P.outerR; e.sd = rnd(40);
    // 落点周围一丛一丛的余火、火球里翻滚的几团、往外窜的火舌 | Clumps of lingering ground fire, the rolling masses inside the fireball, and tongues of flame shooting outward
    e.fl = e.air ? [] : Array.from({ length: 74 }, () => { const a = rnd(6.283), r = Math.sqrt(Math.random()) * .96; return { x: Math.cos(a) * r * e.outer, z: Math.sin(a) * r * e.outer, h: (.55 + 1.45 * Math.pow(Math.random(), 1.6) * (1.15 - r)) * S, s: rnd(64), b: Math.random() < .35 ? 1 : 0, t0: .12 + r * .45 + rnd(.12), life: rnd(1.6, 4.4) * (1.15 - .45 * r), f: Math.random() < .5 ? -1 : 1 }; });
    e.pf = Array.from({ length: e.air ? 26 : 9 }, (_, i) => { const d = sphere(); if (!e.air) d.y = Math.abs(d.y) * .55 + .1; return { d, w: (e.air ? rnd(1.5, 2.3) : rnd(2.4, 3.9)) * e.core, s: rnd(5), t0: i < 3 ? 0 : rnd(.10), f: Math.random() < .5 ? -1 : 1 }; });
    e.tg = Array.from({ length: 22 }, () => { const d = sphere(); if (!e.air) d.y = Math.abs(d.y) * .8 + .12; d.normalize(); return { d, l: rnd(1.6, 3.5) * S, s: rnd(64), f: Math.random() < .5 ? -1 : 1 }; });
    const dist = b.p.distanceTo(this.camPos || this.mage.pos); this.sound.explode(dist, S); this.last = { dist: b.p.distanceTo(this.mage.pos), p: b.p.clone() };
    if (b.p.y < P.outerR * .8) this.world.scorch(b.p.x, b.p.z, P.outerR * (1 - .4 * b.p.y / P.outerR)); applyBlast(this.bodies, b.p);
    const s = this.sparks, p = b.p, add = (n, f) => { for (let i = 0; i < n; i++) f(i); };
    add(460, () => { const d = sphere(); if (!e.air) d.y = Math.abs(d.y) * .9 + .05; d.normalize(); const v = rnd(3, 19) * Math.sqrt(S) * (.5 + .5 * Math.random()); s.add(p.x + d.x * .3, Math.max(.03, p.y + d.y * .3), p.z + d.z * .3, d.x * v, d.y * v + 1.5, d.z * v, rnd(.5, 2.1), rnd(.004, .012), rnd(.85, 1.35), 0, rnd(.9, 2.2), 9.8); });
    if (!e.air) add(240, () => { const a = rnd(Math.PI * 2), v = rnd(7, 17) * Math.sqrt(S); s.add(p.x + Math.cos(a) * .4, .05, p.z + Math.sin(a) * .4, Math.cos(a) * v, rnd(.2, 2.6), Math.sin(a) * v, rnd(.25, .8), rnd(.004, .010), rnd(.8, 1.2), 0, 2.6, 7); });
    add(150, () => { const d = sphere(), r = rnd(.2, 1) * P.outerR * .75; s.add(p.x + d.x * r, Math.max(.05, p.y + Math.abs(d.y) * r * .8), p.z + d.z * r, d.x * rnd(.3, 2.4), rnd(.6, 3.4), d.z * rnd(.3, 2.4), rnd(1.4, 4.6), rnd(.0028, .0065), rnd(.75, 1.05), 1, rnd(.8, 1.5), -.35); });
    const near = cl(1 - dist / 42); this.flash = Math.max(this.flash, (.20 + .72 * near * near) * P.flash); this.events.boom?.(e, dist); b.on = false; b.bolt.visible = b.seed.visible = b.glow.visible = false;
  }
  step(dt, t) {
    this.t = t; const m = this.mage, D = P.castTime;
    this.flash *= Math.exp(-dt * 24); let li = 0; const lp = this.light.position;
    // ---- 起手：星子 -> 星轨 -> 收进掌心 | Wind-up: stars -> star track -> drawn into the palm ----
    if (this.state === 'cast') {
      this.u += dt / D; const u = this.u; while (this.n < 7 && u > StarTrack.lockAt(this.n)) { this.sound.star(this.n); this.events.star?.(this.n); this.n++; }
      if (!this.conv && u > StarTrack.CONV) { this.conv = true; this.sound.converge(D * .28); }
      this.track.update(u, t, m.pos, m.yaw, m.palm, dt, m.fp); const c = cl((u - .72) / .28); m.eye = cl(u * 2.2); m.wind.set(0, 0, 0); 
      const out = c * c * 1.5 + u * .25; m.wind.set(-Math.sin(m.yaw) * out, .55 * out, -Math.cos(m.yaw) * out); li = .5 + 1.6 * u + 5 * c * c; lp.copy(m.pos).add(V(0, 1.15, 0)).lerp(m.palm, .35 + .6 * c).addScaledVector(V(Math.sin(m.yaw), 0, Math.cos(m.yaw)), .25);
      if (Math.random() < dt * (14 + 90 * c)) { const a = rnd(6.283), r = rnd(.5, 1.1); this.sparks.add(m.pos.x + Math.cos(a) * r, m.pos.y + rnd(.05, 1.2), m.pos.z + Math.sin(a) * r, -Math.sin(a) * 1.4 * (1 + c), rnd(.4, 1.6), Math.cos(a) * 1.4 * (1 + c), rnd(.5, 1.2), rnd(.0018, .004), rnd(.5, .85), 1, 1.2, -.5); }
      if (u >= 1) { this.state = 'hold'; this.ht = 0; this.sound.ignite(); this.sound.lvl('fireG', .34); m.set('hold'); this.events.ignite?.();
        for (let i = 0; i < 90; i++) { const d = sphere(); const v = rnd(1, 4.6); this.sparks.add(m.palm.x, m.palm.y + .06, m.palm.z, d.x * v, d.y * v + 1.2, d.z * v, rnd(.35, 1.1), rnd(.002, .0055), rnd(.7, 1.15), 1, 2.6, 1.5); } }
    } else { this.track.update(this.u >= 1 && this.state === 'hold' ? (this.u += dt / Math.max(.4, D)) : 0, t, m.pos, m.yaw, m.palm, dt, m.fp); if (this.state !== 'hold') { m.eye = Math.max(0, m.eye - dt * 1.6); m.wind.multiplyScalar(Math.exp(-dt * 6)); } }
    // ---- 掌心起火 | Fire ignites in the palm ----
    const inHand = this.state === 'hold' || this.state === 'throw'; this.hand.visible = this.handGlow.visible = inHand;
    if (inHand) {
      if (this.state === 'hold') { this.ht += dt; if (this.wantThrow && this.ht > .12) this.throwIt(); } else { this.tt += dt; if (this.tt >= .20) { this.launch(); this.sound.lvl('fireG', 0); this.sound.lvl('flyG', .5); this.hand.visible = this.handGlow.visible = false; } }
      const h = this.state === 'hold' ? this.ht : 1; const pop = 1 + .9 * Math.exp(-h * 9) * Math.sin(Math.min(1, h * 14) * 3.14) + .05 * Math.sin(t * 13) + .04 * Math.sin(t * 29.3); this.hand.k = (1 - Math.exp(-h * 26)) * pop;
      this.hand.position.copy(m.palm).addScaledVector(m.palmN, .060); 
      const b = m.palmV.clone().multiplyScalar(-.13); b.y *= .3; if (b.length() > 1.0) b.setLength(1.0); this.bend.lerp(b, 1 - Math.exp(-dt * 18));
      this.handGlow.position.copy(this.hand.position); this.handGlow.material.uniforms.uSize.value = (m.fp ? .26 : .40) * (1 + 1.6 * Math.exp(-h * 8)); this.handGlow.material.uniforms.uSoft.value = .3; m.eye = 1; const o = .35 + 2.2 * Math.exp(-h * 7); m.wind.lerp(V(-Math.sin(m.yaw) * o * .8, o * .7, -Math.cos(m.yaw) * o * .8), 1 - Math.exp(-dt * 12));
      li = 3.4 * (1 + .16 * Math.sin(t * 21) + .11 * Math.sin(t * 37.7)) + 22 * Math.exp(-h * 9); lp.copy(this.hand.position).addScaledVector(V(0, 1, 0), .13);
      if (this.state === 'hold' && Math.random() < dt * 34) this.ember(this.hand.position, .5, .1);
    }
    // ---- 飞行、落点、引爆 | Flight, landing, detonation ----
    let fly = 0;
    for (const b of this.bolts) {
      if (!b.on) continue; b.t += dt;
      if (b.st === 'fly') {
        const p0 = b.p.clone(); b.v.y -= P.gravity * dt; b.p.addScaledVector(b.v, dt); b.s += b.v.length() * dt; let hit = false; if (b.p.y <= .10) { const k = (p0.y - .10) / Math.max(1e-4, p0.y - b.p.y); b.p.lerpVectors(p0, b.p, cl(k)); b.p.y = .10; hit = true; }
        const sp = b.v.length(), len = Math.min(b.s * .92, 1.2 + sp * .105); const dir = b.v.clone().divideScalar(sp); b.bolt.visible = b.s > .05; b.bolt.len = Math.max(.3, len); b.bolt.dir.copy(dir); b.seed.visible = false;
        b.glow.visible = true; b.glow.position.copy(b.p); b.glow.material.uniforms.uSize.value = 1.25; b.glow.material.uniforms.uSoft.value = .8; li = Math.max(li, 26 * (1 + .15 * Math.sin(t * 43))); lp.copy(b.p).add(V(0, .22, 0)).addScaledVector(dir, -.35); fly = 1 / (1 + b.p.distanceTo(this.camPos || m.pos) * .05);
        const n = dt * 210; for (let i = 0; i < n || Math.random() < n - i; i++) { const k = Math.random(), d = sphere(); this.sparks.add(p0.x + (b.p.x - p0.x) * k + d.x * .06, Math.max(.03, p0.y + (b.p.y - p0.y) * k + d.y * .06), p0.z + (b.p.z - p0.z) * k + d.z * .06, d.x * .8 + b.v.x * .07, d.y * .8 + .3, d.z * .8 + b.v.z * .07, rnd(.35, 1.5), rnd(.0025, .0065), rnd(.65, 1.05), 1, 1.8, -.25); if (i > 60) break; }
        if (hit) { if (P.detonate === 'manual') { b.st = 'wait'; b.t = 0; b.bolt.visible = false; this.sound.hush(.1); this.sound.lvl('flyG', 0); } else this.toHush(b); } else if (b.s > P.range) this.toHush(b, true);
      } else if (b.st === 'wait' || b.st === 'hush') { // 落点那一小团火，看上去像烛火 | The small flame at the impact point, looking like a candle
        b.bolt.visible = false; const R = b.st === 'wait' ? .060 * (1 + .1 * Math.sin(t * 9)) : .060 * (1 - .55 * cl(b.t / b.hd)); b.seed.visible = true; b.seed.position.copy(b.p).add(V(0, b.p.y <= .11 ? -.04 : 0, 0)); b.seed.R = R;
        b.glow.visible = true; b.glow.position.copy(b.seed.position); b.glow.material.uniforms.uSize.value = .42; b.glow.material.uniforms.uSoft.value = .3; li = Math.max(li, 1.6); lp.copy(b.p).add(V(0, .25, 0)); if (b.st === 'wait' && Math.random() < dt * 12) this.ember(b.p, .3, 0);
        if (b.st === 'wait' && b.t > 10) this.toHush(b); else if (b.st === 'hush' && b.t >= b.hd) this.boom(b);
      }
    }
    if (!fly) this.sound.lvl('flyG', 0); else this.sound.lvl('flyG', .6 * fly); this.light.intensity = li;
    // ---- 爆炸 | Explosion ----
    let bi = 0, burn = 0; this.shock = []; this.hazes = [];
    this.booms.forEach((e, i) => {
      const gb = this.world.gu.uB.value[i]; if (!e.on) { gb.w = 0; e.flash.visible = e.halo.visible = false; return; } e.t += dt; const T = e.t, S = e.S; const life = 5.6; if (T > life) { e.on = false; gb.w = 0; e.flash.visible = e.halo.visible = false; return; }
      const F = P.flash; const f = Math.exp(-T * 19) * F; e.flash.visible = f > .01; e.flash.position.copy(e.p).add(V(0, .45 * S, 0)); const fu = e.flash.material.uniforms; fu.uSize.value = 7.5 * S * (.55 + T * 3); fu.uSoft.value = 1.6 * S; fu.uColor.value.setRGB(34 * f, 7.5 * f, 3.0 * f); fu.uRays.value = .8; fu.uSeed.value = e.sd;
      const h = (Math.exp(-T * 3.6) * 1.25 + Math.exp(-T * 1.0) * .10 * (T < 4 ? 1 : 0)) * (.6 + .4 * F); e.halo.visible = h > .01; e.halo.position.copy(e.p).add(V(0, .7 * S, 0)); e.halo.material.uniforms.uSize.value = 6.6 * S; e.halo.material.uniforms.uSoft.value = 3 * S; e.halo.material.uniforms.uColor.value.setRGB(.42 * h, .034 * h, .008 * h); 
      const fl = 1 + .20 * Math.sin(T * 41 + e.sd) + .14 * Math.sin(T * 67); const I = (1500 * Math.exp(-T * 11) * (.4 + .6 * F) + 330 * Math.exp(-T * 3.3) * fl + 34 * Math.exp(-T * .85) * fl * (1 - cl((T - 3) / 1.6))) * S * S; if (I > bi) { bi = I; this.boomLight.position.copy(e.p).add(V(0, .55 * S + Math.min(T, 1.2) * .9 * S, 0)); }
      const R = e.outer * (1 - Math.pow(1 - cl(T * 1.5), 1.6)); gb.set(e.p.x, e.p.z, R, e.p.y < e.outer * 1.4 ? (30 * Math.exp(-T * 3.6) + 1.2 * Math.exp(-T * .8) * (1 - cl((T - 2.6) / 1.6))) * (1 - e.p.y / (e.outer * 1.6)) : 0); this.world.gu.uBC.value[i] = 1.4;
      if (T < 1.0) this.shock.push({ p: e.p.clone().add(V(0, .5 * S, 0)), r: S * (.6 + 15.5 * (1 - Math.exp(-T * 2.3))), k: .018 * Math.exp(-T * 4.6) * cl(T * 40) }); if (T < 4.2) this.hazes.push({ p: e.p.clone().add(V(0, 1.6 * S, 0)), r: 2.3 * S, k: .0045 * cl(T * 4) * Math.exp(-T * .75) }); burn = Math.max(burn, cl(T * 2) * (1 - cl((T - 2.4) / 2.2)) / (1 + e.p.distanceTo(this.camPos || m.pos) * .07));
      if (!e.air && T > .3 && T < 3.4 && Math.random() < dt * 60 * (1 - T / 3.6)) { const a = rnd(6.283), r = Math.sqrt(Math.random()) * e.outer * .85; this.sparks.add(e.p.x + Math.cos(a) * r, .1, e.p.z + Math.sin(a) * r, rnd(-.4, .4), rnd(.8, 2.3), rnd(-.4, .4), rnd(.8, 2.6), rnd(.0024, .005), rnd(.6, .95), 1, .9, -.4); }
    });
    this.boomLight.intensity = bi; this.sound.lvl('burnG', burn * .5); if (inHand && this.state === 'hold') this.hazes.push({ p: this.hand.position.clone().add(V(0, .12, 0)), r: .26, k: .0042 }); if (this.state === 'cast' && this.u > .72) this.hazes.push({ p: m.pos.clone().add(V(0, 1.2, 0)), r: 1.1, k: .009 * cl((this.u - .72) / .28) });
  }
  // 画火：全部用流体模拟拍出来的真实火焰 | Drawing the fire: everything uses flames filmed from the fluid simulation
  draw(L, t) {
    if (this.hand.visible) { const p = this.hand.position, k = this.hand.k, b = this.bend; for (let j = 0; j < 3; j++) { const h = (.50 - j * .07) * k * (this.mage.fp ? .70 : 1), w = h * [.70, .80, .84][j]; L.push(p.x + (j - 1) * .02, p.y - .055, p.z + (j - 1) * .012, w, h, j === 2 ? 2 : 0, t * (38 + j * 6) + j * 21, [1.15, 1, .9][j], .7, b.x * .8, 1, b.z * .8, j ? 0 : .12, j % 2 ? 1 : -1, .02); } }
    for (const b of this.bolts) {
      if (!b.on) continue; if (b.bolt.visible) { const d = b.bolt.dir, l = b.bolt.len; for (let j = 0; j < 5; j++) { const h = l * (1 - j * .15) + .3, w = .62 - j * .05 + h * .07; L.push(b.p.x + d.x * .12, b.p.y + d.y * .12, b.p.z + d.z * .12, w, h, j % 2 ? 0 : 2, t * 60 + b.seedv + j * 19, 1.35, .6, -d.x + (j - 2) * .016, -d.y + (j % 2) * .03, -d.z, j ? 0 : 1.3, j % 2 ? 1 : -1, 0, .05); } }
      if (b.seed.visible) { const p = b.seed.position, h = b.seed.R * 5.2; for (let j = 0; j < 2; j++) L.push(p.x, p.y - .03, p.z, h * .8, h * (1 - j * .2), 0, t * 34 + j * 23, 1.1, .6, 0, 1, 0, j ? 0 : .5, j ? 1 : -1, 0); }
    }
    for (const e of this.booms) {
      if (!e.on) continue; const T = e.t, S = e.S, p = e.p;
      for (const f of e.pf) { const q = T - f.t0; if (q < 0) continue; const fr = 1 + f.s * .4 + q * 25; if (fr > 62) continue; const o = e.core * (e.air ? .4 + 2.1 * (1 - Math.exp(-q * 5)) : .15 + .75 * (1 - Math.exp(-q * 6))), w = f.w * (.75 + .85 * (1 - Math.exp(-q * 3.2))), up = (e.air ? .25 : .55) * q * S; L.push(p.x + f.d.x * o, p.y + f.d.y * o + up, p.z + f.d.z * o, w, w, 3, fr, 1.35 * Math.exp(-q * .8), .9 * (1 - cl((q - .9) / 1.3)), 0, 1, 0, 0, f.f, 0, .42); }
      if (T < .62) for (const f of e.tg) { const k = cl(T / .16), l = f.l * (1 - Math.pow(1 - k, 2)) * (1 + T * .5); L.push(p.x + f.d.x * e.core * .5, p.y + f.d.y * e.core * .5, p.z + f.d.z * e.core * .5, l * .62, l, 2, T * 60 + f.s, 1.7 * (1 - T / .7), .5, f.d.x, f.d.y, f.d.z, 0, f.f, cl((T - .18) / .44) * .9); }
      if (!e.air) for (let i = 0; i < 3; i++) { // 一圈接一圈往外翻的火浪（60 章）| Rings of fire rolling outward one after another (ch. 60)
        const q = (T - .03 - i * .23) / (.84 + .05 * i); if (q <= 0 || q >= 1) continue; const R = e.outer * lerp(.10, 1 - .04 * i, 1 - Math.pow(1 - Math.min(q / .8, 1), 1.45)), n = 30, h = S * (1.5 - .15 * i) * Math.sin(Math.min(1, q * 3.4) * 1.57) * (1 - .55 * q); for (let j = 0; j < n; j++) { const a = (j + i * .37 + .35 * Math.sin(j * 5.3 + i)) / n * 6.283, x = Math.cos(a), z = Math.sin(a), v = .7 + .55 * Math.abs(Math.sin(j * 3.7 + e.sd + i)); L.push(p.x + x * R, -.03, p.z + z * R, Math.max(h * .9, R * 6.283 / n * 2.1), h * v, j % 3 ? 1 : 0, t * 44 + j * 23 + i * 9, 1.55 * (1 - q * .4), .8, x * .75, 1, z * .75, 0, j % 2 ? 1 : -1, q * q * .75); } }
      for (const f of e.fl) { const q = (T - f.t0) / f.life; if (q <= 0 || q >= 1) continue; const h = f.h * Math.min(1, q * 9) * (1 - .55 * q); L.push(p.x + f.x, -.02, p.z + f.z, h * (f.b ? 1.5 : .85), h, f.b, t * 34 + f.s, 1.15 * (1 - q * .3), .7, 0, 1, 0, 0, f.f, Math.max(0, q - .55) * 1.9); }
    }
  }
  clear() { for (const b of this.bolts) { b.on = false; b.bolt.visible = b.seed.visible = b.glow.visible = false; } for (const e of this.booms) e.t = 99; this.cancel(); this.state = 'idle'; this.track.hide(); this.hand.visible = this.handGlow.visible = false; this.sparks.clear(); this.world.clearScorch(); this.flash = 0; }
}
