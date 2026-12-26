// 小炎姬本体：读模型、换材质、混合动作、表情、弹簧骨 | Xiao Yanji herself: model, materials, clip blending, expressions, spring bones.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { GLB, TEX } from 'virtual:model';
import { toonSet } from './toon.js';
import { Springs } from './spring.js';
import { BOX, EXPR, drawFace, lerpExpr } from './face.js';

async function unzip(b64) { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
const near = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
const E0 = new THREE.Euler(), Q0 = new THREE.Quaternion(), V0 = new THREE.Vector3(), V1 = new THREE.Vector3();

export class Character {
  // face：脸部画布的清晰度，1 是特写用的，远看可以小一些 | face: resolution of the face canvas, 1 for close-ups, smaller when she is seen from afar
  async load(aniso, face = 1) {
    const FW = this.fw = 1728 * face, FH = this.fh = 1296 * face;
    const g = await new GLTFLoader().parseAsync(await unzip(GLB), ''); this.root = new THREE.Group(); this.root.name = 'chr';
    const src = []; g.scene.traverse((o) => { if (o.isSkinnedMesh) src.push(o); }); const sk = src[0].skeleton; this.skeleton = sk; this.bones = sk.bones; this.by = Object.fromEntries(sk.bones.map((b) => [b.name, b])); this.root.add(this.by.root);
    const tex = {}; for (const n in TEX) { const t = await new THREE.TextureLoader().loadAsync(TEX[n]); t.flipY = false; t.colorSpace = THREE.NoColorSpace; if (n.startsWith('skirt')) { t.wrapS = THREE.RepeatWrapping; t.anisotropy = aniso; } else t.generateMipmaps = false, t.minFilter = THREE.LinearFilter; tex[n] = t; }
    const cv = document.createElement('canvas'); cv.width = FW; cv.height = FH; this.g2 = cv.getContext('2d'); this.ft = new THREE.CanvasTexture(cv); Object.assign(this.ft, { flipY: false, premultiplyAlpha: true, colorSpace: THREE.NoColorSpace, anisotropy: aniso });
    this.toon = toonSet(tex, this.ft, BOX); this.u = this.toon.u; this.main = new THREE.Group(); this.lines = new THREE.Group(); this.depth = new THREE.Scene(); this.meshes = {};
    const mk = (s, m, grp, order = 0) => { const x = new THREE.SkinnedMesh(s.geometry, m); x.bind(sk, new THREE.Matrix4()); x.frustumCulled = false; x.renderOrder = order; if (s.morphTargetInfluences) x.morphTargetInfluences = this.morph; grp.add(x); return x; };
    for (const s of src) { const k = s.name.replace('XYJ_', ''); if (s.morphTargetInfluences) { this.morph = s.morphTargetInfluences; this.mi = s.morphTargetDictionary; } this.meshes[k] = mk(s, this.toon.main[k], this.main); mk(s, this.toon.line[k], this.lines, 1); mk(s, this.toon.depth[k], this.depth); if (k === 'face') mk(s, this.toon.eyes, this.main, 5); }
    this.mixer = new THREE.AnimationMixer(this.root); this.act = {}; for (const c of g.animations) { const a = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); this.act[c.name] = { a, w: 0, d: c.duration, t: 0 }; }
    this.springs = new Springs(this.bones, this.root); this.expr = { ...EXPR.smile }; this.look = new THREE.Vector2(); this.gaze = new THREE.Vector2(); this.blink = 0; this.nextBlink = 2; this.key = ''; this.tris = src.reduce((n, s) => n + s.geometry.index.count / 3, 0); this.redraw(true); return this;
  }
  // want: {动作名: 权重}；time: {动作名: 秒} | want: clip weights, time: clip times in seconds
  animate(dt, want, time, fade = 9) {
    let sum = 0; for (const k in this.act) { const s = this.act[k]; s.w = near(s.w, want[k] || 0, typeof fade === 'object' ? fade[k] || 9 : fade, dt); if (s.w < .002 && !want[k]) s.w = 0; sum += s.w; }
    for (const k in this.act) { const s = this.act[k]; s.a.setEffectiveWeight(sum ? s.w / sum : 0); if (time[k] !== undefined) s.t = time[k]; s.a.time = Math.min(s.t, s.d - 1e-4); }
    // 混合器只在数值变化时才写骨头，所以先把上一帧附加的转头撤掉 | the mixer only writes changed values, so undo last frame's extra head turn first
    const n = this.by.neck.quaternion, h = this.by.head.quaternion; if (this.n0) { n.copy(this.n0); h.copy(this.h0); } this.mixer.update(0); (this.n0 ||= new THREE.Quaternion()).copy(n); (this.h0 ||= new THREE.Quaternion()).copy(h);
  }
  // 头和眼睛看向一个世界坐标点 | turn head and eyes towards a world position
  lookAt(p, k, dt) {
    const h = this.by.head; this.root.updateMatrixWorld(true); this.by.chest.getWorldQuaternion(Q0); h.getWorldPosition(V0); V0.y += .10; V1.copy(p).sub(V0).applyQuaternion(Q0.invert()); let y = Math.atan2(V1.x, V1.z), x = -Math.atan2(V1.y, Math.hypot(V1.x, V1.z)); if (Math.abs(y) > 2) { y = 0; x = 0; }
    const cy = THREE.MathUtils.clamp(y, -.85, .85) * k, cx = THREE.MathUtils.clamp(x, -.35, .35) * k; this.look.x = near(this.look.x, cy, 5, dt); this.look.y = near(this.look.y, cx, 5, dt);
    E0.set(this.look.y * .4, this.look.x * .35, 0, 'YXZ'); this.by.neck.quaternion.multiply(Q0.setFromEuler(E0)); E0.set(this.look.y * .55, this.look.x * .5, 0, 'YXZ'); h.quaternion.multiply(Q0.setFromEuler(E0));
    const gx = THREE.MathUtils.clamp((y - this.look.x) * 40 * k, -13, 13), gy = THREE.MathUtils.clamp((x - this.look.y) * 40 * k, -8, 8); this.gaze.x = near(this.gaze.x, gx, 14, dt); this.gaze.y = near(this.gaze.y, gy, 14, dt);
  }
  face(dt, name, rate = 11) {
    this.expr = lerpExpr(this.expr, EXPR[name] || EXPR.smile, 1 - Math.exp(-rate * dt)); this.nextBlink -= dt; if (this.nextBlink < 0) { this.blink = .19; this.nextBlink = 1.6 + Math.random() * 3.6; } this.blink = Math.max(0, this.blink - dt); this.redraw();
    if (this.morph) { this.morph[this.mi.cheekPuff] = this.expr.puff; this.morph[this.mi.jawOpen] = this.expr.jaw; }
  }
  redraw(force) {
    const b = this.blink > 0 ? Math.sin(Math.PI * this.blink / .19) : 0, p = { ...this.expr, eye: this.expr.eye * (1 - Math.min(1, b * 1.25)) }; const key = [p.eye, p.happy, p.squint, p.by / 40, p.bt / 40, p.small, p.blush, ...p.m.map((x) => x / 60), this.gaze.x / 40, this.gaze.y / 40].map((x) => Math.round(x * 50)).join(); if (key === this.key && !force) return; this.key = key;
    drawFace(this.g2, this.fw, this.fh, p, this.gaze.x, this.gaze.y); this.ft.needsUpdate = true;
  }
  sync() { const h = this.by.head; h.getWorldQuaternion(Q0); this.u.uHeadF.value.set(0, 0, 1).applyQuaternion(Q0); this.u.uHeadU.value.set(0, 1, 0).applyQuaternion(Q0); this.u.uMe.value.copy(this.root.position); }
  mouth(p, d) { const h = this.by.head; h.getWorldQuaternion(Q0); p.set(0, .040, .113).applyMatrix4(h.matrixWorld); d.set(0, 0, 1).applyQuaternion(Q0); }
}
