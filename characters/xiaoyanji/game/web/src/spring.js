// 弹簧骨：头发、裙子、领结不做死动画，每一帧按惯性、重力和碰撞实时算。
// Spring bones: hair, skirt and bow are not keyframed; inertia, gravity and collisions are solved every frame.
import * as THREE from 'three';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const t0 = V(), t1 = V(), t2 = V(), t3 = V(), td = V(), t3b = V(), q0 = Q(), q1 = Q(), q2 = Q();

// w 弹性（越大越硬）, rel 跟着身体时的阻尼, air 空气阻力, up 多大程度上顺着重力垂下而不是跟着父骨头转, lim 最大摆角的余弦 | w stiffness, rel damping relative to the body, air air resistance, up how much it hangs with gravity instead of turning with its parent, lim cosine of the largest swing
// vy 跟着身体一起升降的比例，跳跃时不至于翻起来 | vy share of the body's rise and fall carried along, so nothing flips up in a jump
// bend 相邻两节最多折多少，头发才是弧线而不是折线 | bend cosine of the largest fold between neighbours, so hair curves instead of kinking
const KIND = [
  [/^hair_ahoge/, { w: [26, 20], rel: 7, air: 1, up: 0, r: 0, lim: .5 }],
  [/^hair_fringe/, { w: [24, 24], rel: 10, air: .5, up: .15, r: 0, lim: .8 }],
  [/^hair_side/, { w: [13, 9], rel: 12, air: 1.6, up: .74, r: .014, hair: 1, lim: .80, bend: .86, vy: .74 }],
  [/^hair_back/, { w: [12, 8], rel: 11, air: 1.6, up: .76, r: .016, hair: 1, lim: .68, bend: .88, vy: .70 }],
  [/^skirt/, { w: [24, 18], rel: 22, air: 2.2, up: .30, r: .010, skirt: 1, lim: .84, vy: .80 }],
  [/^bow/, { w: [16, 14], rel: 9, air: 1.2, up: .5, r: .006, lim: .4 }],
];

export class Springs {
  constructor(bones, root) {
    this.root = root; this.chains = []; this.wind = V(); this.time = 0; this.first = true; this.f = V(); this.hy = Q(); this.w0 = V(); this.pd = V(); const by = Object.fromEntries(bones.map((b) => [b.name, b])); this.by = by;
    for (const b of bones) {
      const k = KIND.find(([re]) => re.test(b.name)); if (!k || !/_0$/.test(b.name) ) continue; const js = []; let n = b;
      while (n) { const c = n.children.find((x) => x.isBone); const tip = c ? c.position.clone() : V().fromArray(n.userData.tip); js.push({ bone: n, len: tip.length(), ax: tip.normalize(), p: V(), o: V(), v: V(), h: V(), dev: V(), was: V(), tg: V() }); n = c; }
      js.forEach((j, i) => { j.w = k[1].w[0] + (k[1].w[1] - k[1].w[0]) * (js.length > 1 ? i / (js.length - 1) : 0); });
      const m = b.name.match(/_(\d+)_0$/), ch = { name: b.name, k: k[1], js, par: b.parent, off: b.position.clone(), pm: [V(), Q(), V(), Q()], q: Q() }; if (m) ch.i = +m[1];
      this.chains.push(ch);
    }
    this.skirt = this.chains.filter((c) => c.k.skirt).sort((a, b) => a.i - b.i); this.caps = [];
    // 朝外的方向（人物坐标）：裙子和后发只会被往外推，不会被挤到身体里 | outward direction in character space; skirt and back hair are only ever pushed outwards
    this.skirt.forEach((c) => { const a = c.i * Math.PI / 6; c.out = V().set(Math.sin(a), 0, Math.cos(a)); c.wo = V(); });
    this.chains.filter((c) => /^hair_back/.test(c.name)).forEach((c) => { const a = (98 + c.i * 20.5) * Math.PI / 180; c.out = V().set(Math.sin(a), 0, Math.cos(a)); c.wo = V(); });
    this.chains.filter((c) => /^hair_side/.test(c.name)).forEach((c) => { const s = /_L_/.test(c.name) ? 1 : -1, y = { a: .85, b: .55, d: .15 }[c.name[10]]; c.out = V().set(s, 0, y).normalize(); c.wo = V(); c.side = 1; c.ax = V().set(s, 0, 0); c.min = { a: .062, b: .085, d: .10 }[c.name[10]]; }); this.yq = Q(); this.hp = V(); this.hq = Q(); this.fp = V(); this.fq = Q();
    const cap = (a, la, b, lb, r0, r1, on) => this.caps.push({ a: by[a], la: V().fromArray(la), b: by[b], lb: V().fromArray(lb), r0, r1, on, p: V(), q: V(), pp: V(), qq: V() });
    for (const s of ['L', 'R']) {
      cap(`thigh_${s}`, [0, 0, 0], `shin_${s}`, [0, 0, 0], .060, .043, 'skirt'); cap(`shin_${s}`, [0, 0, 0], `foot_${s}`, [0, 0, 0], .043, .034, 'skirt');
      cap(`upperarm_${s}`, [0, 0, 0], `forearm_${s}`, [0, 0, 0], .046, .026, 'arm'); cap(`forearm_${s}`, [0, 0, 0], `hand_${s}`, [0, 0, 0], .026, .022, 'arm');
    }
    cap('head', [0, .04, .02], 'head', [0, .19, .01], .098, .112, 'body'); cap('chest', [0, .075, 0], 'spine', [0, 0, 0], .082, .074, 'body'); cap('neck', [0, 0, 0], 'head', [0, .02, 0], .034, .030, 'body');
  }
  reset() { this.first = true; }
  // 求解一帧：骨骼的动画姿势必须已经更新 | solve one frame after the animated pose has been applied
  update(dt) {
    this.root.updateMatrixWorld(true); this.root.getWorldQuaternion(q0); const yaw = this.yq.copy(q0); const n = this.first ? 60 : Math.max(1, Math.min(6, Math.ceil(dt / (1 / 100)))), h = this.first ? 1 / 60 : Math.min(dt, .06) / n; this.time += dt; const y0 = this.first ? this.root.position.y : this.y0, dy = (this.root.position.y - y0) / n; this.y0 = this.root.position.y;
    const hb = this.by.head; hb.getWorldQuaternion(this.hy); this.hy.x = this.hy.z = 0; this.hy.normalize(); // 头发跟着头转，不跟着身体转 | hair turns with the head, not the body
    for (const c of this.chains) {
      const m = c.par.matrixWorld; m.decompose(t0, q1, t1); t0.copy(c.off).applyMatrix4(m);
      if (this.first) { c.pm[0].copy(t0); c.pm[1].copy(q1); } else { c.pm[0].copy(c.pm[2]); c.pm[1].copy(c.pm[3]); } c.pm[2].copy(t0); c.pm[3].copy(q1); if (c.out) c.wo.copy(c.out).applyQuaternion(yaw);
      if (this.first) { let p = t0.clone(); for (const j of c.js) { j.p.copy(j.ax).multiplyScalar(j.len).applyQuaternion(yaw).add(p); j.v.set(0, 0, 0); j.tg.copy(j.p); p = j.p.clone(); } }
    }
    for (const c of this.caps) { if (!this.first) { c.pp.copy(c.p2 || t0); c.qq.copy(c.q2 || t0); } c.p2 = (c.p2 || V()).copy(c.la).applyMatrix4(c.a.matrixWorld); c.q2 = (c.q2 || V()).copy(c.lb).applyMatrix4(c.b.matrixWorld); if (this.first) { c.pp.copy(c.p2); c.qq.copy(c.q2); } }
    for (let s = 1; s <= n; s++) { for (const c of this.chains) if (c.k.vy) for (const j of c.js) { j.p.y += dy * c.k.vy; j.tg.y += dy * c.k.vy; } this.step(h, this.first ? 1 : s / n, yaw); }
    // 写回骨骼 | write the result back to the bones
    for (const c of this.chains) { q1.copy(c.pm[3]); for (const j of c.js) { t0.copy(j.ax).applyQuaternion(q1); t1.copy(j.p).sub(j.h).normalize(); q2.setFromUnitVectors(t0, t1).multiply(q1); j.bone.quaternion.copy(q1).invert().multiply(q2); q1.copy(q2); } }
    this.first = false; this.root.updateMatrixWorld(true);
  }
  step(h, k, yaw) {
    for (const c of this.caps) { c.p.lerpVectors(c.pp, c.p2, k); c.q.lerpVectors(c.qq, c.q2, k); }
    const sk = this.skirt[0]; this.hp.lerpVectors(sk.pm[0], sk.pm[2], k); this.hq.copy(sk.pm[1]).slerp(sk.pm[3], k).invert(); this.hp.sub(t0.copy(sk.off).applyQuaternion(q2.copy(this.hq).invert())); const hb = this.by.head; hb.getWorldPosition(this.fp); hb.getWorldQuaternion(this.fq).invert();
    const gust = this.time; for (const c of this.skirt) for (const j of c.js) j.was.copy(j.dev);
    for (const c of this.chains) {
      const head = t3.lerpVectors(c.pm[0], c.pm[2], k); q1.copy(c.pm[1]).slerp(c.pm[3], k); const K = c.k;
      for (let i = 0; i < c.js.length; i++) {
        const j = c.js[i]; j.h.copy(head); t0.copy(j.ax).applyQuaternion(q1); t1.copy(j.ax).applyQuaternion(K.hair ? this.hy : yaw); const d = td.copy(t0).lerp(t1, K.up).normalize(); // 静止时想去的方向 | rest direction
        t2.copy(head).addScaledVector(d, j.len); j.o.copy(j.p);
        const a = t1.copy(t2).sub(j.p).multiplyScalar(j.w * j.w); if (K.hair || K.skirt) { const f = (K.hair ? 1 : .35) * j.len / .12, ph = gust * 1.7 + (c.i || 0) * .5 + i * .6; a.x += (this.wind.x + Math.sin(ph) * .28) * f; a.z += (this.wind.z + Math.cos(ph * .8) * .22) * f; a.y += this.wind.y * f; }
        if (K.skirt) { const L = this.skirt[(c.i + 11) % 12].js[i].was, R = this.skirt[(c.i + 1) % 12].js[i].was; a.addScaledVector(L, 260).addScaledVector(R, 260).addScaledVector(j.was, -520); } // 左右相邻的布料互相牵着 | neighbouring cloth pulls along
        const vt = t0.copy(t2).sub(j.tg).divideScalar(h); if (vt.lengthSq() > 64) vt.set(0, 0, 0); j.tg.copy(t2); j.v.addScaledVector(a, h).sub(vt).multiplyScalar(Math.exp(-K.rel * h)).add(vt).multiplyScalar(Math.exp(-K.air * h)); j.p.addScaledVector(j.v, h);
        
        // 离目标方向太远就拉回来，任何急动作都不会翻过去 | limit the swing so nothing ever flips over
        if (K.hair) d.lerp(t3b.copy(j.ax).applyQuaternion(this.hy), .7).normalize(); t1.copy(j.p).sub(head).normalize(); const cs = t1.dot(d), lim = K.lim; if (cs < lim) { t2.copy(t1).addScaledVector(d, -cs).normalize(); t1.copy(d).multiplyScalar(lim).addScaledVector(t2, Math.sqrt(1 - lim * lim)); } j.p.copy(head).addScaledVector(t1, j.len);
        if (K.bend && i) { t1.copy(j.p).sub(head).normalize(); const pd = this.pd, b = K.bend, cb = t1.dot(pd); if (cb < b) { t2.copy(t1).addScaledVector(pd, -cb).normalize(); t1.copy(pd).multiplyScalar(b).addScaledVector(t2, Math.sqrt(1 - b * b)); j.p.copy(head).addScaledVector(t1, j.len); } }
        j.v.copy(j.p).sub(j.o).divideScalar(h); const sp = j.v.length(); if (sp > 6) j.v.multiplyScalar(6 / sp);
        // 碰撞只挪位置，不给速度，否则会越弹越高 | collisions move the point but add no speed, otherwise it would bounce ever higher
        this.f.copy(j.p); this.collide(c, j, i); if (j.p.y < .012) j.p.y = .012; j.p.sub(head).setLength(j.len).add(head); const n = this.f.sub(j.p).negate(), nl = n.length(); if (nl > 1e-6) { n.divideScalar(nl); const vn = j.v.dot(n); if (vn < 0) j.v.addScaledVector(n, -vn); j.v.multiplyScalar(.97); }
        j.dev.copy(j.p).sub(head).addScaledVector(d, -j.len);
        t0.copy(j.ax).applyQuaternion(q1); t1.copy(j.p).sub(head).normalize(); q1.premultiply(q2.setFromUnitVectors(t0, t1)); this.pd.copy(t1); head.copy(j.p);
      }
    }
  }
  // 裙子每一节在标准姿势里离胯部多远、多低 | how far out and how low each skirt joint sits in the rest pose
  rest(c, i) { if (!c.rest) { const p = c.off.clone(); c.rest = c.js.map((j) => { p.addScaledVector(j.ax, j.len); return [p.dot(c.out), p.y]; }); } return c.rest[i]; }
  collide(c, j, i) {
    const K = c.k; if (!K.r) return;
    // 裙子可以往外飘，但不会贴到腿上，也不会翻起来；脸侧的头发不会甩过脸中间 | the skirt may billow out but never clings to the legs or flips up; side locks never cross the face
    if (K.skirt) {
      const l = t0.copy(j.p).sub(this.hp).applyQuaternion(this.hq), r = this.rest(c, i), o = l.dot(c.out), g = r[0] * .93 - o; if (g > 0) l.addScaledVector(c.out, g); l.y = Math.min(l.y, r[1] * (1 - .10 * (i + 1))); j.p.copy(l.applyQuaternion(q2.copy(this.hq).invert()).add(this.hp));
    }
    if (c.side) {
      t1.copy(c.ax).applyQuaternion(this.yq); let g = c.min - t0.copy(j.p).sub(this.root.position).dot(t1); if (g > 0) j.p.addScaledVector(t1, Math.min(g, .04));
      const l = t0.copy(j.p).sub(this.fp).applyQuaternion(this.fq); g = c.min + .012 - l.dot(c.ax); if (g > 0 && l.y > -.10 && l.z > -.02) { t1.copy(c.ax).applyQuaternion(q2.copy(this.fq).invert()); j.p.addScaledVector(t1, Math.min(g, .04) * Math.min(1, (l.y + .10) / .06)); }
    }
    // 头发往外推的方向按它现在的位置算 | hair is pushed outwards from wherever it is now
    let wo = c.wo, la = 0; if (K.hair && c.out) { const f = Math.min(1, Math.max(0, (j.p.y - this.hp.y) / Math.max(.05, this.fp.y - this.hp.y))); wo = this.w0.set(j.p.x - this.hp.x - (this.fp.x - this.hp.x) * f, 0, j.p.z - this.hp.z - (this.fp.z - this.hp.z) * f); wo.normalize().addScaledVector(t0.copy(c.out).applyQuaternion(this.hy), 1.5).normalize(); t0.copy(wo).applyQuaternion(q2.copy(this.yq).invert()); la = Math.atan2(t0.x, t0.z); }
    for (const m of this.caps) {
      if (K.skirt ? m.on !== 'skirt' : m.on === 'skirt') continue; if (!K.skirt && !K.hair && m.on !== 'body') continue;
      const ab = t0.copy(m.q).sub(m.p), t = Math.min(1, Math.max(0, t1.copy(j.p).sub(m.p).dot(ab) / ab.lengthSq())), r = m.r0 + (m.r1 - m.r0) * t + K.r; const d = t1.copy(m.p).addScaledVector(ab, t).negate().add(j.p); // 从骨头轴线指向点 | from the bone axis to the point
      if (wo && m.on !== 'arm') { const s = d.dot(wo), e = r * r - (d.lengthSq() - s * s); if (e > 0) { const g = Math.sqrt(e) - s; if (g > 0) j.p.addScaledVector(wo, Math.min(g, .03)); } } else { const l = d.length(); if (l < r && l > 1e-5) j.p.addScaledVector(d, (r - l) / l * .6); }
    }
    // 长发要落在裙子外面 | long hair stays outside the skirt
    if (K.hair && wo && this.skirt.length) {
      let a = la / (Math.PI / 6); if (a < 0) a += 12; const i0 = Math.floor(a) % 12, f = a - Math.floor(a); let e = 0, hit = 0;
      for (const [q, w] of [[i0, 1 - f], [(i0 + 1) % 12, f]]) {
        const s = this.skirt[q].js, z = s[s.length - 1]; let k = 0; if (j.p.y > s[0].h.y) continue;
        for (const x of s) if (j.p.y <= x.h.y && j.p.y >= x.p.y) { t0.lerpVectors(x.h, x.p, (x.h.y - j.p.y) / Math.max(1e-4, x.h.y - x.p.y)); k = 1; break; }
        if (!k) { k = Math.max(0, 1 - (z.p.y - j.p.y) / .10); t0.copy(z.p); } if (k > 0) { e += w * (t0.sub(j.p).dot(wo) - (1 - k) * .05); hit += w; } // 裙摆以下慢慢放开 | let go gradually below the hem
      }
      if (hit > .5) { e = e / hit + .016; if (e > 0) j.p.addScaledVector(wo, Math.min(e, .02)); }
    }
  }
}
