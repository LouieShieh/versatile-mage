import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const UP = V(0, 1, 0), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// 人物朝 +Z，右手在 -X 一侧。手的目标点写在胸腔坐标里（相对肩膀，单位米） | The character faces +Z, with the right hand on the -X side. Hand targets are in chest space (relative to the shoulder, in meters)
// r/l 手位置；rf/lf 指尖方向；rn/ln 掌心朝向；rc/lc 握拳程度；twist 转体 lean 前倾 side 侧倾 hp 头俯仰 cr 下蹲 st 前后步幅 | r/l hand position; rf/lf fingertip direction; rn/ln palm direction; rc/lc how clenched the fist is; twist = torso twist, lean = forward lean, side = side lean, hp = head pitch, cr = crouch, st = front-back stride
const POSES = {
  idle: { r: [-.07, -.49, .05], l: [.07, -.49, .05], rf: [-.05, -1, .12], lf: [.05, -1, .12], rn: [.9, 0, .2], ln: [-.9, 0, .2], rc: .35, lc: .35, twist: 0, lean: .02, side: 0, hp: .02, cr: 0, st: .06 },
  cast: { r: [-.27, -.10, .33], l: [.22, -.34, .20], rf: [-.35, .10, .90], lf: [.55, -.35, .75], rn: [.02, 1, -.05], ln: [-.1, -.7, .6], rc: .30, lc: .22, twist: .10, lean: -.02, side: 0, hp: .05, cr: .045, st: .20 },
  hold: { r: [-.33, -.05, .22], l: [.20, -.36, .16], rf: [-.62, .06, .75], lf: [.35, -.75, .5], rn: [.02, 1, -.05], ln: [-.8, -.2, .4], rc: .24, lc: .40, twist: -.22, lean: .02, side: .02, hp: .02, cr: .06, st: .22 },
  wind: { r: [-.26, .16, -.36], l: [.10, .02, .46], rf: [-.35, .72, -.55], lf: [-.05, .25, .95], rn: [.1, .55, .82], ln: [-.2, -.9, .2], rc: .18, lc: .10, twist: -.80, lean: -.12, side: -.08, hp: -.02, cr: .10, st: .10 },
  release: { r: [.03, .17, .53], l: [.20, -.30, -.02], rf: [.06, .45, .95], lf: [.2, -.6, .5], rn: [.0, -.35, .95], ln: [-.8, -.2, .2], rc: .02, lc: .55, twist: .48, lean: .20, side: .05, hp: -.06, cr: .13, st: .42 },
  follow: { r: [.20, -.26, .42], l: [.20, -.42, -.14], rf: [.45, -.55, .75], lf: [.1, -.9, .2], rn: [.5, -.6, .1], ln: [-.9, 0, .1], rc: .20, lc: .55, twist: .66, lean: .30, side: .06, hp: -.10, cr: .15, st: .44 },
  reach: { r: [-.05, .06, .50], l: [.10, -.46, .04], rf: [.0, .35, .95], lf: [.05, -1, .15], rn: [.05, .85, -.4], ln: [-.9, 0, .2], rc: .05, lc: .5, twist: .30, lean: .04, side: 0, hp: .0, cr: .05, st: .26 },
  clench: { r: [-.04, .05, .44], l: [.10, -.46, .02], rf: [.0, .45, .9], lf: [.05, -1, .15], rn: [.05, .85, -.4], ln: [-.9, 0, .2], rc: 1, lc: .8, twist: .34, lean: .07, side: 0, hp: .02, cr: .08, st: .28 },
  // 天焰葬礼：两手从腰间慢慢托起 -> 举过头顶推上天 -> 一手下压喊“落” | Skyfire Burial: both hands slowly rise from the waist -> thrust overhead -> one hand sweeps down with the shout "Fall!"
  skyLow: { r: [-.16, -.30, .30], l: [.16, -.30, .30], rf: [.10, .05, .95], lf: [-.10, .05, .95], rn: [.02, 1, -.05], ln: [-.02, 1, -.05], rc: .28, lc: .28, twist: 0, lean: .03, side: 0, hp: .10, cr: .05, st: .16 },
  skyHigh: { r: [-.27, .13, .30], l: [.27, .13, .30], rf: [-.55, .25, .75], lf: [.55, .25, .75], rn: [.10, 1, -.10], ln: [-.10, 1, -.10], rc: .20, lc: .20, twist: 0, lean: -.05, side: 0, hp: -.16, cr: .02, st: .20 },
  skyWind: { r: [-.20, -.18, .26], l: [.20, -.18, .26], rf: [-.35, .1, .9], lf: [.35, .1, .9], rn: [.05, 1, 0], ln: [-.05, 1, 0], rc: .22, lc: .22, twist: 0, lean: .08, side: 0, hp: -.05, cr: .17, st: .24 },
  skyPush: { r: [-.13, .50, .10], l: [.13, .50, .10], rf: [-.72, .30, -.35], lf: [.72, .30, -.35], rn: [.08, 1, .10], ln: [-.08, 1, .10], rc: .04, lc: .04, twist: 0, lean: -.13, side: 0, hp: -.50, cr: -.02, st: .26 },
  skyFall: { r: [-.18, -.24, .44], l: [.26, -.34, .10], rf: [-.05, -.35, .95], lf: [.4, -.8, .4], rn: [.0, -1, -.2], ln: [-.8, -.3, .2], rc: .06, lc: .45, twist: .12, lean: .10, side: 0, hp: -.10, cr: .07, st: .34 },
  skyRaise: { r: [-.10, .48, .16], l: [.24, -.32, .16], rf: [-.1, .95, .15], lf: [.4, -.7, .5], rn: [.0, .1, 1], ln: [-.8, -.2, .3], rc: .06, lc: .35, twist: -.10, lean: -.06, side: 0, hp: -.30, cr: .02, st: .26 },
  guard: { r: [.12, .10, .30], l: [-.12, .06, .30], rf: [.6, .75, .1], lf: [-.6, .75, .1], rn: [0, 0, -1], ln: [0, 0, -1], rc: .8, lc: .8, twist: 0, lean: -.30, side: 0, hp: .30, cr: .12, st: .10 },
};
const KEYS = Object.keys(POSES.idle);
const clone = (p) => { const o = {}; for (const k of KEYS) o[k] = Array.isArray(p[k]) ? [...p[k]] : p[k]; return o; };
const mix = (a, b, k) => { for (const n of KEYS) { if (Array.isArray(a[n])) for (let i = 0; i < 3; i++) a[n][i] += (b[n][i] - a[n][i]) * k; else a[n] += (b[n] - a[n]) * k; } };

export class Mage {
  constructor(scene) {
    this.pos = V(); this.vel = V(); this.yaw = 0; this.legYaw = 0; this.ground = true; this.phase = 0; this.t = 0;
    this.pose = clone(POSES.idle); this.action = 'idle'; this.at = 0; this.wind = V(); this.pitch = 0; this.eye = 0; this.stagger = 0; this.landing = 0;
    const g = this.root = new THREE.Group(); scene.add(g);
    const M = (c, r = .85, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
    const jacket = M(0x2c3442, .9), dark = M(0x1a1e27, .9), pants = M(0x20242d, .92), shoe = M(0x0f1013, .7), skin = M(0xc99a78, .75), hair = M(0x0c0c10, .55), shirt = M(0x7d8794, .9), sole = M(0x5a5f69, .9);
    const add = (geo, mat, par = g) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; par.add(m); return m; };
    const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);
    const taper = (r0, r1, l) => { // 两端半球、粗细渐变的肢体 | Limb with hemispherical ends and tapering thickness
      const pts = []; for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + i / 6 * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r0, -l / 2 + Math.sin(a) * r0)); }
      for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r1, l / 2 + Math.sin(a) * r1)); } return new THREE.LatheGeometry(pts, 16);
    };
    // 躯干 | Torso
    this.pel = new THREE.Group(); this.chest = new THREE.Group(); this.head = new THREE.Group(); g.add(this.pel, this.chest, this.head);
    const hip = add(new THREE.SphereGeometry(.135, 18, 14), pants, this.pel); hip.scale.set(1.08, .80, .80); hip.position.y = -.015;
    const lat = (a) => new THREE.LatheGeometry(a.map(([r, y]) => new THREE.Vector2(r, y)), 24);
    const tor = add(lat([[0, -.02], [.150, -.02], [.156, 0], [.150, .08], [.158, .20], [.186, .32], [.192, .40], [.170, .465], [.105, .505], [.060, .52], [0, .52]]), jacket, this.chest); tor.scale.z = .66; this.tor = tor;
    const hem = add(lat([[.150, .05], [.163, -.04], [.180, -.14], [.186, -.185], [.178, -.19], [.150, -.03]]), jacket, this.pel); hem.scale.z = .80; hem.position.y = .10; this.hem = hem;
    const col = add(new THREE.TorusGeometry(.078, .026, 10, 22), dark, this.chest); col.rotation.x = Math.PI / 2 + .18; col.position.set(0, .505, -.004); col.scale.set(1, .92, 1.25);
    const zip = add(new THREE.BoxGeometry(.012, .40, .006), sole, this.chest); zip.position.set(0, .23, .122); zip.rotation.x = -.07;
    const neck = add(new THREE.CylinderGeometry(.047, .052, .12, 14), skin, this.chest); neck.position.y = .545;
    for (const s of [-1, 1]) { const sh = add(new THREE.SphereGeometry(.070, 16, 12), jacket, this.chest); sh.position.set(s * .180, .425, 0); sh.scale.set(1, .95, .95); }
    // 头：脸、耳、眼、头发 | Head: face, ears, eyes, hair
    const fg = new THREE.SphereGeometry(.102, 36, 30), fp = fg.attributes.position; // 一整块头型：下巴收窄、后脑略鼓 | One-piece head shape: narrower chin, slightly fuller back
    for (let i = 0; i < fp.count; i++) { let x = fp.getX(i), y = fp.getY(i), z = fp.getZ(i); const d = clamp(-y / .102, 0, 1), f = clamp(z / .102, 0, 1); x *= .90 - .30 * d * d; z *= 1.0 - .16 * d * d * (1 - f); if (z > 0) z *= .97 - .05 * (1 - d); else z *= 1.06; y *= y < 0 ? 1.26 : 1.10; z += .012 * d; fp.setXYZ(i, x, y, z); } fg.computeVertexNormals();
    const face = add(fg, skin, this.head); face.position.y = .02;
    const nose = add(new THREE.ConeGeometry(.012, .034, 8), skin, this.head); nose.position.set(0, -.006, .104); nose.rotation.x = -.25;
    this.eyeMat = new THREE.MeshStandardMaterial({ color: 0x15100e, roughness: .25, emissive: new THREE.Color(1, .06, .02), emissiveIntensity: 0 });
    const eyeW = M(0xd8d8d8, .4);
    for (const s of [-1, 1]) {
      const w = add(new THREE.SphereGeometry(.0155, 12, 10), eyeW, this.head); w.scale.set(1.25, .72, .5); w.position.set(s * .036, .014, .0925); w.castShadow = false;
      const e = add(new THREE.SphereGeometry(.0088, 12, 10), this.eyeMat, this.head); e.scale.set(1, 1.05, .5); e.position.set(s * .0355, .014, .0990); e.castShadow = false;
      const b = add(new THREE.BoxGeometry(.036, .0065, .010), hair, this.head); b.position.set(s * .037, .040, .098); b.rotation.z = s * .14; b.castShadow = false;
      const ear = add(new THREE.SphereGeometry(.017, 10, 8), skin, this.head); ear.scale.set(.5, 1.2, .8); ear.position.set(s * .092, .002, .0);
    }
    const cap0 = add(new THREE.SphereGeometry(.108, 26, 18, 0, Math.PI * 2, 0, Math.PI * .54), hair, this.head); cap0.position.set(0, .030, -.014); cap0.rotation.x = -.42; cap0.scale.set(.93, 1.08, 1.05);
    this.tufts = [];
    const R = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    const tuft = (pos, dir, len, w, flat, k) => { const piv = new THREE.Group(); piv.position.copy(pos); const c = new THREE.ConeGeometry(w, len, 6); c.translate(0, len / 2 - .016, 0); const m = add(c, hair, piv); m.castShadow = false; m.scale.z = flat; const z = pos.clone().normalize().addScaledVector(dir, -pos.clone().normalize().dot(dir)).normalize(); const q = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir.clone().cross(z), dir, z)); piv.quaternion.copy(q); this.head.add(piv); this.tufts.push({ piv, q, k, p: R() * 6 }); };
    const crown = V(.01, 1, -.35).normalize(); // 发旋：头发从这里往外、往下披 | Hair whorl: hair falls outward and down from here
    for (let i = 0; i < 54; i++) { const h = Math.pow((i + .5) / 54, .8), a = i * 2.39996; const y = 1 - h * 1.28, s = Math.sqrt(Math.max(0, 1 - y * y)); const n = V(Math.cos(a) * s, y, Math.sin(a) * s).applyQuaternion(Q().setFromUnitVectors(UP, crown)); if (n.z > .35 && n.y < .42) continue; const out = n.clone().sub(crown.clone().multiplyScalar(n.dot(crown))).normalize(); const d = out.multiplyScalar(.95).addScaledVector(n, .10 + R() * .30).add(V((R() - .5) * .55, (R() - .5) * .3, (R() - .5) * .3)).normalize(); tuft(V(n.x * .092, n.y * .104 + .030, n.z * .100 - .012), d, .074 + R() * .040, .034 + R() * .012, .36, .5 + R() * .7); }
    for (let i = 0; i < 11; i++) { const x = -1 + i / 5; tuft(V(x * .074, .102 - Math.abs(x) * .018 + (i % 2) * .006, .074 - Math.abs(x) * .034), V(x * .30 + (R() - .5) * .45, -.86, .40 - Math.abs(x) * .2).normalize(), .062 + R() * .024, .023 + R() * .004, .34, .5); } // 刘海 | Bangs
    // 四肢 | Limbs
    this.limb = {}; const L = (n, geo, mat) => (this.limb[n] = add(geo, mat));
    this.UA = .275; this.FA = .25; this.TH = .425; this.SH = .42;
    for (const s of ['r', 'l']) {
      L(s + 'ua', taper(.052, .060, this.UA), jacket); L(s + 'fa', taper(.034, .049, this.FA), jacket); L(s + 'cuff', new THREE.CylinderGeometry(.040, .038, .035, 14), dark);
      L(s + 'th', taper(.062, .088, this.TH), pants); L(s + 'sh', taper(.043, .062, this.SH), pants);
      const foot = new THREE.Group(); g.add(foot); this.limb[s + 'ft'] = foot;
      const f1 = add(cap(.045, .13), shoe, foot); f1.rotation.x = Math.PI / 2; f1.position.set(0, -.030, .055); f1.scale.set(.95, 1, .82); const f2 = add(new THREE.BoxGeometry(.088, .020, .25), sole, foot); f2.position.set(0, -.066, .055); const an = add(new THREE.CylinderGeometry(.046, .046, .07, 12), shoe, foot); an.position.y = .005;
    }
    this.hand = { r: this.mkHand(g, skin, -1, add), l: this.mkHand(g, skin, 1, add) };
    this.palm = V(); this.palmN = V(0, 1, 0); this.palmV = V(); this._pp = V(); this.palmL = V(); this.palmLV = V(); this._pl = V(); this.lift = 0; this.headW = V();
  }
  mkHand(par, skin, side, add) { // +Z 指尖方向，+Y 掌心朝向 | +Z = fingertip direction, +Y = palm direction
    const h = new THREE.Group(); par.add(h); const p = add(new THREE.BoxGeometry(.074, .026, .082, 2, 1, 2), skin, h); p.position.z = .046; const heel = add(new THREE.SphereGeometry(.030, 10, 8), skin, h); heel.scale.set(1.15, .55, 1); heel.position.z = .010;
    const f = []; const seg = (parent, r, l, pos, rx = 0, ry = 0) => { const a = new THREE.Group(); a.position.copy(pos); a.rotation.set(rx, ry, 0); parent.add(a); const c = new THREE.CapsuleGeometry(r, l, 4, 8); c.rotateX(Math.PI / 2); c.translate(0, 0, l / 2); add(c, skin, a); return a; };
    [[-.029, .034, 0.10], [-.010, .039, .03], [.010, .036, -.04], [.028, .029, -.12]].forEach(([x, l, sp]) => { const a = seg(h, .0095, l, V(x * -side, 0, .086), 0, sp * side); const b = seg(a, .0088, l * .72, V(0, 0, l)); const c = seg(b, .0080, l * .50, V(0, 0, l * .72)); f.push([a, b, c]); });
    const t = seg(h, .0115, .034, V(side * .036, .006, .030), -.5, side * .85); const t2 = seg(t, .0100, .028, V(0, 0, .034)); return { h, f, t, t2, side };
  }
  set(a) { if (this.action !== a) { this.action = a; this.at = 0; } }
  bone(m, a, b, l0) { const d = b.clone().sub(a); const l = d.length(); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP, d.divideScalar(l || 1)); if (l0) m.scale.y = 1; }
  ik(a, t, l1, l2, pole) { const d = t.clone().sub(a); let L = d.length(); const mx = (l1 + l2) * .998; if (L > mx) { d.multiplyScalar(mx / L); L = mx; } const n = d.clone().divideScalar(L); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); const h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); const p = pole.clone().addScaledVector(n, -pole.dot(n)).normalize(); return [a.clone().addScaledVector(n, x).addScaledVector(p, h), a.clone().add(d)]; }
  setHand(H, w, f, n, curl) {
    const z = f.clone().normalize(), y = n.clone().addScaledVector(z, -n.dot(z)).normalize(), x = y.clone().cross(z); H.h.position.copy(w); H.h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    H.f.forEach(([a, b, c], i) => { const k = clamp(curl + (i - 1.5) * .03, 0, 1); a.rotation.x = -(.05 + k * 1.45); b.rotation.x = -(.10 + k * 1.65); c.rotation.x = -(.08 + k * 1.05); }); H.t.rotation.x = -(.28 + curl * .55); H.t2.rotation.x = -(.15 + curl * .75);
  }
  update(dt, look) {
    this.t += dt; this.at += dt; const t = this.t, A = this.action; const P = this.pose;
    // 姿势 | Pose
    let tg = POSES.idle, k = 9;
    if (A === 'cast') { tg = POSES.cast; k = 8; } else if (A === 'hold') { tg = POSES.hold; k = 9; }
    else if (A === 'throw') { if (this.at < .15) { tg = POSES.wind; k = 20; } else if (this.at < .25) { tg = POSES.release; k = 42; } else { tg = POSES.follow; k = this.at < .5 ? 15 : 4; } }
    else if (A === 'sky') { tg = this._sky ??= clone(POSES.skyLow); const e = sm(this.lift); for (const n of KEYS) { const a = POSES.skyLow[n], b = POSES.skyHigh[n]; if (Array.isArray(a)) for (let i = 0; i < 3; i++) tg[n][i] = a[i] + (b[i] - a[i]) * e; else tg[n] = a + (b - a) * e; } k = 8; }
    else if (A === 'push') { if (this.at < .14) { tg = POSES.skyWind; k = 18; } else { tg = POSES.skyPush; k = this.at < .5 ? 26 : 8; } } else if (A === 'feed') { tg = POSES.skyPush; k = 8; } else if (A === 'fall') { if (this.at < .18) { tg = POSES.skyRaise; k = 16; } else { tg = POSES.skyFall; k = 20; } if (this.at > 1.5) this.set('idle'); }
    else if (A === 'reach') { tg = POSES.reach; k = 14; } else if (A === 'clench') { tg = POSES.clench; k = 34; }
    if (this.stagger > 0) { tg = POSES.guard; k = 22; this.stagger -= dt; }
    if (dt > 0) mix(P, tg, 1 - Math.exp(-k * dt));
    const sp = Math.hypot(this.vel.x, this.vel.z), run = clamp(sp / 5.2, 0, 1), busy = (A === 'idle' && this.stagger <= 0) ? 0 : 1; this.busy = (this.busy ?? 0) + (busy - (this.busy ?? 0)) * (1 - Math.exp(-8 * dt));
    // 腿朝向移动方向 | Legs face the direction of movement
    let rel = 0, back = 1; if (sp > .4) { rel = Math.atan2(this.vel.x, this.vel.z) - this.yaw; rel = Math.atan2(Math.sin(rel), Math.cos(rel)); if (Math.abs(rel) > 1.85) { rel -= Math.sign(rel) * Math.PI; back = -1; } rel = clamp(rel, -1.1, 1.1); }
    this.legYaw += (rel - this.legYaw) * (1 - Math.exp(-10 * dt)); this.phase += dt * sp * .235 * Math.PI * 2 * (sp > .3 ? 1 : 0) * .62 * back; const ph = this.phase;
    const breath = Math.sin(t * 1.7) * .006 * (1 - run), bob = run * Math.abs(Math.sin(ph)) * .045 - run * .035;
    const air = this.ground ? 0 : 1; this.air = (this.air ?? 0) + (air - (this.air ?? 0)) * (1 - Math.exp(-14 * dt)); this.landing = Math.max(0, this.landing - dt * 4);
    const crouch = P.cr + this.landing * .16;
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw;
    const pelY = .925 - crouch + bob; const pel = V(0, pelY, -P.lean * .06);
    const pq = Q().setFromEuler(new THREE.Euler(P.lean * .35 + run * .06, P.twist * .30 + this.legYaw * .75, Math.sin(ph) * run * .05, 'YXZ')); this.pel.position.copy(pel); this.pel.quaternion.copy(pq);
    const cq = Q().setFromEuler(new THREE.Euler(P.lean + run * .13 * (rel === 0 ? back : 1) - (this.pitch ?? 0) * .25 * this.busy, P.twist + Math.sin(ph) * run * .16 * (1 - this.busy), P.side - Math.sin(ph) * run * .03, 'YXZ'));
    const cp = pel.clone().add(V(0, .075, 0).applyQuaternion(pq)); this.chest.position.copy(cp); this.chest.quaternion.copy(cq); this.tor.scale.y = 1 + breath;
    const hp = cp.clone().add(V(0, .665, .012).applyQuaternion(cq)); this.head.position.copy(hp);
    const hq = Q().setFromEuler(new THREE.Euler(P.hp - (this.pitch ?? 0) * .6 + breath, P.twist * .12, 0, 'YXZ')); this.head.quaternion.copy(hq);
    // 手臂 | Arms
    for (const s of ['r', 'l']) {
      const sg = s === 'r' ? -1 : 1; const sh = cp.clone().add(V(sg * .186, .428, 0).applyQuaternion(cq)); const o = V(...P[s]);
      const sw = Math.sin(ph) * -sg * run * (1 - this.busy); if (sw || run) { const u = 1 - this.busy; o.z += sw * .30 + run * u * .03; o.y += run * u * .17 + Math.abs(sw) * .05; }
      if (this.air > .01 && !busy) { o.y += this.air * .18; o.x += sg * this.air * .16; }
      if (A === 'cast' || A === 'hold' || A === 'sky') o.y += Math.sin(t * 2.4 + sg) * .006;
      const tgt = sh.clone().add(o.applyQuaternion(cq)); const pole = V(sg * .55, -.75, -.55).applyQuaternion(cq); const [el, wr] = this.ik(sh, tgt, this.UA, this.FA, pole);
      this.bone(this.limb[s + 'ua'], el, sh); this.bone(this.limb[s + 'fa'], wr, el); const c = this.limb[s + 'cuff']; c.position.copy(wr).lerp(el, .06); c.quaternion.copy(this.limb[s + 'fa'].quaternion);
      const f = V(...P[s + 'f']).applyQuaternion(cq), n = V(...P[s + 'n']).applyQuaternion(cq); this.setHand(this.hand[s], wr, f, n, P[s + 'c']);
    }
    // 腿：支撑相后蹬、摆动相前收 | Legs: the supporting leg pushes back, the swinging leg comes forward
    const lq = Q().setFromAxisAngle(UP, this.legYaw); const amp = clamp(sp * .095, 0, .46);
    for (const s of ['r', 'l']) {
      const sg = s === 'r' ? -1 : 1; const hj = pel.clone().add(V(sg * .088, -.035, 0).applyQuaternion(pq)); let a = ph + (s === 'r' ? 0 : Math.PI); const c = Math.cos(a), si = Math.sin(a);
      const lift = Math.max(0, si) * run * .24; const fz = -c * amp * (si > 0 ? 1 : 1); const ft = V(sg * (.10 + crouch * .35), .076 + lift, fz * run + (s === 'r' ? -1 : 1) * P.st * .5 * (1 - run)); ft.applyQuaternion(lq);
      if (this.air > .01) ft.lerp(V(sg * .11, .24 + (s === 'r' ? .10 : 0), s === 'r' ? -.12 : .10), this.air);
      const pole = V(sg * .18, .12, 1).applyQuaternion(lq); const [kn, an] = this.ik(hj, ft, this.TH, this.SH, pole); this.bone(this.limb[s + 'th'], kn, hj); this.bone(this.limb[s + 'sh'], an, kn);
      const F = this.limb[s + 'ft']; F.position.copy(an); const toe = run * (si > 0 ? .55 * si : -.05) * 1 + this.air * .5; F.quaternion.copy(lq).multiply(Q().setFromEuler(new THREE.Euler(toe, sg * (.10 + P.st * .35) * (1 - run), 0)));
    }
    // 头发随风、随热浪 | Hair moves with the wind and the heat
    const wl = this.wind.clone().applyQuaternion(Q().setFromAxisAngle(UP, -this.yaw)).applyQuaternion(hq.clone().invert()); const wm = wl.length();
    for (const f of this.tufts) { const q = f.q.clone(); if (wm > .01) { const ax = UP.clone().applyQuaternion(f.q).cross(wl); const m = ax.length(); if (m > 1e-4) q.premultiply(Q().setFromAxisAngle(ax.divideScalar(m), Math.min(.6, wm * .42 * f.k) * (.82 + .25 * Math.sin(t * 23 + f.p)))); } f.piv.quaternion.copy(q); }
    this.hem.rotation.x = clamp(-wl.z * .10, -.2, .2); this.hem.scale.x = 1 + wm * .02;
    this.eyeMat.emissiveIntensity = this.eye * 5;
    this.root.updateMatrixWorld(true); const h = this.hand.r.h; this._pp.copy(this.palm); this.palmN.set(0, 1, 0).applyQuaternion(h.getWorldQuaternion(Q())); this.palm.set(0, .030, .070).applyMatrix4(h.matrixWorld);
    if (dt > 0) { const v = this.palm.clone().sub(this._pp).divideScalar(dt); if (v.length() < 60) this.palmV.lerp(v, 1 - Math.exp(-25 * dt)); }
    this._pl.copy(this.palmL); this.palmL.set(0, .030, .070).applyMatrix4(this.hand.l.h.matrixWorld); if (dt > 0) { const v = this.palmL.clone().sub(this._pl).divideScalar(dt); if (v.length() < 60) this.palmLV.lerp(v, 1 - Math.exp(-25 * dt)); }
    this.headW.set(0, 0, 0).applyMatrix4(this.head.matrixWorld);
  }
}
export { POSES };
