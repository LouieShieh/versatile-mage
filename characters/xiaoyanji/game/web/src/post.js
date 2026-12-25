// 后期：抗锯齿画布、泛光 | Post: multisampled target and bloom.
import * as THREE from 'three';

const VS = 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.Camera(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad);
    const m = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: `precision highp float; varying vec2 v; uniform sampler2D t,b; uniform vec2 px; uniform float k; ${fs}`, uniforms: { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 0 }, ...u }, depthTest: false, depthWrite: false });
    this.bright = m('void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(float(i%2)*2.-1.,float(i/2)*2.-1.)*px; vec3 q=clamp(texture2D(t,v+o).rgb,0.,1.2); c+=max(q-.84,0.)/.16*.25; } gl_FragColor=vec4(c,1.); }');
    this.down = m('void main(){ vec3 c=texture2D(t,v).rgb*4.; c+=texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+vec2(px.x,-px.y)).rgb+texture2D(t,v+vec2(-px.x,px.y)).rgb; gl_FragColor=vec4(c/8.,1.); }');
    this.up = m('void main(){ vec3 c=vec3(0.); for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) c+=texture2D(b,v+vec2(i,j)*px).rgb*(i==0?2.:1.)*(j==0?2.:1.); gl_FragColor=vec4(texture2D(t,v).rgb*.55+c/16.*k,1.); }');
    this.out = m('void main(){ vec3 c=clamp(texture2D(t,v).rgb,0.,1.); vec3 g=clamp(texture2D(b,v).rgb*k,0.,1.); c=1.-(1.-c)*(1.-g); vec2 q=v-.5; c*=1.-dot(q,q)*.34; gl_FragColor=vec4(c,1.); }');
  }
  size(w, h, ms) {
    this.dispose(); const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }; this.rt = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: ms }); this.L = []; this.U = []; let a = w >> 1, b = h >> 1;
    for (let i = 0; i < 6 && Math.min(a, b) > 6; i++) { this.L.push(new THREE.WebGLRenderTarget(a, b, o)); this.U.push(new THREE.WebGLRenderTarget(a, b, o)); a >>= 1; b >>= 1; }
  }
  dispose() { this.rt?.dispose(); this.L?.forEach((x) => x.dispose()); this.U?.forEach((x) => x.dispose()); }
  pass(m, t, b, dst, src, k = 0) { m.uniforms.t.value = t; m.uniforms.b.value = b; m.uniforms.k.value = k; m.uniforms.px.value.set(1 / src.width, 1 / src.height); this.quad.material = m; this.r.setRenderTarget(dst); this.r.render(this.sc, this.cam); }
  finish(k = .42) {
    const { L, U } = this; this.pass(this.bright, this.rt.texture, null, L[0], this.rt); for (let i = 1; i < L.length; i++) this.pass(this.down, L[i - 1].texture, null, L[i], L[i - 1]); let last = L[L.length - 1];
    for (let i = L.length - 2; i >= 0; i--) { this.pass(this.up, L[i].texture, last.texture, U[i], last, .92); last = U[i]; } this.pass(this.out, this.rt.texture, last.texture, null, last, k);
  }
}
