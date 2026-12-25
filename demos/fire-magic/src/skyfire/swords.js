import * as THREE from 'three';
// 炎姬剑羽（第四级）：两团天火在头顶分化成几十柄巨大的炎剑，排成一对羽翼，挥手齐落；入地时“铿”的一声荡开一圈火红剑冕（1412、1733、1962 章）。
// Flame Belle Sword Feathers (level 4): two masses of skyfire split overhead into dozens of huge flame swords arranged like a pair of wings, then plunge at a wave of the hand; each strikes with a clang and sends out a red sword-crown of fire (ch. 1412, 1733, 1962).
export const NSWORD = 48; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, UP = V(0, 1, 0);
function blade() { // 剑尖在原点，剑身沿 +Y，长度为 1 | Tip at the origin, blade along +Y, length 1
  const R = [[0, .001, .001], [.05, .022, .008], [.13, .040, .013], [.30, .036, .013], [.55, .034, .013], [.705, .046, .015], [.725, .150, .026], [.750, .168, .022], [.765, .030, .020], [.90, .020, .018], [.915, .040, .034], [.955, .034, .030], [1, .001, .001]], pos = [], uv = [], idx = [];
  R.forEach(([y, w, t], i) => { const c = y > .72 && y < .76 ? .045 : 0; [[w, 0], [0, t], [-w, 0], [0, -t]].forEach(([x, z]) => { pos.push(x, y + (Math.abs(x) > .1 ? c : 0), z); uv.push(Math.abs(x) / Math.max(w, 1e-4), y); }); if (i) for (let k = 0; k < 4; k++) { const a = (i - 1) * 4 + k, b = (i - 1) * 4 + (k + 1) % 4; idx.push(a, a + 4, b, b, a + 4, b + 4); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
export class Swords {
  constructor(scene, noise) {
    this.u = { tNoise: { value: noise }, uTime: { value: 0 }, uEdge: { value: V(1, .05, .01) }, uCore: { value: V(1, .2, .03) } }; const g = blade(); this.heat = new THREE.InstancedBufferAttribute(new Float32Array(NSWORD), 1); g.setAttribute('iH', this.heat);
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, side: THREE.DoubleSide,
      vertexShader: `in float iH; out vec3 vW,vO; out vec2 vU; out float vH; void main(){ vU=uv; vO=position; vH=iH; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `precision highp float; precision highp sampler3D; uniform sampler3D tNoise; uniform float uTime; uniform vec3 uEdge,uCore; in vec3 vW,vO; in vec2 vU; in float vH; out vec4 o;
        void main(){ vec3 N=normalize(cross(dFdx(vW),dFdy(vW))), E=normalize(cameraPosition-vW); float f=abs(dot(N,E)); vec4 a=texture(tNoise,vec3(vO.x*3.,vO.y*1.3+uTime*.5,vO.z*3.+vH)); float bl=1.-smoothstep(.70,.73,vU.y);
          float edge=smoothstep(.45,1.,vU.x)*bl, fuller=(1.-smoothstep(.04,.22,vU.x))*bl; float t=.30+.30*f+edge*1.1+fuller*.55+(a.a-.6)*1.1+(1.-bl)*.12; t=max(t,.05)*vH; o=vec4(mix(uEdge,uCore,smoothstep(.2,1.2,t))*t*t*3.4,1.); }` }); // 刃口最亮，剑身里有火在流 | Edges burn brightest, with fire flowing inside the blade
    this.mesh = new THREE.InstancedMesh(g, m, NSWORD); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh); this.list = Array.from({ length: NSWORD }, () => ({ p: V(), q: new THREE.Quaternion(), d: V(0, -1, 0), home: V(), dir0: V(), to: V(), st: 0, t: 0 })); this.on = false; this._m = new THREE.Matrix4(); this._s = V();
  }
  setFire(p) { this.u.uEdge.value.set(...p.edge); this.u.uCore.value.set(...p.core); }
  // 展开：左右两翼，每翼三层羽毛 | Unfold: a left and a right wing, three layers of feathers each
  start(c, yaw, to, spread, len) {
    this.on = true; this.t = 0; this.c = c.clone(); this.look = c.clone().add(V(Math.sin(yaw) * 11, 0, Math.cos(yaw) * 11)); this.len = len; this.go = false; const f = V(Math.sin(yaw), 0, Math.cos(yaw)), r = V(-f.z, 0, f.x);
    this.list.forEach((s, i) => { const side = i % 2 ? 1 : -1, k = i >> 1, row = k % 3, n = k / 3 | 0, u = (n + .5) / 8, R = 9 + 24 * u + row * 3.2, a = 1.18 - 1.12 * u + row * .10; s.home.copy(c).addScaledVector(r, side * Math.cos(a) * R).addScaledVector(UP, Math.sin(a) * R * .62 - 9 + row * 2.2).addScaledVector(f, 11 + row * 2.4 - 6 * u); s.dir0.copy(r).multiplyScalar(side * (.30 + .75 * u)).addScaledVector(UP, -1.05 + .55 * u).addScaledVector(f, .22).normalize();
      const q = i * 2.39996, d = Math.sqrt((i + .5) / NSWORD) * spread; s.to.set(to.x + Math.cos(q) * d, 0, to.z + Math.sin(q) * d); s.st = 0; s.t = 0; s.t0 = .10 + u * .9 + row * .12; s.go = 0; });
    const o = [...this.list.keys()].sort(() => Math.random() - .5); o.forEach((i, k) => { this.list[i].go = k / NSWORD * 2.3; }); this.mesh.visible = true;
  }
  // st：0 悬在天上 1 坠落 2 插在地里 3 消失 | st: 0 hovering, 1 falling, 2 stuck in the ground, 3 gone
  step(dt, t, onHit) {
    if (!this.on) return; this.t += dt; this.u.uTime.value = t; let alive = 0; const W = 2.7;
    this.list.forEach((s, i) => {
      let k = 1, h = 1; if (s.st === 0) { const e = sm((this.t - s.t0) / .9); s.p.lerpVectors(this.c, s.home, 1 - Math.pow(1 - e, 2)); s.p.y += Math.sin(t * 1.7 + i) * .35; k = e; h = 1.1 + .5 * (1 - e); s.d.copy(s.dir0); if (this.t > W - .45) { const a = sm((this.t - W + .45) / .45); s.d.lerp(s.to.clone().sub(s.home).normalize(), a).normalize(); } if (this.t > W + s.go) { s.st = 1; s.v = 40; s.u = 0; s.a = s.p.clone(); s.b = s.p.clone().lerp(s.to, .66).setY(s.p.y + 14); s.L = s.a.distanceTo(s.b) + s.b.distanceTo(s.to); } }
      else if (s.st === 1) { s.v = Math.min(125, s.v + 190 * dt); s.u = Math.min(1, s.u + s.v * dt / s.L); const u = s.u, w = 1 - u; s.p.copy(s.a).multiplyScalar(w * w).addScaledVector(s.b, 2 * u * w).addScaledVector(s.to, u * u); s.d.copy(s.b).sub(s.a).multiplyScalar(w).addScaledVector(s.to, u).addScaledVector(s.b, -u).normalize(); h = 1.5; if (u >= 1) { // 先越过目标上空再直插下来 | Swings over the target first, then drives straight down
        s.p.copy(s.to); s.p.y = -.16 * this.len; s.p.addScaledVector(s.d, 0); s.st = 2; s.t = 0; onHit(s); } }
      else if (s.st === 2) { s.t += dt; h = 1.0 + .8 * Math.exp(-s.t * 3); h *= 1 - sm((s.t - 4.5) / 2.5) * .75; k = 1 - sm((s.t - 5.8) / 1.6); if (k <= 0) s.st = 3; } else k = 0;
      if (s.st < 3) alive++; s.k = k; s.q.setFromUnitVectors(UP, this._s.copy(s.d).negate()); this._m.compose(s.p, s.q, this._s.setScalar(Math.max(1e-4, this.len * k))); this.mesh.setMatrixAt(i, this._m); this.heat.array[i] = h; }); this.mesh.instanceMatrix.needsUpdate = this.heat.needsUpdate = true; if (!alive) this.stop();
  }
  stop() { this.on = false; this.mesh.visible = false; }
}
