import * as THREE from 'three';
// 火系星座：7 幅星图，每幅 7 条星轨、每条 7 颗星子，一共 343 颗（734 章）。星图一幅接一幅出现，再互相连成立体的星座，最后化成火流进双手。
// The Fire constellation: 7 star charts, each with 7 star tracks of 7 stars, 343 stars in all (ch. 734). Charts appear one by one, link into a solid constellation, then turn to fire and flow into both hands.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2;
export const CHART_END = .80, LINK_END = .92;                           // 释放进度里，画完星图、连完星座的时刻 | Points in the cast at which the charts and then the links are finished
export const chartAt = (d) => CHART_END * (1 - Math.pow(1 - d / 7, .86)); // 越画越快 | Each chart is drawn faster than the one before
const SEG = 18;

function build() {
  const R = (() => { let s = 11; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const stars = [], lines = [], frames = [];
  for (let d = 0; d < 7; d++) {
    const top = d === 6, a = d / 6 * TAU + .32, low = d % 2; const c = top ? V(0, 3.35, 0) : V(Math.sin(a) * 2.25, low ? .98 : 2.18, Math.cos(a) * 2.25);
    const n = top ? V(0, -1, 0) : V(0, 1.45, 0).sub(c).setY((1.45 - c.y) * .45).normalize(); const u = (top ? V(1, 0, 0) : V(0, 1, 0).cross(n)).normalize(), v = n.clone().cross(u); frames.push({ c, u, v, s: top ? 1.30 : .92 });
  }
  const at = (F, x, y) => F.c.clone().addScaledVector(F.u, x * F.s).addScaledVector(F.v, y * F.s);
  const vert = (d, k) => { const r = 1 - (d % 3 === 1 ? .16 * (k % 2) : 0), q = k / 7 * TAU + d * .7; return [Math.cos(q) * r, Math.sin(q) * r]; };
  frames.forEach((F, d) => {
    const step = d === 6 ? 2 : [3, 2, 3, 4, 3, 2][d], bow = [.10, -.42, .34, .05, -.30, .22, .30][d]; const o0 = chartAt(d), o1 = chartAt(d + 1) - .012; let k = 0; // 七条星轨首尾相接，画成一个封闭的七角图案 | Seven tracks joined end to end into one closed seven-pointed figure
    for (let t = 0; t < 7; t++) {
      const A = vert(d, k), B = vert(d, k + step); k += step; const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, l = Math.hypot(mx, my) || 1, dx = B[0] - A[0], dy = B[1] - A[1]; const nx = l > .05 ? mx / l : -dy, ny = l > .05 ? my / l : dx;
      const p = (s) => { const w = 4 * s * (1 - s) * bow; return at(F, A[0] + dx * s + nx * w, A[1] + dy * s + ny * w); }; const a0 = o0 + (o1 - o0) * t / 7, a1 = o0 + (o1 - o0) * (t + 1) / 7;
      for (let i = 0; i < 7; i++) { const s = (i + .5) / 7; stars.push({ p: p(s), o: a0 + (a1 - a0) * s, r: R(), k: i === 0 ? 1.5 : 1, n: d }); }
      for (let i = 0; i < SEG; i++) lines.push({ a: p(i / SEG), b: p((i + 1) / SEG), oa: a0 + (a1 - a0) * i / SEG, ob: a0 + (a1 - a0) * (i + 1) / SEG, w: 1, r: d });
    }
  });
  // 星图与星图相连：环绕一圈、交叉一圈，再连到头顶 | Links between charts: a ring around, a crossing ring, then up to the one overhead
  const link = (d, i, e, j, k) => { const A = at(frames[d], ...vert(d, i)), B = at(frames[e], ...vert(e, j)), m = A.clone().add(B).multiplyScalar(.5), c = V(0, 1.6, 0); m.sub(c).setLength(Math.max(m.length(), 2.3)).add(c); for (let q = 0; q < SEG; q++) { const f = (s) => A.clone().multiplyScalar((1 - s) * (1 - s)).addScaledVector(m, 2 * s * (1 - s)).addScaledVector(B, s * s); const o = CHART_END + (LINK_END - CHART_END) * k; lines.push({ a: f(q / SEG), b: f((q + 1) / SEG), oa: o + .045 * q / SEG, ob: o + .045 * (q + 1) / SEG, w: .75, r: 7 + k }); } };
  for (let d = 0; d < 6; d++) { link(d, 1, (d + 1) % 6, 4, d / 9); link(d, 2, (d + 1) % 6, 5, (d + 2) / 9); link(d, 0, 6, d, (d + 3) / 9 * .95); }
  for (let i = 0; i < 460; i++) { const a = R() * TAU, y = R() * 3.9 + .1, r = 1.5 + R() * 2.6; stars.push({ p: V(Math.sin(a) * r, y, Math.cos(a) * r), o: R() * .7, r: R(), k: .22 + R() * .22, n: Math.floor(R() * 7) }); } // 星子之间的星尘：让人像站在星河里（734 章），不算进 343 颗 | Star dust between the stars, so the caster seems to stand in a river of stars (ch. 734); not counted in the 343
  return { stars, lines };
}

export class Constellation {
  constructor(scene) {
    const { stars, lines } = build(); this.group = new THREE.Group(); scene.add(this.group);
    const v3 = () => ({ value: V() }); this.u = { uT: { value: 0 }, uP: { value: 0 }, uG: { value: 0 }, uFlash: { value: 0 }, uL: v3(), uR: v3(), uCamL: v3(), uTint: { value: V(1, .1, .05) }, uHot: { value: V(1, .4, .2) } };
    const common = { glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: this.u };
    // 收拢：绕身旋转着被吸进离自己近的那只手 | Gathering: everything spirals around the body and is drawn into the nearer hand
    const gather = `uniform float uT,uP,uG; uniform vec3 uL,uR,uCamL; float sm(float x){ x=clamp(x,0.,1.); return x*x*(3.-2.*x); }
      vec3 pull(vec3 p,float r){ float g=sm(uG*1.55-r*.55); if(g<=0.) return p; vec3 h=p.x>0.?uL:uR; float a=g*(2.6+r); float c=cos(a),s=sin(a); vec3 q=p; q.xz=mat2(c,s,-s,c)*q.xz; return mix(q,h,g*g*(1.+.0*r)); }`;
    const g = new THREE.BufferGeometry(), n = lines.length, pos = new Float32Array(n * 12), oth = new Float32Array(n * 12), dat = new Float32Array(n * 16), idx = [];
    lines.forEach((L, i) => { for (let e = 0; e < 4; e++) { const k = i * 4 + e, P = e < 2 ? L.a : L.b, Q = e < 2 ? L.b : L.a; pos.set([P.x, P.y, P.z], k * 3); oth.set([Q.x, Q.y, Q.z], k * 3); dat.set([(e % 2 ? 1 : -1), e < 2 ? L.oa : L.ob, L.w * (e < 2 ? 1 : -1), L.r], k * 4); } const a = i * 4; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); });
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('oth', new THREE.BufferAttribute(oth, 3)); g.setAttribute('dat', new THREE.BufferAttribute(dat, 4)); g.setIndex(idx);
    this.lines = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...common,
      vertexShader: `in vec3 oth; in vec4 dat; out vec3 vD; ${gather} void main(){ float r=fract(dat.w*.37); vec3 a=pull(position,r), b=pull(oth,r); vec4 va=modelViewMatrix*vec4(a,1.), vb=modelViewMatrix*vec4(b,1.); vec2 t=(vb.xy/vb.z-va.xy/va.z)*sign(dat.z)*-1.; t=normalize(t+1e-6); float w=(.028+.0016*-va.z)*abs(dat.z); va.xy+=vec2(-t.y,t.x)*dat.x*w; vD=vec3(dat.x,dat.y,dat.w); gl_Position=projectionMatrix*va; }`,
      fragmentShader: `precision highp float; in vec3 vD; out vec4 o; uniform float uT,uP,uG,uFlash; uniform vec3 uTint,uHot; void main(){ if(vD.y>uP) discard; float age=uP-vD.y; float x=vD.x; float tip=exp(-age*70.); float flow=.62+.38*sin(vD.y*420.-uT*9.+vD.z*2.); float a=exp(-x*x*26.)*1.2+exp(-x*x*3.2)*.16; float ed=1.-smoothstep(.7,1.,abs(x));
        vec3 c=mix(uTint*2.2,mix(uTint,uHot,.45)*5.,clamp(exp(-x*x*60.)*(.35+tip+uFlash*.6),0.,1.)); o=vec4(c*a*ed*(flow*.75+tip*2.2+uFlash*1.3)*(1.-smoothstep(.72,1.,uG)),0.); }` }));
    const q = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(2, 2); q.index = pl.index; q.setAttribute('position', pl.attributes.position); const sp = new Float32Array(stars.length * 3), sd = new Float32Array(stars.length * 4); stars.forEach((s, i) => { sp.set([s.p.x, s.p.y, s.p.z], i * 3); sd.set([s.o, s.r, s.k, s.n], i * 4); });
    q.setAttribute('iP', new THREE.InstancedBufferAttribute(sp, 3)); q.setAttribute('iD', new THREE.InstancedBufferAttribute(sd, 4)); q.instanceCount = stars.length;
    this.stars = new THREE.Mesh(q, new THREE.ShaderMaterial({ ...common,
      vertexShader: `in vec3 iP; in vec4 iD; out vec2 q; out float vA,vF; ${gather} void main(){ q=position.xy; float app=iD.w/7.*.70-.05; float born=sm((uP-app)/.05); float lock=sm((uP-iD.x)/.02+1.); float j=1.-lock; float s=iD.y*61.; 
        vec3 p=iP+vec3(sin(uT*5.1+s),sin(uT*6.3+s*1.7),cos(uT*4.7+s*2.3))*.55*j+vec3(sin(uT*13.+s*3.),cos(uT*11.+s),sin(uT*15.+s*.7))*.16*j; p=pull(p,iD.y);
        float fl=uP>iD.x?exp(-(uP-iD.x)*60.):0.; vF=fl; vA=born*(1.-smoothstep(.80,1.,uG)); vec4 m=modelViewMatrix*vec4(p,1.); m.xy+=position.xy*(.060+.0035*-m.z)*iD.z*born*(1.+1.1*fl+.22*sin(uT*21.+s))*(1.-.45*uG); gl_Position=projectionMatrix*m; }`,
      fragmentShader: `precision highp float; in vec2 q; in float vA,vF; out vec4 o; uniform vec3 uTint,uHot; void main(){ float r=length(q); if(r>1.) discard; float k=(1.-r)*(1.-r); vec2 a=abs(q); float cr=exp(-a.x*30.)*exp(-a.y*3.4)+exp(-a.y*30.)*exp(-a.x*3.4);
        o=vec4((uTint*3.*k*(.05/(.05+r*r))+mix(uHot,vec3(1.),.35)*9.*exp(-r*r*190.)+uTint*3.2*cr*(.35+vF)*k)*vA,0.); }` }));
    this.lines.frustumCulled = this.stars.frustumCulled = false; this.group.add(this.lines, this.stars); this.spin = 0; this.hide();
  }
  hide() { this.group.visible = false; }
  setFire(p) { this.tint = new THREE.Vector3(...p.edge); this.hot = new THREE.Vector3(...p.core); this.u.uTint.value.copy(this.tint); this.u.uHot.value.copy(this.hot); }
  // big：星座放大倍数。第四级的星座“比以往的庞大许多”，也更亮（1605、1733 章）| big: size factor; the level 4 constellation is far larger and brighter (ch. 1605, 1733)
  // p：0..1 画星座的进度；g：0..1 化成火流进双手的进度；l、r：左右掌心 | p: 0..1 drawing progress; g: 0..1 progress of turning into fire and flowing into the hands; l, r: left and right palms
  update(p, g, t, dt, body, yaw, l, r, big = 1) {
    if (p <= 0 || g >= 1) { this.hide(); return; } this.group.visible = true; this.spin += dt * (.16 + g * 1.4); this.group.position.copy(body); this.group.scale.setScalar(big); this.u.uTint.value.copy(this.tint).multiplyScalar(.55 + .45 * big); this.u.uHot.value.copy(this.hot).multiplyScalar(.55 + .45 * big); this.group.rotation.y = yaw + this.spin; this.group.updateMatrixWorld(true);
    const u = this.u; u.uT.value = t; u.uP.value = p; u.uG.value = g; u.uFlash.value = p > LINK_END ? Math.exp(-(p - LINK_END) * 26) : 0; u.uL.value.copy(l); this.group.worldToLocal(u.uL.value); u.uR.value.copy(r); this.group.worldToLocal(u.uR.value); if (u.uL.value.x < u.uR.value.x) { const s = u.uL.value.clone(); u.uL.value.copy(u.uR.value); u.uR.value.copy(s); }
  }
}
