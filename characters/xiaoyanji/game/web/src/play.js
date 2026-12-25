// 操控：走、跑、跳、浮空、小动作、镜头 | Controls: walk, run, jump, float, emotes and camera.
import * as THREE from 'three';

export const WALK = 1.05, RUN = 2.9, FLY = 2.4;
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const near = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
const wrap = (a) => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };

// 小动作。ch 原著章号；look 看镜头的程度；face 表情时间表；yaw 整个人转多少 | Emotes. ch: novel chapter; look: how much she watches the camera; face: expression track; yaw: whole-body turn
export const EMOTES = [
  { id: 'wave', zh: '挥手', en: 'Wave', look: 1, face: [[0, 'joy'], [1.7, 'smile']] },
  { id: 'hug', zh: '要抱抱', en: 'Hug me', ch: 2155, look: .6, face: [[0, 'smile'], [.35, 'joy'], [1.2, 'happy'], [2.2, 'joy']] },
  { id: 'pat', zh: '拍胸脯', en: 'Leave it to me', ch: 749, look: .7, face: [[0, 'smile'], [.35, 'joy'], [1.4, 'happy'], [2.2, 'smile']] },
  { id: 'breath', zh: '鼓腮吐火', en: 'Fire breath', ch: 590, look: 0, side: .75, face: [[0, 'surprise'], [.22, 'puff'], [1.0, 'blow'], [2.5, 'smile']] },
  { id: 'spin', zh: '转圈圈', en: 'Twirl', ch: 2447, look: 0, face: [[0, 'joy'], [.4, 'happy'], [2.0, 'joy']], yaw: (t) => Math.PI * 4 * ease(.30, 1.85, t) },
  { id: 'sulk', zh: '赌气背影', en: 'Sulk', ch: 1436, look: 0, face: [[0, 'angry'], [3.5, 'smile']], yaw: (t) => 2.75 * (ease(.15, .85, t) - ease(3.45, 4.0, t)) },
  { id: 'dance', zh: '跳舞', en: 'Dance', look: .35, loops: 2, face: [[0, 'joy'], [1.84, 'happy'], [3.68, 'joy'], [5.52, 'happy']] },
];

export class Play {
  constructor(chr, cam, fire, el) {
    Object.assign(this, { chr, cam, fire, el }); this.pos = chr.root.position; this.vel = new THREE.Vector3(); this.head = 0; this.phase = 0; this.t = 0; this.air = null; this.vy = 0; this.floating = false; this.alt = .34; this.emote = null; this.keys = new Set(); this.stick = null; this.mood = null; this.demo = null; this.jets = []; this.emit = 0; this.lean = 0;
    this.yaw = this.ty = .22; this.pitch = this.tp = .04; this.dist = this.td = 3.7; this.lightYaw = this.yaw; this.tgt = new THREE.Vector3(0, .70, 0); this.fr = this.eye = 0; this.want = new THREE.Vector3(); this.camP = new THREE.Vector3(0, 1.1, 4); this.listen();
    // 空中飘着的几团小火，和设计图里一样 | small flames drifting in the air, as in the design picture
    this.wisps = [[-1.15, .95, -.9, .30], [1.25, .62, -.7, .34], [1.5, 1.35, -1.6, .24], [-1.7, 1.55, -1.9, .24], [-2.4, .55, .6, .32], [2.6, .9, 1.0, .30], [.6, 1.7, -2.8, .30], [-.9, .7, 2.9, .30], [3.6, 1.2, -2.4, .36], [-3.8, .9, -1.6, .36]].map((a, i) => ({ p: new THREE.Vector3(a[0], a[1], a[2]), h: a[3], f: i * 11 }));
  }
  listen() {
    const d = this.el, P = new Map(); let pinch = 0; addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.code === 'Space') e.preventDefault(); if (!e.repeat) this.press(e.code); this.keys.add(e.code); }); addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    d.addEventListener('pointerdown', (e) => { P.set(e.pointerId, [e.clientX, e.clientY]); d.setPointerCapture(e.pointerId); pinch = 0; }); const up = (e) => { P.delete(e.pointerId); pinch = 0; }; d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up);
    d.addEventListener('pointermove', (e) => { const a = P.get(e.pointerId); if (!a) return; const dx = e.clientX - a[0], dy = e.clientY - a[1]; P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) { this.ty -= dx * .0062; this.tp += dy * .0045; } else if (P.size === 2) { const [p, q] = [...P.values()], l = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch) this.zoom(pinch / l); pinch = l; } });
    d.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0022)); }, { passive: false });
  }
  zoom(k) { this.td = Math.min(8, Math.max(.95, this.td * k)); }
  press(c) { if (c === 'Space') this.jump(); else if (c === 'KeyF') this.toggleFloat(); else if (c === 'KeyC') this.toggleDemo(); else if (/^Digit[1-9]$/.test(c) && EMOTES[c[5] - 1]) this.do(EMOTES[c[5] - 1].id); if (/^(Key[WASD]|Arrow)/.test(c) && this.demo) this.toggleDemo(); this.changed?.(); }
  jump() { if (this.floating || this.air) return; this.emote = null; this.air = { k: 'pre', t: 0 }; }
  toggleFloat(on = !this.floating) { if (this.air) return; this.floating = on; this.alt = .34; this.emote = null; this.changed?.(); }
  toggleDemo() { this.demo = this.demo ? null : { i: -1, t: 0, d: 0 }; this.auto = null; if (!this.demo) { this.td = 3.7; } this.changed?.(); }
  do(id) { if (this.air) return; const e = EMOTES.find((x) => x.id === id); if (this.floating) this.toggleFloat(false); const s = this.chr.act[id]; this.emote = { ...e, t: 0, d: s.d * (e.loops || 1), y0: this.head, y1: this.yaw + (e.side || 0) }; s.t = 0; this.changed?.(); }
  // 自动演示：依次走一遍所有动作 | auto show: runs through every action
  show(dt) {
    const S = [['idle', 2.6], ['walk', 3.4], ['run', 3.6], ['jump', 1.6], ['wave'], ['hug'], ['pat'], ['breath'], ['spin'], ['sulk'], ['dance'], ['float', 3.4], ['fly', 4.0], ['land', 1.2]]; const m = this.demo; m.t += dt;
    if (m.t >= m.d) { m.i = (m.i + 1) % S.length; const [n, d] = S[m.i]; m.t = 0; m.n = n; m.d = d || this.chr.act[n].d * (n === 'dance' ? 2 : 1) + .5; if (EMOTES.some((e) => e.id === n)) this.do(n); if (n === 'jump') this.jump(); if (n === 'float') this.toggleFloat(true); if (n === 'land') this.toggleFloat(false); this.changed?.(); }
    this.auto = m.n === 'walk' || m.n === 'run' || m.n === 'fly' ? { a: this.head + (m.n === 'fly' ? .55 : .42) * dt * 1.0, run: m.n !== 'walk' } : null; if (m.t < .02 && this.auto) this.head = wrap(this.head); 
    // 镜头跟着她的朝向慢慢转，动作都从好看的角度拍 | the camera eases around her heading so every action is seen from a good side
    const off = { idle: .25, walk: .62, run: .95, jump: .45, float: .30, fly: .80, land: .35 }[m.n]; if (off !== undefined) { const g = wrap(this.head + off - this.ty); this.ty += Math.sign(g) * Math.min(Math.abs(g) * 1.6, 1.3) * dt; } else this.ty += dt * (m.n === 'dance' ? .30 * Math.cos(m.t * .8) : .06);
    this.tp = near(this.tp, .07, 1, dt); this.td = near(this.td, { wave: 3.0, hug: 3.0, pat: 2.8, breath: 3.5, sulk: 3.2, run: 3.9, fly: 4.0 }[m.n] || 3.5, 1.4, dt);
  }
  update(dt) {
    this.t += dt; const { chr: c, keys: K, pos } = this; if (this.demo) this.show(dt);
    // 输入 -> 想去的方向 | input to a wanted direction
    let x = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0), z = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0), run = K.has('ShiftLeft') || K.has('ShiftRight'); if (this.stick) { x = this.stick.x; z = this.stick.y; run = Math.hypot(x, z) > .8; }
    const w = this.want.set(0, 0, 0); if (this.auto) w.set(Math.sin(this.auto.a), 0, Math.cos(this.auto.a)); else if (x || z) { const l = Math.max(1, Math.hypot(x, z)); w.set((x * Math.cos(this.yaw) - z * Math.sin(this.yaw)) / l, 0, (-x * Math.sin(this.yaw) - z * Math.cos(this.yaw)) / l); }
    const go = w.lengthSq() > .01; if (go && this.emote) this.emote = null; const top = this.floating ? FLY : (this.auto ? this.auto.run : run) ? RUN : WALK; const pre = this.air?.k === 'pre', land = this.air?.k === 'land'; if (!go || land) w.multiplyScalar(land ? .35 : 0); w.multiplyScalar(top);
    const dv = w.sub(this.vel), acc = (this.air?.k === 'fly' ? 2.5 : go ? 5.5 : 7.5) * dt; if (dv.length() > acc) dv.setLength(acc); this.vel.add(dv); const sp = this.vel.length(); if (sp < .01) this.vel.set(0, 0, 0); pos.addScaledVector(this.vel, dt);
    // 朝向 | heading
    let turn = 0; if (go && sp > .05) { const a = Math.atan2(this.vel.x, this.vel.z); turn = wrap(a - this.head); this.head = wrap(this.head + turn * (1 - Math.exp(-9 * dt))); }
    const e = this.emote; let yawAdd = 0; if (e) { e.t += dt; if (e.t < .6) { this.head = e.y0 + wrap(e.y1 - e.y0) * ease(0, .45, e.t); } if (e.yaw) yawAdd = e.yaw(e.t); if (e.t >= e.d) { this.head = wrap(this.head + yawAdd); yawAdd = 0; this.emote = null; this.changed?.(); } }
    this.lean = near(this.lean, this.air ? 0 : Math.max(-.16, Math.min(.16, -turn * sp * .10)), 7, dt); c.root.rotation.set(0, this.head + yawAdd, this.lean, 'YXZ');
    // 高度 | height
    if (this.air) this.jumpStep(dt); else if (this.floating) { if (K.has('Space')) this.alt = Math.min(2.4, this.alt + dt * 1.1); if (K.has('KeyX')) this.alt = Math.max(.22, this.alt - dt * 1.1); pos.y = near(pos.y, this.alt, 3.2, dt); } else pos.y = pos.y > .002 ? Math.max(0, pos.y - dt * (.35 + pos.y * 3.2)) : 0;
    this.pose(dt, sp); c.root.updateMatrixWorld(true);
    const k = this.air ? .3 : e ? e.look : this.floating ? .8 - .5 * Math.min(1, sp / FLY) : 1 - .75 * Math.min(1, sp / RUN); this.eye = near(this.eye, k, 5, dt); c.lookAt(this.cam.position, this.eye, dt); c.root.updateMatrixWorld(true); c.springs.update(dt); c.face(dt, this.expression(sp), e?.id === 'breath' ? 16 : 11); this.flames(dt, sp); this.camera(dt);
  }
  jumpStep(dt) {
    const a = this.air; a.t += dt; if (a.k === 'pre' && a.t > .13) { a.k = 'fly'; this.vy = 2.65; } if (a.k === 'fly') { this.vy -= 7.4 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= 0 && this.vy < 0) { this.pos.y = 0; a.k = 'land'; a.t = 0; } } if (a.k === 'land' && a.t > .30) { this.air = null; return; }
    a.c = a.k === 'pre' ? a.t / .13 * .2 : a.k === 'land' ? .78 + a.t / .30 * .22 : this.vy > 0 ? .2 + .3 * (1 - this.vy / 2.65) : .5 + .28 * Math.min(1, -this.vy / 2.65);
  }
  pose(dt, sp) {
    const c = this.chr, A = c.act, w = {}, t = {}; const u = Math.min(1, sp / WALK), v = Math.min(1, Math.max(0, (sp - WALK) / (RUN - WALK))); this.phase = (this.phase + dt * sp / (.798 + (1.45 - .798) * v)) % 1; t.walk = this.phase * A.walk.d; t.run = this.phase * A.run.d;
    for (const k of ['idle', 'float', 'fly']) t[k] = (A[k].t + dt) % A[k].d; let fade = 9;
    if (this.air) { w.jump = 1; t.jump = this.air.c || 0; fade = { jump: 26 }; if (this.air.k === 'land' && sp > .5) { w.jump = 1 - this.air.t / .3; w.walk = (1 - v) * (1 - w.jump); w.run = v * (1 - w.jump); } }
    else if (this.emote) { const e = this.emote; w[e.id] = 1; t[e.id] = e.t % A[e.id].d; fade = 11; }
    else if (this.floating) { const f = Math.min(1, sp / FLY); w.float = 1 - f; w.fly = f; fade = 5; }
    else { w.idle = 1 - u; w.walk = u * (1 - v); w.run = v; fade = 14; }
    c.animate(dt, w, t, fade);
  }
  expression(sp) { const e = this.emote; if (e) { let f = 'smile'; for (const [t, n] of e.face) if (e.t >= t) f = n; return f; } if (this.mood) return this.mood; if (this.air) return this.air.k === 'fly' ? 'joy' : 'smile'; return sp > 1.8 ? 'joy' : 'smile'; }
  flames(dt, sp) {
    const F = this.fire, c = this.chr, up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), d = new THREE.Vector3(); F.begin();
    for (const w of this.wisps) { p.copy(w.p); p.y += Math.sin(this.t * .9 + w.f) * .06; p.x += Math.sin(this.t * .5 + w.f * 2) * .05; F.push(p, w.h * .62, w.h, up, this.t * 26 + w.f, 1, .02, w.f % 2 ? 1 : -1); }
    // 浮空时脚下有两团小火托着 | two small flames carry her while floating
    this.fr = near(this.fr, this.floating && this.pos.y > .1 ? 1 : 0, 5, dt); if (this.fr > .03) for (const [n, s] of [['toe_L', 1], ['toe_R', -1]]) { p.setFromMatrixPosition(c.by[n].matrixWorld); d.set(-this.vel.x * .30, -1, -this.vel.z * .30).normalize(); p.addScaledVector(d, .012); F.push(p, .085 * this.fr, .21 * this.fr, d, this.t * 34 + s * 9, this.fr, .02, s); }
    // 吐火 | fire breath
    const e = this.emote, on = e?.id === 'breath' && e.t > 1.0 && e.t < 2.45; let glow = 0;
    if (on) { c.mouth(p, d); d.y = Math.max(d.y, -.16); d.normalize(); this.emit += dt * 46; while (this.emit > 1) { this.emit--; const r = () => (Math.random() - .5) * .16; this.jets.push({ p: p.clone(), v: d.clone().add(new THREE.Vector3(r(), r(), r())).multiplyScalar(2.3 + Math.random() * .7), a: 0, l: .44 + Math.random() * .18, f: Math.random() * 64, s: Math.random() > .5 ? 1 : -1 }); } }
    for (const j of this.jets) { j.a += on ? dt : dt * 1.7; j.v.multiplyScalar(Math.exp(-1.5 * dt)); j.v.y += dt * .9; j.p.addScaledVector(j.v, dt); const k = j.a / j.l; if (k < 1) { d.copy(j.v).normalize(); const s = .055 + .36 * Math.pow(k, .8); F.push(j.p.clone().addScaledVector(d, -s * .8), s * .95, s * 2.0, d, j.f + j.a * 40, 1, .42 * Math.pow(k, 1.5), j.s); glow += .02; } } this.jets = this.jets.filter((j) => j.a < j.l);
    const g = c.u.uGlow; g.value = near(g.value, Math.min(1, glow) + this.fr * .12, 10, dt); F.wisps = this.wisps;
  }
  camera(dt) {
    const { cam, tgt } = this; this.tp = Math.min(1.25, Math.max(-.10, this.tp)); this.yaw = near(this.yaw, this.ty, 16, dt); this.pitch = near(this.pitch, this.tp, 16, dt); this.dist = near(this.dist, this.td, 10, dt); this.lightYaw = near(this.lightYaw, this.yaw, 3, dt);
    const y = 1.06 - .36 * ease(1.1, 3.0, this.dist); this.want.set(this.pos.x, this.pos.y * .85 + y, this.pos.z); const k = 1 - Math.exp(-9 * dt); tgt.x += (this.want.x - tgt.x) * k; tgt.z += (this.want.z - tgt.z) * k; tgt.y += (this.want.y - tgt.y) * k; const cp = Math.cos(this.pitch); cam.position.set(tgt.x + Math.sin(this.yaw) * cp * this.dist, Math.max(.16, tgt.y + Math.sin(this.pitch) * this.dist), tgt.z + Math.cos(this.yaw) * cp * this.dist); cam.lookAt(tgt); cam.updateMatrixWorld(true);
  }
}
