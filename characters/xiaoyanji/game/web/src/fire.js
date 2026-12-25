// 卡通火焰：火形来自仓库里模拟出来的火焰贴图，颜色压成几个色块，和人物画风一致。
// Toon fire: shapes come from the simulated flame sheet in this repository, colours are posterised to match her style.
import * as THREE from 'three';
import torch from '../../../../../demos/fire-magic/src/assets/torch_i.webp';

const MAX = 400, FL = 12;
const VS = /* glsl */`
attribute vec4 iA, iB, iC; varying vec2 vUv; varying vec4 vC; varying float vF;
void main(){ vec3 P=iA.xyz, ax=iB.xyz, v=normalize(cameraPosition-P); vec3 r=normalize(cross(ax,v)); vUv=vec2(position.x*.5+.5,position.y*.5+.5); vC=iC; vF=iC.x; vec3 w=P+r*position.x*.5*iA.w*iC.w+ax*(vUv.y-.04)*iB.w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const FS = /* glsl */`
uniform sampler2D tex; uniform float uT, uK; uniform vec3 uC; varying vec2 vUv; varying vec4 vC; varying float vF;
float s(float f){ f=mod(f,64.); vec2 c=vec2(mod(f,8.),floor(f/8.)); vec2 u=clamp(vUv,.01,.99); return texture2D(tex,(c+vec2(u.x,1.-u.y))/8.).r; }
void main(){ float f=floor(vF), v=mix(s(f),s(f+1.),fract(vF)); v*=smoothstep(.0,.20,vUv.y-abs(vUv.x-.5)*.30); float e=vC.z; v=max(0.,v-e)/(1.-e*.6); float w=fwidth(v)*.9+.012;
  float T=uT+uK*e; float a=smoothstep(T-w,T+w,v)*vC.y; if(a<.004) discard; gl_FragColor=vec4(uC*a,a); }`;
// 分四层画：先把所有火的外焰画完，再画里面更亮的，叠在一起就是一整团火（第三个数：火快熄时这层颜色消失得多快） | Four passes: every outer flame first, then the brighter cores, so overlapping sprites merge into one fire (third number: how fast a colour dies out as the flame burns away)
const LAYERS = [[.045, [.87, .15, .10], 0], [.15, [1, .40, .11], .5], [.33, [1, .68, .20], 1.6], [.62, [1, .94, .66], 3.2]];
export class Fire {
  constructor() {
    const g = this.g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); this.buf = new Float32Array(MAX * FL); this.ib = new THREE.InstancedInterleavedBuffer(this.buf, FL, 1).setUsage(THREE.DynamicDrawUsage);
    ['iA', 'iB', 'iC'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.ib, 4, i * 4))); g.instanceCount = 0;
    this.tex = { value: null }; this.mesh = new THREE.Group(); LAYERS.forEach(([t, c, k], i) => { const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { tex: this.tex, uT: { value: t }, uK: { value: k }, uC: { value: new THREE.Vector3(...c) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 20 + i; this.mesh.add(m); }); this.list = [];
  }
  async load() { const t = await new THREE.TextureLoader().loadAsync(torch); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; this.tex.value = t; }
  begin() { this.list.length = 0; }
  // 位置, 宽, 高, 朝向, 第几帧, 不透明度, 熄灭程度 | position, width, height, axis, frame, opacity, erosion
  push(p, w, h, ax, frame, alpha = 1, erode = 0, flip = 1) { if (this.list.length < MAX && alpha > .004) this.list.push([p.x, p.y, p.z, w, ax.x, ax.y, ax.z, h, frame, alpha, erode, flip]); }
  end(cam) { const c = cam.position; this.list.sort((a, b) => ((b[0] - c.x) ** 2 + (b[1] - c.y) ** 2 + (b[2] - c.z) ** 2) - ((a[0] - c.x) ** 2 + (a[1] - c.y) ** 2 + (a[2] - c.z) ** 2)); this.list.forEach((x, i) => this.buf.set(x, i * FL)); this.g.instanceCount = this.list.length; this.mesh.visible = this.list.length > 0; this.ib.needsUpdate = true; }
}
