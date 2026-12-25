import * as THREE from 'three';
import { P } from '../params.js';
import { FIRES } from '../fx/palette.js';
import { ASPECT } from '../fx/flipbook.js';
import { applyBlast } from '../spell.js';
import { Constellation, chartAt, CHART_END, LINK_END } from './constellation.js';
import { makeCloud } from './cloud.js';
import { FireField } from './firefield.js';
import { Flower, PETALS } from './flower.js';
import { makeStone } from './stone.js';
import { Swords } from './swords.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, lerp = (a, b, k) => a + (b - a) * k, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const F = 12, MAXD = 1500, MAXB = 420, MAXS = 170, SAFE = 8.5; // 每滴火雨记 12 个数；同时最多多少滴、多少次溅开、多少团烟；施法者身边不起火的半径 | Numbers stored per drop; most drops, splashes and smoke puffs at once; radius around the caster that never burns
const TORCH = ASPECT[2];

// 天焰葬礼。form：rain 焰雨（第一级）/ stone 地狱火（第二级）/ flower 千瓣焰花（第三级）/ sword 炎姬剑羽（第四级）
// Skyfire Burial. form: rain = Flame Rain (level 1) / stone = Hellfire (level 2) / flower = Thousand-Petal Bloom (level 3) / sword = Flame Belle Sword Feathers (level 4)
export class SkyFire {
  constructor({ scene, vols, sparks, world, mage, sound, bodies, noise }) {
    Object.assign(this, { scene, vols, sparks, world, mage, sound, bodies }); this.form = 'rain'; this.stars = new Constellation(scene); this.field = new FireField(world); this.flower = new Flower(vols, noise); this.stone = makeStone(scene, noise); this.swords = new Swords(scene, noise); this.crowns = [];
    this.cloudVol = makeCloud(vols); this.cloudVol.renderOrder = -1e6; this.events = {}; this.aim = V(0, 0, 40); this.state = 'idle'; this.u = 0; this.g = 0; this.t = 0; this.flash = 0; this.shock = []; this.hazes = []; this.expo = 1; this.glowK = 0;
    this.drops = new Float32Array(MAXD * F); this.nd = 0; this.burst = new Float32Array(MAXB * 8); this.nb = 0; this.smoke = new Float32Array(MAXS * 8); this.ns = 0; this.waves = [];
    this.light = new THREE.PointLight(0xffffff, 0, 90, 2); this.sun = new THREE.PointLight(0xffffff, 0, 900, 1.4); scene.add(this.light, this.sun);
    this.orbGlow = vols.glow([1, .1, .03], .05); this.boomGlow = vols.glow([1, .3, .1], .03); this.handGlow = [vols.glow([1, .1, .03], .06), vols.glow([1, .1, .03], .06)]; for (const g of [this.orbGlow, this.boomGlow, ...this.handGlow]) g.renderOrder = 1e6; this.flower.mesh.renderOrder = 1e5;
    this.cloud = { on: false, c: V(), t: 0, R: 0, fade: 1, rain: 0, seed: 0, pour: 0, feed: 0, left: 0, said: false }; this.orb = { on: false, p: V(), t: 0 }; this.rock = { on: false, p: V(), v: V(), to: V(), t: 0 }; this.bloom = { on: false, t: 0, c: V() }; this.setFire(P.fire);
  }
  setFire(i) { this.fire = FIRES[i] || FIRES[0]; this.stars.setFire(this.fire); this.flower.setFire(this.fire); this.swords.setFire(this.fire); for (const m of [this.cloudVol.material.uniforms, this.stone.material.uniforms]) { m.uEdge.value.set(...this.fire.edge); m.uCore.value.set(...this.fire.core); } const l = this.fire.light; this.light.color.setRGB(...l); this.sun.color.setRGB(...l); this.events.fire?.(this.fire); }
  glowCol(m, k) { const e = this.fire.edge, c = this.fire.core; m.material.uniforms.uColor.value.setRGB((e[0] * .6 + c[0] * .4) * k, (e[1] * .6 + c[1] * .4) * k, (e[2] * .6 + c[2] * .4) * k); }
  busy() { return this.state !== 'idle'; }
  active() { return this.busy() || this.cloud.on || this.orb.on || this.rock.on || this.bloom.on || this.swords.on || this.field.live || this.nd > 0; }
  raining() { return this.cloud.on && this.cloud.said && this.cloud.left > 0; }

  // ---------- 操作 | Controls ----------
  press() {
    if (this.state !== 'idle') return; this.held = true;
    if (this.raining() && this.form === 'rain') { this.state = 'feed'; this.mage.set('feed'); return; }   // 火雨不停：继续往天上送火（734、1266 章）| Keep the rain going by sending more fire up (ch. 734, 1266)
    if (this.orb.on || this.rock.on || this.bloom.on || this.swords.on && !this.swords.list.every((s) => s.st > 1)) return; this.state = 'cast'; this.u = 0; this.g = 0; this.n = 0; this.linked = false; this.want = false; this.mage.set('sky'); this.mage.lift = 0; this.sound.lvl('starG', .16);
  }
  release() { this.held = false; if (this.state === 'cast') this.want = true; else if (this.state === 'hold') this.push(); else if (this.state === 'feed') { this.state = 'idle'; this.mage.set('idle'); } }
  cancel() { if (this.state === 'cast' || this.state === 'hold') { this.stars.hide(); this.sound.lvl('fireG', 0); this.sound.lvl('starG', 0); this.scatter(this.mage.palm, 40, 2); this.scatter(this.mage.palmL, 40, 2); } this.state = 'idle'; this.mage.set('idle'); }
  // 右键：把火云收拢，对着准星倾泻（748、914 章）| Right button: gather the cloud and pour it on the crosshair (ch. 748, 914)
  focus(on) { this.pouring = on && this.raining(); return this.pouring; }
  dismiss() { const c = this.cloud; if (c.on && c.left > 0) { c.left = 0; this.field.douse(2.2); return true; } return false; }                                // 随时收火（910 章）| Dismiss the fire at will (ch. 910)
  push() { this.state = 'push'; this.pt = 0; this.mage.set('push'); this.sound.toss(); this.sound.pushUp(); }
  launch() {
    const o = this.orb, m = this.mage; o.on = true; o.t = 0; o.p.copy(m.palm).add(m.palmL).multiplyScalar(.5); o.p.y += .4; o.fp = m.fp; if (m.fp) o.p.add(V(Math.sin(m.yaw) * 1.5, .5, Math.cos(m.yaw) * 1.5)); /* 第一人称从身前升起，不糊住眼睛 | In first person it rises from just ahead, so it does not cover the eyes */ o.o = o.p.clone(); const h = this.form === 'flower' ? P.skyH * 1.25 : P.skyH; o.to = V(o.p.x + Math.sin(m.yaw) * 5, h, o.p.z + Math.cos(m.yaw) * 5); this.scatter(o.p, 140, 7); this.sound.lvl('fireG', 0); this.sound.lvl('flyG', .7); this.events.launch?.(o);
  }
  scatter(p, n, v, up = 1) { for (let i = 0; i < n; i++) { const z = rnd(-1, 1), a = rnd(6.283), s = Math.sqrt(1 - z * z), k = v * rnd(.3, 1); this.sparks.add(p.x, p.y, p.z, Math.cos(a) * s * k, z * k + up, Math.sin(a) * s * k, rnd(.4, 1.6), rnd(.003, .008), rnd(.7, 1.15), 1, 1.4, 1.5); } }

  // ---------- 火雨、溅开、烟 | Rain, splashes, smoke ----------
  // kind 0 火雨 1 第一滴 2 花瓣陨火 | kind 0 = rain, 1 = the very first drop, 2 = a falling petal
  addDrop(x, y, z, tx, tz, sp, size, kind) { if (this.nd >= MAXD) return; const d = this.drops, o = this.nd++ * F, dx = tx - x, dy = -y, dz = tz - z, L = Math.hypot(dx, dy, dz) || 1; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = dx / L * sp; d[o + 4] = dy / L * sp; d[o + 5] = dz / L * sp; d[o + 6] = size; d[o + 7] = Math.random(); d[o + 8] = kind; d[o + 9] = 0; }
  rainDrop(kind = 0) {
    const c = this.cloud, f = this.mage.pos, k = c.pour; const R = lerp(P.skyR, 13, k), cx = lerp(c.gx, c.c.x, k), cz = lerp(c.gz, c.c.z, k); let x, z, q = 0; do { const a = rnd(6.283), r = Math.sqrt(Math.random()) * R; x = cx + Math.cos(a) * r; z = cz + Math.sin(a) * r; } while (Math.hypot(x - f.x, z - f.z) < SAFE && ++q < 8); if (q >= 8) return;
    const h = c.c.y - 3 + rnd(-2, 2); if (kind === 1) { const a = this.mage.yaw + .30; x = f.x + Math.sin(a) * 21; z = f.z + Math.cos(a) * 21; }
    this.addDrop(x - h * c.wx + rnd(-3, 3), h, z - h * c.wz + rnd(-3, 3), x, z, kind === 1 ? 30 : rnd(27, 39), kind === 1 ? .95 : (.22 + .34 * Math.pow(Math.random(), 2.2)) * P.dropS, kind);
  }
  addBurst(x, y, z, w, life, seed, gain = 1) { const i = this.nb < MAXB ? this.nb++ : Math.random() * MAXB | 0; this.burst.set([x, y, z, w, 0, life, seed, gain], i * 8); }
  addSmoke(x, y, z, w, life, vy, dust = 0) { const i = this.ns < MAXS ? this.ns++ : Math.random() * MAXS | 0; this.smoke.set([x, y, z, w, 0, life, vy, dust], i * 8); }
  land(x, z, size, kind) {
    const c = this.camPos || this.mage.pos, d = Math.hypot(x - c.x, z - c.z), big = kind === 2, one = kind === 1; const w = big ? rnd(9, 14) : one ? 9 : (3.2 + size * 7) * rnd(.8, 1.2); this.addBurst(x, .15, z, w, big ? 1.5 : one ? 1.4 : rnd(.7, 1.05), Math.random());
    this.field.ignite(x, z, big ? 7 : one ? 6 : 2, (big ? 9 : 6.5) * P.seaT / 12 * rnd(.8, 1.25), big ? 1.75 : 1); const n = Math.min(60, Math.round((big ? 40 : one ? 90 : 16) * cl(1.3 - d / 80, .12, 1))); const s = this.sparks;
    for (let i = 0; i < n; i++) { const a = rnd(6.283), v = rnd(2, big || one ? 15 : 8.5), up = rnd(1.5, big || one ? 14 : 8); s.add(x, .15, z, Math.cos(a) * v, up, Math.sin(a) * v, rnd(.4, 1.5), rnd(.005, .014), rnd(.8, 1.25), 0, 1.1, 9.8); }
    if (d < 70 || big || one) this.sound.drop(d, big ? 1.6 : one ? 1.8 : size * 1.5); if (big || one) { this.flash = Math.max(this.flash, .16 * cl(1 - d / 90) * P.flash); this.events.thud?.(d, big ? .30 : .5); } if (one) this.shock.push({ p: V(x, 1, z), r0: 1, t: 0, k: .02, v: 22, life: .6 });
  }

  // ---------- 地狱火石 | The Hellfire stone ----------
  callStone() {
    const r = this.rock, m = this.mage; const d = V(this.aim.x - m.pos.x, 0, this.aim.z - m.pos.z); const L = cl(d.length(), 42, 130); d.setLength(L || 60); if (!isFinite(d.x) || d.lengthSq() < 1) d.set(Math.sin(m.yaw), 0, Math.cos(m.yaw)).multiplyScalar(60);
    r.to.copy(m.pos).add(d).setY(0); const side = V(d.z, 0, -d.x).normalize(); r.from = r.to.clone().addScaledVector(d.normalize(), 210).addScaledVector(side, 120).setY(330); r.T = 3.3; r.t = 0; r.on = true; r.R = P.stoneR; r.dir = r.to.clone().sub(r.from).normalize(); this.sound.roar(r.T); this.events.stone?.(r);
  }
  hitStone() {
    const r = this.rock, p = r.to, R = r.R, S = R / 4.5; r.on = false; this.stone.visible = false; const c = this.camPos || this.mage.pos, d = c.distanceTo(p); this.world.crater(p.x, p.z, R * 3.4); this.sound.impact(d); this.flash = Math.max(this.flash, .85 * P.flash); this.events.hit?.(r, d);
    this.calm = true; const W = P.stoneW; this.waves.push({ x: p.x, z: p.z, t: 0, R: W, S }); this.field.ignite(p.x, p.z, W * .42, P.seaT, 1.45); this.field.quench(p.x, p.z, R * 4); this.shock.push({ p: V(p.x, 4, p.z), r0: 2, t: 0, k: .016, v: 95, life: 1.5 });
    for (let i = 0; i < 26; i++) { const a = rnd(6.283), q = Math.pow(Math.random(), .6) * R * 2.6; this.addBurst(p.x + Math.cos(a) * q, rnd(0, 7) * S, p.z + Math.sin(a) * q, rnd(20, 42) * S, rnd(1.5, 2.8), Math.random(), 1.5); }
    for (let i = 0; i < 12; i++) { const a = rnd(6.283), q = rnd(1.6) * R; this.addBurst(p.x + Math.cos(a) * q, (10 + i * 2.6) * S, p.z + Math.sin(a) * q, rnd(30, 46) * S * (1 - i * .025), rnd(2.4, 3.6), Math.random(), 1.35); } // 冲天的火柱 | A column of fire rising into the sky
    for (let i = 0; i < 46; i++) { const a = rnd(6.283), q = rnd(1, 5) * R; this.addSmoke(p.x + Math.cos(a) * q, rnd(1, 7), p.z + Math.sin(a) * q, rnd(16, 34) * S, rnd(4, 9), rnd(1, 5), rnd(.35, 1)); }
    const s = this.sparks; for (let i = 0; i < 1500; i++) { const a = rnd(6.283), v = rnd(8, 62) * Math.sqrt(S), e = Math.pow(Math.random(), .7) * 1.35, h = Math.cos(e) * v; s.add(p.x + Math.cos(a) * R, 1, p.z + Math.sin(a) * R, Math.cos(a) * h, Math.sin(e) * v, Math.sin(a) * h, rnd(1.2, 4.6), rnd(.02, .07), rnd(.85, 1.4), 0, rnd(.25, .8), 12); }
    for (let i = 0; i < 34; i++) { const a = rnd(6.283), q = rnd(16, W * .95), x = p.x + Math.cos(a) * 3, z = p.z + Math.sin(a) * 3; const T = rnd(1.4, 3.4); if (this.nd < MAXD) { const o = this.nd++ * F; this.drops.set([x, 3, z, Math.cos(a) * q / T, 9.8 * T / 2, Math.sin(a) * q / T, rnd(.4, 1.0), Math.random(), 3, 0, 0, 0], o); } } // 迸飞的燃烧碎石 | Burning debris thrown outward
    applyBlast(this.bodies, V(p.x, 1, p.z), { coreR: R * 2, outerR: W * .62, pushRange: 1.35, push: 17 });
  }

  // ---------- 炎姬剑羽 | Flame Belle Sword Feathers ----------
  callSwords(c) { const m = this.mage, d = V(this.aim.x - m.pos.x, 0, this.aim.z - m.pos.z); d.setLength(cl(d.length() || 50, 40, 110)); const to = m.pos.clone().add(d); this.swords.start(c, m.yaw, to, P.swordW, P.swordL); this.calm = true; this.seaK = .42; this.sw = false; this.swAt = to; this.sound.bloom(); this.events.swords?.(to); }
  hitSword(s) {
    const c = this.camPos || this.mage.pos, d = c.distanceTo(s.to), x = s.to.x, z = s.to.z; this.sound.clang(d); this.crowns.push({ x, z, t: 0, s: Math.random() * 9 }); this.addBurst(x, .6, z, rnd(9, 13), rnd(.8, 1.2), Math.random(), 1.2); this.field.ignite(x, z, 7, P.seaT * rnd(.7, .95), 1); this.events.thud?.(d, .34); this.flash = Math.max(this.flash, .10 * P.flash); const k = this.sparks; for (let i = 0; i < 46; i++) { const a = rnd(6.283), v = rnd(6, 26); k.add(x, .3, z, Math.cos(a) * v, rnd(3, 19), Math.sin(a) * v, rnd(.5, 1.7), rnd(.008, .022), rnd(.9, 1.35), 0, 1, 10); }
    applyBlast(this.bodies, V(x, .5, z), { coreR: 2, outerR: 8, pushRange: 1.2, push: 10 });
  }

  // ---------- 每帧计算 | Per-frame simulation ----------
  step(dt, t) {
    this.t = t; const m = this.mage, s = this.sparks; this.flash *= Math.exp(-dt * 7); this.shock = this.shock.filter((w) => (w.t += dt) < w.life); for (const w of this.shock) w.r = w.r0 + w.v * w.t; let hand = 0;
    // 起手：七幅星图一幅幅亮起，连成星座，化作火流进双手 | Wind-up: seven star charts light up in turn, link into a constellation, then flow into both hands as fire
    if (this.state === 'cast') {
      this.u += dt / P.skyCast; const u = this.u; while (this.n < 7 && u > chartAt(this.n + 1) - .012) { this.sound.star(this.n); this.events.star?.(this.n); this.n++; } if (!this.linked && u > LINK_END - .01) { this.linked = true; this.sound.converge(.6); this.events.linked?.(); }
      this.g = sm(1, 1.24, u); m.lift = sm(.05, 1.18, u) * .72; m.eye = cl(u * 1.6); const o = .15 + 1.5 * sm(.8, 1.2, u); m.wind.set(-Math.sin(m.yaw) * o * .4, o, -Math.cos(m.yaw) * o * .4); hand = sm(.98, 1.24, u) + .25 * sm(.1, .9, u);
      if (Math.random() < dt * 60 * u) { const a = rnd(6.283), r = rnd(.6, 2.3); s.add(m.pos.x + Math.cos(a) * r, m.pos.y + rnd(.05, 1), m.pos.z + Math.sin(a) * r, -Math.sin(a) * 1.6, rnd(.6, 2.4), Math.cos(a) * 1.6, rnd(.6, 1.6), rnd(.002, .0045), rnd(.5, .95), 1, 1.1, -.6); }
      if (u >= 1.24) { this.state = 'hold'; this.ht = 0; this.stars.hide(); this.sound.lvl('starG', 0); this.sound.ignite(); this.sound.lvl('fireG', .6); this.scatter(m.palm, 70, 4.2); this.scatter(m.palmL, 70, 4.2); this.events.ignite?.(); }
    } else if (this.state === 'hold') { this.ht += dt; hand = 1; m.lift = lerp(m.lift, 1, 1 - Math.exp(-dt * 2.2)); m.eye = 1; m.wind.lerp(V(0, .9, 0), 1 - Math.exp(-dt * 6)); if (this.want && this.ht > .35) this.push(); for (const p of [m.palm, m.palmL]) if (Math.random() < dt * 40) s.add(p.x + rnd(-.1, .1), p.y + .2, p.z + rnd(-.1, .1), rnd(-.3, .3), rnd(1, 2.4), rnd(-.3, .3), rnd(.5, 1.4), rnd(.002, .005), rnd(.7, 1), 1, 1.2, -.5); }
    else if (this.state === 'push') { this.pt += dt; hand = this.pt < .24 ? 1.25 : 0; if (this.pt >= .24 && !this.orb.on && !this.sent) { this.sent = true; this.launch(); } if (this.pt > 1.0) { this.sent = false; this.state = 'idle'; if (m.action === 'push') m.set('idle'); } }
    else if (this.state === 'feed') { hand = 1; m.eye = 1; if (!this.raining()) { this.state = 'idle'; m.set('idle'); } else { this.cloud.feed = Math.min(1, this.cloud.feed + dt * 1.6); this.cloud.left = Math.max(this.cloud.left, 2.4); } }
    if (this.state === 'idle' && !this.cloud.on) m.eye = Math.max(0, m.eye - dt * .8);
    this.handK = lerp(this.handK ?? 0, hand, 1 - Math.exp(-dt * (hand > (this.handK ?? 0) ? 7 : 22)));
    this.stars.update(this.state === 'cast' ? cl(this.u) : 0, this.g, t, dt, m.pos, m.yaw, m.palm, m.palmL, this.form === 'sword' ? 1.45 : 1);

    // 火团像烟花一样窜上天（734 章）| The fire shoots up like a firework (ch. 734)
    const o = this.orb; if (o.on) { o.t += dt; const T = 1.25, k = cl(o.t / T), e = 1 - Math.pow(1 - k, 1.9); const p0 = o.p.clone(); o.p.lerpVectors(o.o, o.to, e); o.v = o.p.distanceTo(p0) / Math.max(dt, 1e-4); const n = dt * 420; for (let i = 0; i < n; i++) { const q = Math.random(); s.add(lerp(p0.x, o.p.x, q) + rnd(-.3, .3), lerp(p0.y, o.p.y, q), lerp(p0.z, o.p.z, q) + rnd(-.3, .3), rnd(-2, 2), rnd(-4, 3), rnd(-2, 2), rnd(.5, 2), rnd(.006, .016), rnd(.75, 1.2), 1, 1.2, 2.5); }
      if (k >= 1) { o.on = false; this.sound.lvl('flyG', 0); this.open(o.p); } }

    // 火云：炸开、铺满、降雨、散去 | The cloud: burst, spread, rain, disperse
    const c = this.cloud; this.pourNow = this.pouring && this.raining();
    if (c.on) {
      c.t += dt; c.feed = Math.max(0, c.feed - dt * .5); c.pour = lerp(c.pour, this.pourNow ? 1 : 0, 1 - Math.exp(-dt * (this.pourNow ? 1.5 : .8))); if (this.pourNow) { const q = V(this.aim.x, c.c.y, this.aim.z).sub(c.c); q.y = 0; const L = q.length(); if (L > .1) c.c.addScaledVector(q.divideScalar(L), Math.min(L, 38 * dt)); }
      if (!c.said && c.t > 1.7) { c.said = true; c.left = P.rainT; this.sound.fall(); this.events.fall?.(); if (this.state === 'idle') m.set('fall'); this.rainDrop(1); }
      if (c.said && c.left > 0) { c.rt = (c.rt || 0) + dt; c.left -= dt; const k = sm(1.0, 3.2, c.rt); const rate = (c.rt < .55 ? 0 : lerp(14, 460, k * k)) * P.rainK * cl(c.left / 1.2) * (1 + .5 * c.feed) * (1 + .25 * c.pour); c.acc = (c.acc || 0) + rate * dt; while (c.acc >= 1) { c.acc--; this.rainDrop(); } c.rate = rate; } else c.rate = 0;
      if (c.said && c.left <= 0) { c.fade -= dt / 4.2; if (c.fade <= 0) { c.on = false; this.cloudVol.visible = false; } }
    }
    // 花 | The flower
    const b = this.bloom; if (b.on) { b.t += dt; const f = this.flower; if (!b.go && b.t > 3.1) { b.go = true; f.schedule(P.rainT * .85); b.ft = 0; this.sound.fall(); this.events.fall?.(); if (this.state === 'idle') m.set('fall'); }
      if (b.go) { b.ft += dt; const S = P.skyR / 100, q = V(); while (f.ni < PETALS && f.fall[f.next[f.ni] * 2] < b.ft) { const i = f.next[f.ni++]; f.tip(i, S * 1.95, q); let x, z, g = 0; const a0 = f.d[i * 4] + rnd(-.7, .7); do { const a = a0 + g * rnd(-1, 1), r = Math.sqrt(Math.random()) * P.skyR; x = b.gx + Math.cos(a) * r; z = b.gz + Math.sin(a) * r; } while (Math.hypot(x - m.pos.x, z - m.pos.z) < SAFE + 3 && ++g < 8); if (g < 8) this.addDrop(q.x, q.y, q.z, x, z, rnd(30, 42), rnd(.7, 1.25), 2); } if (b.ft > P.rainT * .85 + 1) { b.on = false; f.mesh.visible = false; } } }
    // 地狱火石 | The stone
    const r = this.rock; if (r.on) { r.t += dt; const k = cl(r.t / r.T), e = Math.pow(k, 1.55); r.p.lerpVectors(r.from, r.to, e); r.k = e; if (k > .3) { const n = dt * 260 * e; for (let i = 0; i < n; i++) s.add(r.p.x + rnd(-1, 1) * r.R, r.p.y + rnd(-1, 1) * r.R, r.p.z + rnd(-1, 1) * r.R, -r.dir.x * 14 + rnd(-6, 6), -r.dir.y * 14 + rnd(-6, 6), -r.dir.z * 14 + rnd(-6, 6), rnd(.8, 2.6), rnd(.02, .06), rnd(.8, 1.25), 1, .8, 1); } if (k >= 1) this.hitStone(); }
    // 炎剑 | The swords
    const w4 = this.swords; if (w4.on) { if (!this.sw && w4.t > 2.35) { this.sw = true; this.sound.fall(); this.events.fall?.(); if (this.state === 'idle') m.set('fall'); } w4.step(dt, t, (q) => this.hitSword(q)); for (const q of w4.list) if (q.st === 1) for (let i = 0; i < 3; i++) s.add(q.p.x + rnd(-.6, .6) - q.d.x * rnd(8), q.p.y + rnd(-.6, .6) - q.d.y * rnd(8), q.p.z + rnd(-.6, .6) - q.d.z * rnd(8), rnd(-2, 2) - q.d.x * 6, rnd(-2, 2) - q.d.y * 6, rnd(-2, 2) - q.d.z * 6, rnd(.4, 1.3), rnd(.01, .03), rnd(.8, 1.2), 1, 1, 1); }
    this.crowns = this.crowns.filter((q) => (q.t += dt) < 1.1);
    // 一圈圈向外推的火浪（1114、1168、1809 章）| Waves of fire rolling outward (ch. 1114, 1168, 1809)
    for (const w of this.waves) { w.t += dt; const R = w.R * (1 - Math.pow(1 - cl(w.t / 2.3), 2.1)); const n = 26; for (let i = 0; i < n; i++) { const a = rnd(6.283); this.field.ignite(w.x + Math.cos(a) * R * rnd(.8, 1), w.z + Math.sin(a) * R * rnd(.8, 1), 2, P.seaT * (.85 - .4 * R / w.R), 1.25); } this.field.quench(w.x, w.z, w.S * 18); } this.waves = this.waves.filter((w) => w.t < 2.6);

    // 火雨下落 | Falling rain
    const d = this.drops; for (let i = 0; i < this.nd; i++) { let q = i * F; if (d[q + 8] === 3) d[q + 4] -= 9.8 * dt; d[q] += d[q + 3] * dt; d[q + 1] += d[q + 4] * dt; d[q + 2] += d[q + 5] * dt; d[q + 9] += dt; if (d[q + 1] <= .1 && d[q + 4] < 0) { this.land(d[q], d[q + 2], d[q + 6], d[q + 8]); this.nd--; d.copyWithin(q, this.nd * F, this.nd * F + F); i--; } }
    for (let i = 0; i < this.nb; i++) { const q = i * 8, B = this.burst; B[q + 4] += dt; if (B[q + 4] >= B[q + 5]) { this.nb--; B.copyWithin(q, this.nb * 8, this.nb * 8 + 8); i--; } }
    for (let i = 0; i < this.ns; i++) { const q = i * 8, B = this.smoke; B[q + 4] += dt; B[q + 1] += B[q + 6] * dt; if (B[q + 4] >= B[q + 5]) { this.ns--; B.copyWithin(q, this.ns * 8, this.ns * 8 + 8); i--; } }

    // 火海：蔓延、冒烟、飞灰 | The sea of fire: spreading, smoke, drifting embers
    const f = this.field; f.step(dt, m.pos, SAFE, this.raining() || this.waves.length ? 1 : this.calm ? 0 : .35); const sea = cl(f.total / 900); this.sea = sea;
    if (sea > .01) { const nS = dt * 9 * Math.sqrt(sea); if (Math.random() < nS) { const a = rnd(6.283), q = Math.sqrt(Math.random()) * P.skyR * .9 + 14, x = m.pos.x + Math.cos(a) * q, z = m.pos.z + Math.sin(a) * q; if (f.heat[f.idx(x, z)] > .4) this.addSmoke(x, P.flameH * .7, z, rnd(16, 30), rnd(5, 8), rnd(2.5, 4.5)); }
      const nE = dt * 420 * sea; for (let i = 0; i < nE; i++) { const a = rnd(6.283), q = 7 + Math.pow(Math.random(), 1.5) * 60, x = m.pos.x + Math.cos(a) * q, z = m.pos.z + Math.sin(a) * q; if (f.heat[f.idx(x, z)] < .25) continue; s.add(x, rnd(.3, 4), z, rnd(-1, 1), rnd(2, 7), rnd(-1, 1), rnd(1.4, 4), rnd(.006, .017), rnd(.7, 1.05), 1, .5, -1.2); } }

    // 光：双手、火团、火云、陨石里挑最亮的；天地一起被映红（748 章）| Light: hands, rising fire, cloud, stone; sky and earth redden together (ch. 748)
    const fl = 1 + .10 * Math.sin(t * 19) + .07 * Math.sin(t * 31.3), hk = this.handK; this.light.intensity = 9 * hk * fl + (this.state === 'cast' ? 3.2 * cl(this.u) : 0); this.light.position.copy(m.palm).add(m.palmL).multiplyScalar(.5).add(V(Math.sin(m.yaw) * .35, .22, Math.cos(m.yaw) * .35));
    let sun = 0; const sp = this.sun.position; if (o.on) { sun = 160; sp.copy(o.p); } if (r.on) { sun = 40 + 1500 * Math.pow(r.k, 3); sp.copy(r.p); } if (this.waves.length) { sun = 2600 * Math.exp(-this.waves[0].t * 1.7); sp.set(this.waves[0].x, 14, this.waves[0].z); } if (b.on && !r.on) { sun = 420 * sm(0, 2, b.t) * (b.go ? cl(1 - b.ft / (P.rainT * .85)) : 1); sp.copy(b.c); } let wk4 = 0; if (this.swords.on && !o.on) { const T = this.swords.t; wk4 = sm(0, 1.6, T) * cl(2 - T / 4); sun = 520 * wk4; if (T < 3.4) sp.copy(this.swords.c); else sp.set(this.swAt.x, 10, this.swAt.z); } if (c.on && !o.on && !r.on && !this.waves.length) { sun = 900 * sm(0, 1.9, c.t) * cl(c.fade); sp.set(c.c.x + 12, c.c.y - 6, c.c.z + 14); } this.sun.intensity = sun;
    const ck = c.on ? sm(0, 1.9, c.t) * cl(c.fade * 1.3) : 0, bk = b.on ? sun / 420 : 0; this.cloudK = ck; const wk = this.waves.length ? 1.2 * Math.exp(-this.waves[0].t * 1.2) : 0; const near = cl(f.near / 55); const G = cl(ck * .50 + wk4 * .32 + bk * .5 + near * .55 + sea * .25 + wk + (r.on ? .35 * r.k * r.k : 0), 0, 1.35); this.glowK = lerp(this.glowK, G, 1 - Math.exp(-dt * 6)); this.world.setFire(this.glowK, this.fire.light);
    const sk = this.world.gu.uSky.value; sk.set(c.on ? c.c.x : b.c.x, c.on ? c.c.z : b.c.z, (c.on ? Math.max(20, c.R) : P.skyR * .8) * 1.15, (ck + bk) * 1.1); this.expo = lerp(this.expo, 1 - .42 * cl(sea * .75 + ck * .25 + wk * .5), 1 - Math.exp(-dt * 2.5));
    this.sound.lvl('rainG', .55 * cl((c.rate || 0) / 460) + (b.go && b.on ? .7 : 0)); this.sound.lvl('seaG', .62 * cl(f.near / 40)); this.sound.lvl('cloudG', .55 * (ck + bk));
    this.hazes = []; if (hk > .2) for (const p of [m.palm, m.palmL]) this.hazes.push(m.fp ? { p: V(p.x, p.y + .2, p.z), r: .16, k: .003 * hk } : { p: V(p.x, p.y + .3, p.z), r: .4, k: .005 * hk });
  }
  // 高空炸开 | It bursts high in the sky
  open(p) {
    const m = this.mage, d = p.distanceTo(this.camPos || m.pos); this.scatter(p, 700, 60, 0); this.boomT = 0; this.boomP = p.clone(); this.flash = Math.max(this.flash, .42 * P.flash); this.sound.skyBoom(d); this.events.burst?.(p); this.calm = false; this.seaK = 1;
    if (this.form === 'stone') { this.callStone(); return; }
    if (this.form === 'flower') { const b = this.bloom; b.on = true; b.go = false; b.t = 0; b.c.copy(p); b.gx = m.pos.x; b.gz = m.pos.z; const f = this.flower; f.fall.fill(999); f.aF.needsUpdate = true; f.mesh.position.copy(p); f.mesh.visible = true; this.sound.bloom(); return; }
    if (this.form === 'sword') { this.callSwords(p); return; }
    const c = this.cloud; Object.assign(c, { on: true, t: 0, R: 4, fade: 1, rain: 0, seed: rnd(20), pour: 0, feed: 0, left: 0, said: false, rt: 0, acc: 0, gx: m.pos.x, gz: m.pos.z, wx: .27 * Math.cos(m.yaw), wz: -.27 * Math.sin(m.yaw) }); c.c.copy(p);
  }

  // ---------- 画 | Drawing ----------
  draw(L, t, q) {
    const m = this.mage, u = this.cloudVol.material.uniforms, c = this.cloud, D = this.drops, gain = 1;
    // 双手托着的两团火（748、900、1006、1733 章）| Two masses of fire held up in both hands (ch. 748, 900, 1006, 1733)
    const hk = this.handK ?? 0; [m.palm, m.palmL].forEach((p, i) => { const g = this.handGlow[i]; g.visible = hk > .03; if (hk <= .03) return; const v = i ? m.palmLV : m.palmV, k = hk * (1 + .06 * Math.sin(t * 17 + i * 3)); const lx = cl(-v.x * .12, -.6, .6), lz = cl(-v.z * .12, -.6, .6); const y = p.y + .05; for (let j = 0; j < 3; j++) { const h = (.68 - j * .10) * k * (m.fp ? .52 : 1), w = h * [.62, .72, .80][j]; L.push(p.x + (j - 1) * .03, y - .06, p.z + (j - 1) * .02, w, h, j === 1 ? 0 : 2, t * (34 + j * 5) + i * 31 + j * 21, [1.15, 1, .9][j], .7, lx, 1, lz, j === 0 ? .12 : 0, (i + j) % 2 ? 1 : -1, 0); } g.position.set(p.x, y + .1, p.z); g.material.uniforms.uSize.value = (m.fp ? .62 : 1.1) * k; this.glowCol(g, .8 * k); });
    // 上升的火团 | The rising fire
    const o = this.orb; this.orbGlow.visible = o.on || this.rock.on; this.orbGlow.material.uniforms.uSoft.value = 1.5; this.orbGlow.material.uniforms.uRays.value = 0; if (o.on) { const g0 = o.fp ? .22 + .78 * cl(o.t * 2.2) : 1, l = cl(o.v * .24, 3, 17) * g0, w = (3.8 + 1.8 * cl(o.t)) * g0; for (let j = 0; j < 4; j++) L.push(o.p.x, o.p.y + .5, o.p.z, w * (1.25 - j * .2), l * (1 - j * .16), j % 2 ? 0 : 2, t * 40 + j * 17, 1.5, .8, rnd(-.03, .03), -1, 0, j ? 0 : 2, j % 2 ? -1 : 1, 0, .10); for (let j = 1; j < 13; j++) { const y = o.p.y - j * Math.min(2.3, o.t * 6) * g0; if (y < 2.2) break; L.push(o.p.x + Math.sin(j * 1.9 + t * 7) * .22 * j * .4, y, o.p.z, w * (1.15 - j * .05), w * 1.9, j % 2 ? 2 : 0, t * 44 + j * 23, 1.1, .5, 0, -1, 0, 0, j % 2 ? 1 : -1, j * .05, 0); } this.orbGlow.position.copy(o.p); this.orbGlow.material.uniforms.uSize.value = 9; this.glowCol(this.orbGlow, 1.7); }
    // 炸开的闪光 | The flash of the burst
    this.boomT = (this.boomT ?? 9) + q.dt; const bt = this.boomT; this.boomGlow.visible = bt < 1.6; if (bt < 1.6) { const g = this.boomGlow, k = Math.exp(-bt * 4.2); g.position.copy(this.boomP); g.material.uniforms.uSize.value = 60 * (1 + bt * 1.5); g.material.uniforms.uSoft.value = 30; g.material.uniforms.uRays.value = .22; this.glowCol(g, 15 * k); for (let j = 0; j < 9; j++) { const a = j * 2.4, r = 9 * Math.sqrt(bt); L.push(this.boomP.x + Math.cos(a) * r, this.boomP.y + Math.sin(a * 1.7) * 3, this.boomP.z + Math.sin(a) * r, 20, 20, 3, bt * 38 + j, 1.8, .7, 0, 1, 0, 0, j % 2 ? 1 : -1, 0, .5); } }
    // 火云 | The cloud
    this.cloudVol.visible = c.on; if (c.on) {
      const g = 1 - Math.pow(1 - cl(c.t / 2.4), 2.6); c.R = lerp(5, lerp(P.skyR * 1.16, 46, c.pour), g); const th = 9.5 * (.45 + .55 * g) * (1 + .25 * c.pour); this.cloudVol.position.copy(c.c); u.uR.value = c.R; u.uTh.value = th; u.uSeed.value = c.seed; u.uSpread.value = 1 / Math.max(.16, .25 + .75 * g); u.uTurn.value = c.t * .025; u.uBurst.value = Math.exp(-c.t * 1.1); const flick = 1 + .12 * Math.sin(t * 3.1) + .08 * Math.sin(t * 7.7);
      u.uHeat.value = (1.0 + 1.2 * Math.exp(-c.t * 1.2) + .35 * c.feed + .35 * c.pour) * flick * sm(-.1, .75, c.fade); u.uDen.value = Math.pow(cl(c.fade), 1.5); u.uPour.value.set(0, 0, c.pour); u.uHalf.value.set(c.R * 1.4, th * 2.1, c.R * 1.4); u.uCtr.value.set(0, -th * .15, 0);
      // 云底垂下来的火舌 | Tongues of fire hanging from the underside of the cloud
      const n = 60 * cl(c.fade) * q.lod; for (let i = 0; i < n; i++) { const a = i * 2.39996 + c.seed, r = Math.sqrt((i + .5) / 60) * c.R * .8, x = c.c.x + Math.cos(a) * r, z = c.c.z + Math.sin(a) * r, h = 7 + 6 * Math.abs(Math.sin(i * 7.7)); L.push(x, c.c.y - th * .25, z, h * 1.2, h * g, i % 2, t * 20 + i * 11, .38 * c.fade * u.uHeat.value, .25, Math.sin(i) * .3, -1, Math.cos(i * 1.3) * .3, 0, i % 3 ? 1 : -1, .1 + .5 * (1 - c.fade)); }
    }
    // 花 | The flower
    const b = this.bloom, f = this.flower; if (b.on) { f.u.uTime.value = t; f.u.uT.value = b.go ? b.ft : 0; f.u.uOpen.value = 1 - Math.pow(1 - cl(b.t / 2.9), 1.7); f.u.uS.value = P.skyR / 100 * 1.95; f.u.uGain.value = 1.1 + 1.1 * Math.exp(-b.t * 1.5);
      const S = f.u.uS.value * f.u.uOpen.value, p = V(), left = b.go ? 1 - f.ni / PETALS : 1; for (let i = 0; i < 130 * left; i++) { const j = (i * 7) % PETALS; f.tip(j, S, p); const q = p.clone().sub(b.c).normalize(), h = (5 + 6 * Math.abs(Math.sin(i * 5.1))) * S * .55; L.push(p.x, p.y, p.z, h * .8, h, i % 2 ? 2 : 0, t * 24 + i * 19, .75, .15, q.x * .6, q.y * .5 + .7, q.z * .6, 0, i % 3 ? 1 : -1, .15); } // 花瓣上窜出的火苗 | Flames licking off the petals
      const g = this.orbGlow; g.visible = true; g.position.copy(b.c); g.position.y += 5; g.material.uniforms.uSize.value = 46 * S; g.material.uniforms.uSoft.value = 20; g.material.uniforms.uRays.value = .1; this.glowCol(g, .9 * left); }
    // 陨石 | The stone
    const r = this.rock; this.stone.visible = r.on && r.k > .02; if (r.on) {
      const st = this.stone, R = r.R, dir = r.dir, dist = r.p.distanceTo(this.camPos || m.pos); st.position.copy(r.p); st.scale.setScalar(R); st.rotation.set(t * 1.7, t * 1.1, 0); st.material.uniforms.uDir.value.copy(dir); st.material.uniforms.uTime.value = t; st.material.uniforms.uHot.value = 1; const k = r.k;
      for (let j = 0; j < 16; j++) { const l = R * (8 + 19 * k) * (1 - j * .042), w = R * (3.5 - j * .13), a = j * 2.4; L.push(r.p.x + dir.x * R * .75 + Math.cos(a) * R * .35, r.p.y + dir.y * R * .75 + Math.sin(a) * R * .35, r.p.z + dir.z * R * .75, w, l, j % 3 === 0 ? 1 : j % 2 ? 0 : 2, t * 32 + j * 13, 1.25, .5, -dir.x + Math.cos(a) * .07, -dir.y, -dir.z + Math.sin(a) * .07, 0, j % 2 ? 1 : -1, .02); }
      const g = this.orbGlow; g.position.copy(r.p); g.material.uniforms.uSize.value = R * 9 + dist * .10 * (1 - k); g.material.uniforms.uSoft.value = R * 3; g.material.uniforms.uRays.value = .12; this.glowCol(g, 1.3 + 5 * Math.pow(1 - k, 2)); }
    // 炎剑：剑身缠火，坠落时拖出长长的火影（1412 章）| The swords: wreathed in flame, trailing long streaks of fire as they fall (ch. 1412)
    const w4 = this.swords; if (w4.on) for (let i = 0; i < w4.list.length; i++) { const q = w4.list[i], l = w4.len; if (q.st > 2 || q.k < .05) continue; const fall = q.st === 1, a = q.st === 2 ? Math.exp(-q.t * .5) : 1, x = q.p.x - q.d.x * l * .1, y = q.p.y - q.d.y * l * .1, z = q.p.z - q.d.z * l * .1; if (fall) for (let j = 0; j < 3; j++) { const o = l * .55; L.push(x - q.d.x * o, y - q.d.y * o, z - q.d.z * o, l * (.50 - j * .07), l * (3.0 - j * .7), j % 2 ? 0 : 2, t * 52 + i * 13 + j * 21, 1.05, .35, -q.d.x + (j - 1) * .02, -q.d.y, -q.d.z, 0, j % 2 ? 1 : -1, 0); } else if (q.st === 0) L.push(x, y, z, l * .34, l * .95 * q.k, 2, t * 34 + i * 13, .55, .12, -q.d.x, -q.d.y, -q.d.z, 0, i % 2 ? 1 : -1, .12); else for (let j = 0; j < 2; j++) L.push(q.to.x + (j - .5) * .8, -.2, q.to.z, l * .32, l * (.52 - j * .12), j ? 0 : 2, t * 34 + i * 17 + j * 9, .95 * a, .5, 0, 1, 0, 0, j ? 1 : -1, (1 - a) * .7); }
    // 剑冕：入地后荡开的一圈火（1412 章）| Sword-crown: the ring of fire flung outward on impact (ch. 1412)
    for (const w of this.crowns) { const k = w.t / 1.1, R = P.swordC * (1 - Math.pow(1 - k, 2.4)) + .6, n = 16, h = 5.2 * Math.sin(Math.min(1, k * 4) * 1.57) * (1 - k * .8); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + w.s, x = Math.cos(a), z = Math.sin(a); L.push(w.x + x * R, -.1, w.z + z * R, Math.max(h * 1.1, R * 6.283 / n * 1.8), h * (.8 + .4 * Math.abs(Math.sin(i * 3.1 + w.s))), 1, t * 38 + i * 13, 1.3 * (1 - k * .5), .7, x * .7, 1, z * .7, 0, i % 2 ? 1 : -1, k * k * .7); } }
    // 火雨 | The rain
    for (let i = 0; i < this.nd; i++) { const p = i * F, sp = Math.hypot(D[p + 3], D[p + 4], D[p + 5]) || 1, s = D[p + 6], k = D[p + 8], age = cl(D[p + 9] * 5), big = k === 2 || k === 1; const l = (s * 13 + 2.2) * age * (big ? 1.25 : 1), w = l * TORCH * (big ? .58 : .52); L.push(D[p], D[p + 1], D[p + 2], w, l, k === 2 && D[p + 7] > .4 ? 0 : 2, t * 38 + D[p + 7] * 64, big ? 1.1 : 1.2, .5, -D[p + 3] / sp, -D[p + 4] / sp, -D[p + 5] / sp, k === 2 ? .55 : big ? 1.6 : 2.2, D[p + 7] < .5 ? 1 : -1, 0, .15); }
    // 溅开 | Splashes
    for (let i = 0; i < this.nb; i++) { const p = i * 8, B = this.burst, k = B[p + 4] / B[p + 5], w = B[p + 3] * (.55 + .6 * Math.sqrt(k)); L.push(B[p], B[p + 1], B[p + 2], w, w, 3, 4 + k * 24, .95 * B[p + 7], .75 * (1 - k * k), 0, 1, 0, 0, B[p + 6] < .5 ? 1 : -1, k * k * .35, .22); }
    // 烟、尘 | Smoke and dust
    for (let i = 0; i < this.ns; i++) { const p = i * 8, B = this.smoke, k = B[p + 4] / B[p + 5], w = B[p + 3] * (.8 + .9 * k); L.push(B[p], B[p + 1], B[p + 2], w, w * .85, 3, 30 + k * 30, 0, .42 * Math.sin(Math.min(1, k * 3) * 1.57) * (1 - k), 0, 1, 0, 0, i % 2 ? 1 : -1, 0, .4, B[p + 7]); }
    // 外推的火浪 | The outward waves
    for (const w of this.waves) for (let j = 0; j < 3; j++) { const T = w.t - j * .22; if (T <= 0 || T > 2.1) continue; const k = T / 2.1, R = w.R * (1 - .08 * j) * (1 - Math.pow(1 - k, 2.2)), n = 44, h = (15 - 3 * j) * w.S * Math.sin(Math.min(1, k * 4) * 1.57) * (1 - k * .85); for (let i = 0; i < n; i++) { const a = (i + j * .5 + .4 * Math.sin(i * 7.1)) / n * 6.283, x = w.x + Math.cos(a) * R, z = w.z + Math.sin(a) * R; L.push(x, -.3, z, Math.max(h * 1.3, R * 6.283 / n * 1.7), h * (.75 + .4 * Math.abs(Math.sin(i * 3.3 + j))), 1, t * 30 + i * 17, 1.4 * (1 - k * .5), .85, Math.cos(a) * .55, 1, Math.sin(a) * .55, 0, i % 2 ? 1 : -1, k * k * .5); } }
    this.seaH = lerp(this.seaH ?? 1, this.seaK ?? 1, .05); this.field.draw(L, t, m.pos, P.flameH * this.seaH, gain, 1 - q.lod);
  }
  clear() { this.cancel(); this.swords.stop(); this.crowns = []; this.world.clearScorch(); this.cloud.on = this.orb.on = this.rock.on = this.bloom.on = false; this.pouring = false; this.sent = false; this.nd = this.nb = this.ns = 0; this.waves = []; this.shock = []; this.field.clear(); this.stars.hide(); this.cloudVol.visible = this.flower.mesh.visible = this.stone.visible = this.orbGlow.visible = this.boomGlow.visible = false; this.boomT = 9; this.handK = 0; this.glowK = 0; this.expo = 1; this.flash = 0; this.light.intensity = this.sun.intensity = 0; this.world.setFire(0, this.fire.light); this.world.gu.uSky.value.w = 0; for (const n of ['rainG', 'seaG', 'cloudG', 'starG', 'fireG', 'flyG']) this.sound.lvl(n, 0); }
}
