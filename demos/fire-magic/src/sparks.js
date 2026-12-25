import * as THREE from 'three';
// 火星：CPU 模拟，拖尾光条。kind 0 弹道火星（会弹地），1 飘升余烬 | Sparks: CPU-simulated light streaks. kind 0 = ballistic spark (bounces off the ground), 1 = rising ember
export class Sparks {
  constructor(max = 5000) {
    this.max = max; this.n = 0; this.cur = 0;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.d = new Float32Array(max * 4); // 剩余寿命、总寿命、大小、温度 | remaining life, total life, size, temperature
    this.k = new Uint8Array(max); this.drag = new Float32Array(max); this.g = new Float32Array(max);
    const g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position);
    this.aP = new THREE.InstancedBufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage); this.aV = new THREE.InstancedBufferAttribute(this.v, 3).setUsage(THREE.DynamicDrawUsage); this.aD = new THREE.InstancedBufferAttribute(this.d, 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iP', this.aP); g.setAttribute('iV', this.aV); g.setAttribute('iD', this.aD); g.instanceCount = max;
    this.u = { tDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2() }, uStreak: { value: 0.022 }, uEdge: { value: new THREE.Vector3(1, .118, .014) }, uCore: { value: new THREE.Vector3(1, .40, .075) } };
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: this.u, transparent: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: `in vec3 iP,iV; in vec4 iD; uniform float uStreak; uniform vec2 uRes; out vec2 q; out float T,vZ,fade;
      void main(){ q=position.xy; float L=iD.x/max(iD.y,1e-4); if(iD.x<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
        vec4 a=modelViewMatrix*vec4(iP,1.); vec3 v=(modelViewMatrix*vec4(iV,0.)).xyz; vZ=-a.z;
        vec2 dir=v.xy-a.xy/min(a.z,-.05)*v.z; float sp=length(dir); dir=sp>1e-4?dir/sp:vec2(0.,1.); 
        float px=1.3*vZ*2./(projectionMatrix[1][1]*uRes.y); float w=max(iD.z,px*.55); fade=min(1.,iD.z/(px*.55)); fade=mix(fade,1.,.45)*smoothstep(.25,1.5,vZ)*smoothstep(iD.z*90.,iD.z*260.,vZ+.25);
        float len=w+sp*uStreak; vec2 o=dir*q.y*len+vec2(-dir.y,dir.x)*q.x*w; a.xy+=o-dir*(len-w)*.6;
        T=iD.w*pow(L,.55); q.x*=1.; gl_Position=a.z>-.08?vec4(2.,2.,2.,1.):projectionMatrix*a; }`,
      fragmentShader: `precision highp float; uniform sampler2D tDepth; uniform vec2 uRes,uNF; uniform vec3 uEdge,uCore; in vec2 q; in float T,vZ,fade; out vec4 o;
      void main(){ float d=texture(tDepth,gl_FragCoord.xy/uRes).r; float z=uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); if(z<vZ-.03) discard;
        float a=exp(-q.x*q.x*3.2)*(1.-q.y*q.y); 
        vec3 c=mix(uEdge*1.6,mix(uEdge,uCore,.55)*7.,smoothstep(.2,.75,T)); c=mix(c,mix(uCore,vec3(1.,.9,.8),.25)*15.,smoothstep(.75,1.2,T));
        o=vec4(c*a*smoothstep(0.,.18,T)*fade,0.); }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh);
  }
  add(x, y, z, vx, vy, vz, life, size, temp, kind = 0, drag = 0.6, grav = 9.8) {
    const i = this.cur; this.cur = (this.cur + 1) % this.max; const a = i * 3, b = i * 4;
    this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.v[a] = vx; this.v[a + 1] = vy; this.v[a + 2] = vz;
    this.d[b] = life; this.d[b + 1] = life; this.d[b + 2] = size; this.d[b + 3] = temp; this.k[i] = kind; this.drag[i] = drag; this.g[i] = grav;
  }
  step(dt, t) {
    const { p, v, d, k } = this;
    for (let i = 0; i < this.max; i++) {
      const b = i * 4; if (d[b] <= 0) continue; d[b] -= dt; const a = i * 3; const f = Math.exp(-this.drag[i] * dt);
      v[a] *= f; v[a + 1] = v[a + 1] * f - this.g[i] * dt; v[a + 2] *= f;
      if (k[i] === 1) { const s = i * 1.7, w = 5.5 * dt; v[a] += Math.sin(p[a + 1] * 3.1 + t * 2.3 + s) * w; v[a + 2] += Math.cos(p[a + 1] * 2.7 + t * 1.9 + s * 1.3) * w; v[a + 1] += Math.sin(p[a] * 2.9 + t * 3.1 + s) * w * 0.6; }
      p[a] += v[a] * dt; p[a + 1] += v[a + 1] * dt; p[a + 2] += v[a + 2] * dt;
      if (p[a + 1] < 0.012) { p[a + 1] = 0.012; if (v[a + 1] < 0) { v[a + 1] *= -0.32; v[a] *= 0.55; v[a + 2] *= 0.55; } }
    }
    this.aP.needsUpdate = this.aV.needsUpdate = this.aD.needsUpdate = true;
  }
  prepare(cam, depth, w, h) { this.u.tDepth.value = depth; this.u.uRes.value.set(w, h); this.u.uNF.value.set(cam.near, cam.far); }
  clear() { this.d.fill(0); }
}
