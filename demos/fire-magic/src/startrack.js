import * as THREE from 'three';
// 七颗火系星子：先乱窜，再一颗颗被按住、连成一条赤红星轨，最后绕身一圈收进掌心 | Seven fire stars: they dart around, are pinned down one by one and linked into a crimson star track, then circle the body once and are drawn into the palm
const SEG = 180, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (x) => Math.min(1, Math.max(0, x)), sm = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
export class StarTrack {
  constructor(scene) {
    const g = new THREE.BufferGeometry(); const n = SEG + 1; this.pos = new Float32Array(n * 6); this.tan = new Float32Array(n * 6); this.dat = new Float32Array(n * 6); const idx = [];
    for (let i = 0; i < SEG; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('tan', new THREE.BufferAttribute(this.tan, 3)); g.setAttribute('dat', new THREE.BufferAttribute(this.dat, 3));
    const common = { glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...common, uniforms: { uT: { value: 0 } },
      vertexShader: `in vec3 tan; in vec3 dat; out vec3 vD; void main(){ vec4 w=modelMatrix*vec4(position,1.); vec3 v=normalize(cameraPosition-w.xyz); vec3 s=normalize(cross(tan,v)+1e-5); w.xyz+=s*dat.x*dat.y; vD=dat; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `precision highp float; in vec3 vD; out vec4 o; uniform float uT; void main(){ float x=vD.x; float u=vD.z; float a=exp(-x*x*130.)*1.7+exp(-x*x*6.)*.20; float p=.72+.28*sin(u*46.-uT*17.); 
        vec3 c=mix(vec3(2.4,.09,.03),vec3(7.,1.5,.5),exp(-x*x*420.)); float ed=1.-smoothstep(.75,1.,abs(x)); o=vec4(c*a*p*ed*step(1e-4,vD.y),0.); }` }));
    this.mesh.frustumCulled = false; scene.add(this.mesh);
    // 星子 | Stars
    const q = new THREE.InstancedBufferGeometry(); const pl = new THREE.PlaneGeometry(2, 2); q.index = pl.index; q.setAttribute('position', pl.attributes.position); this.sp = new Float32Array(7 * 4); this.sa = new THREE.InstancedBufferAttribute(this.sp, 4); this.sf = new Float32Array(7); this.sfa = new THREE.InstancedBufferAttribute(this.sf, 1); q.setAttribute('iS', this.sa); q.setAttribute('iF', this.sfa); q.instanceCount = 7;
    this.stars = new THREE.Mesh(q, new THREE.ShaderMaterial({ ...common,
      vertexShader: `in vec4 iS; in float iF; out vec2 q; out float f; void main(){ q=position.xy; f=iF; vec4 m=viewMatrix*vec4(iS.xyz,1.); m.xy+=position.xy*iS.w; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `precision highp float; in vec2 q; in float f; out vec4 o; void main(){ float r=length(q); if(r>1.) discard; float k=(1.-r)*(1.-r); vec2 a=abs(q); float cr=exp(-a.x*34.)*exp(-a.y*3.6)+exp(-a.y*34.)*exp(-a.x*3.6);
        vec3 c=vec3(3.,.16,.05)*k*(.05/(.05+r*r))*.8+vec3(12.,6.,3.)*exp(-r*r*300.)+vec3(5.,.6,.2)*cr*f*k; o=vec4(c,0.); }` }));
    this.stars.frustumCulled = false; scene.add(this.stars); this.hide(); this.P = Array.from({ length: SEG + 1 }, () => V()); this.seed = 0;
  }
  hide() { this.mesh.visible = this.stars.visible = false; }
  // u: 0..1 释放进度；locks: 已锁定星数（小数）；palm: 掌心世界坐标 | u: 0..1 cast progress; locks: number of stars locked (fractional); palm: palm position in world space
  static lockAt(i) { return 0.07 + i * 0.092; } // 第 i 颗被按住的时刻 | The moment star i is pinned down
  static CONV = 0.72; // 开始收拢 | Starts to converge
  // fp：第一人称时七颗星子在眼前从左到右一颗颗连起来，不绕到身后去 | fp: in first person the seven stars link up from left to right before the eyes instead of circling behind
  update(u, t, body, yaw, palm, dt, fp = false) {
    if (u <= 0 || u >= 1.12) { this.hide(); return; }
    this.mesh.visible = this.stars.visible = true; this.mesh.material.uniforms.uT.value = t;
    const conv = cl((u - StarTrack.CONV) / (1 - StarTrack.CONV)); if (u < .02) this.spin = 0; this.spin = (this.spin ?? 0) + dt * (fp ? 7 * conv * conv : 1.1 + 15 * conv * conv + (u > .62 ? 2.5 : 0));
    const base = -yaw + Math.PI * .5 + this.spin; const tight = 1 - .45 * sm(conv);
    const path = (s, o) => { // s 0..1 绕身上升的星轨，1..1.35 滑进掌心 | s 0..1 is the star track rising around the body, 1..1.35 slides into the palm
      const w = Math.min(s, 1); const a = fp ? base + (w - .5) * 1.75 : base + w * Math.PI * 2 * 1.12; const r = (.86 - .16 * w) * (fp ? 1.32 : 1) * tight; const tilt = Math.sin(a + yaw + .6) * .13;
      o.set(body.x + Math.cos(a) * r, body.y + (fp ? 1.44 + w * .36 + Math.sin(w * 6.9 + .4) * .13 : .62 + w * .72 + tilt) + sm(conv) * .12, body.z + Math.sin(a) * r);
      const j = sm(cl((s - .72) / .63)); if (j > 0) o.lerp(palm, conv > 0 ? j * sm(Math.min(1, conv * 2.2)) : 0); return o;
    };
    const lock = (i) => cl((u - StarTrack.lockAt(i)) / .05); let drawn = 0; // 已连到第几段 | How many segments are linked so far
    for (let i = 1; i < 7; i++) drawn = Math.max(drawn, u > StarTrack.lockAt(i - 1) ? (i - 1 + cl((u - StarTrack.lockAt(i - 1) - .02) / .072)) / 6 : 0);
    const s0 = conv * 1.35, s1 = Math.min(1.35, drawn + (conv > 0 ? sm(conv * 2.5) * .35 : 0));
    for (let i = 0; i <= SEG; i++) path(s0 + (s1 - s0) * i / SEG, this.P[i]);
    const w0 = .046 + .040 * conv; const T = V();
    for (let i = 0; i <= SEG; i++) {
      const p = this.P[i]; T.copy(this.P[Math.min(SEG, i + 1)]).sub(this.P[Math.max(0, i - 1)]); const L = T.length(); if (L > 1e-6) T.divideScalar(L); const f = i / SEG; const w = drawn > .003 ? w0 * Math.min(1, f * 14) * Math.min(1, (1 - f) * 14 + .3) * (1 - .4 * conv) : 0;
      for (let e = 0; e < 2; e++) { const k = (i * 2 + e) * 3; this.pos[k] = p.x; this.pos[k + 1] = p.y; this.pos[k + 2] = p.z; this.tan[k] = T.x; this.tan[k + 1] = T.y; this.tan[k + 2] = T.z; this.dat[k] = e ? 1 : -1; this.dat[k + 1] = w; this.dat[k + 2] = s0 + (s1 - s0) * f; }
    }
    for (const n of ['position', 'tan', 'dat']) this.mesh.geometry.attributes[n].needsUpdate = true;
    const o = V(), appear = sm(u / .06);
    for (let i = 0; i < 7; i++) {
      const s = i / 6; const L = lock(i); path(Math.min(1.35, Math.max(s, s0 + (1.35 - s0) * s * .0 + (conv > 0 ? s0 * .999 : 0))), o); const j = 1 - sm(L); const q = this.seed + i * 13.7; // 没锁住之前横冲直撞 | Darts around wildly until locked
      const amp = .34 * j; o.x += Math.sin(t * 7.3 + q) * amp + Math.sin(t * 17.1 + q * 2.1) * amp * .5; o.y += Math.sin(t * 8.9 + q * 1.7) * amp + Math.sin(t * 21.7 + q) * amp * .4; o.z += Math.cos(t * 6.7 + q * 1.3) * amp + Math.sin(t * 19.3 + q * .7) * amp * .5;
      const fl = L > 0 ? Math.exp(-(u - StarTrack.lockAt(i)) * 22) : 0; const k = i * 4; this.sp[k] = o.x; this.sp[k + 1] = o.y; this.sp[k + 2] = o.z; this.sp[k + 3] = appear * (.085 + .11 * fl + .02 * Math.sin(t * 31 + q)) * (1 - .5 * conv); this.sf[i] = fl;
    }
    this.sa.needsUpdate = this.sfa.needsUpdate = true;
  }
}
