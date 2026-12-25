import * as THREE from 'three';

// ---------- 公共片段：噪声、火焰色阶、光线准备 | Shared snippets: noise, fire color ramp, ray setup ----------
export const COMMON = /* glsl */`
precision highp float; precision highp sampler3D; precision highp sampler2D;
uniform sampler3D tNoise; uniform sampler2D tDepth; uniform vec2 uRes; uniform vec2 uNF;
uniform vec3 uCam; uniform vec3 uFwd; uniform vec3 uHalf; uniform vec3 uCtr; uniform float uTime; uniform float uQual;
in vec3 vP; out vec4 outColor;
vec4 N(vec3 p){ return texture(tNoise,p); }
// 赤红火焰：黑红 -> 赤红 -> 橙红 -> 白热 | Crimson fire: black-red -> crimson -> orange-red -> white-hot
vec3 fire(float t){
  t=max(t,0.);
  vec3 c=mix(vec3(.0),vec3(.26,.008,.004),smoothstep(.0,.20,t));
  c=mix(c,vec3(1.35,.052,.010),smoothstep(.16,.42,t));
  c=mix(c,vec3(3.3,.34,.028),smoothstep(.40,.68,t));
  c=mix(c,vec3(6.4,1.55,.20),smoothstep(.68,.96,t));
  c=mix(c,vec3(13.,6.8,2.3),smoothstep(.96,1.30,t));
  c=mix(c,vec3(20.,14.,7.),smoothstep(1.30,1.8,t));
  return c;
}
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
bool setupRay(out vec3 ro,out vec3 rd,out float t0,out float t1){
  ro=uCam; rd=normalize(vP-uCam);
  vec3 inv=1./rd; vec3 a=(uCtr-uHalf-ro)*inv, b=(uCtr+uHalf-ro)*inv;
  vec3 mn=min(a,b), mx=max(a,b);
  t0=max(max(mn.x,mn.y),max(mn.z,0.02)); t1=min(mx.x,min(mx.y,mx.z));
  float d=texture(tDepth,gl_FragCoord.xy/uRes).r;
  float z=uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));
  t1=min(t1,z/max(dot(rd,uFwd),1e-3));
  return t1>t0;
}
`;
const VERT = /* glsl */`
uniform vec3 uHalf; uniform vec3 uCtr; out vec3 vP;
void main(){ vP=position*uHalf+uCtr; gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.); }`;

// ---------- 光晕：闪光、星子辉光（加色，带软深度） | Glow: flash and star glow (additive, with soft depth) ----------
const GLOW = /* glsl */`
precision highp float; precision highp sampler2D;
uniform sampler2D tDepth; uniform vec2 uRes, uNF; uniform vec3 uColor; uniform float uK, uSoft, uRays, uSeed;
in vec2 vUv; in float vZ; out vec4 outColor;
void main(){
  vec2 q=vUv*2.-1.; float r=length(q); if(r>1.) discard;
  float d=texture(tDepth,gl_FragCoord.xy/uRes).r; float z=uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));
  float a=atan(q.y,q.x);
  float ray=1.+uRays*(.55*sin(a*7.+uSeed)*sin(a*3.-uSeed*2.)+.35*sin(a*17.+uSeed*3.));
  float g=(1.-r)*(1.-r)*(uK/(uK+r*r*max(ray,.2)));
  outColor=vec4(uColor*g*clamp((z-vZ)/uSoft+.5,0.,1.),0.);
}`;
const GLOWV = /* glsl */`
uniform float uSize; out vec2 vUv; out float vZ;
void main(){ vUv=uv; vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.); m.xy+=(uv*2.-1.)*uSize; vZ=-m.z; gl_Position=projectionMatrix*m; }`;

const BOX = new THREE.BoxGeometry(2, 2, 2), QUAD = new THREE.PlaneGeometry(2, 2);
const blend = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };

const _m = new THREE.Matrix4(), _f = new THREE.Vector3();
export class VolumeSet {
  constructor(noise) {
    this.scene = new THREE.Scene(); this.list = [];
    this.shared = { tNoise: { value: noise }, tDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2() }, uTime: { value: 0 }, uQual: { value: 1 } };
  }
  _vol(frag, extra) {
    const u = { ...this.shared, uCam: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector3() }, uHalf: { value: new THREE.Vector3(1, 1, 1) }, uCtr: { value: new THREE.Vector3() }, ...extra };
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: frag, uniforms: u, side: THREE.BackSide, ...blend });
    const m = new THREE.Mesh(BOX, mat); m.frustumCulled = false; m.visible = false; m.userData.vol = true;
    this.scene.add(m); this.list.push(m); return m;
  }
  vec3(x = 0, y = 0, z = 0) { return new THREE.Vector3(x, y, z); }
  glow(color, k = 0.03) {
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GLOWV, fragmentShader: GLOW, uniforms: { ...this.shared, uColor: { value: new THREE.Color(...color) }, uK: { value: k }, uSize: { value: 1 }, uSoft: { value: 0.4 }, uRays: { value: 0 }, uSeed: { value: 0 } }, ...blend });
    const m = new THREE.Mesh(QUAD, mat); m.frustumCulled = false; m.visible = false; this.scene.add(m); return m;
  }
  prepare(cam, depthTex, w, h, time, qual) {
    const s = this.shared; s.tDepth.value = depthTex; s.uRes.value.set(w, h); s.uNF.value.set(cam.near, cam.far); s.uTime.value = time; s.uQual.value = qual;
    cam.getWorldDirection(_f); this.any = false;
    for (const m of this.list) {
      if (!m.visible) continue; this.any = true;
      m.updateMatrixWorld(true); _m.copy(m.matrixWorld).invert(); const u = m.material.uniforms;
      u.uCam.value.copy(cam.position).applyMatrix4(_m); u.uFwd.value.copy(_f).transformDirection(_m);
      m.renderOrder = -m.position.distanceTo(cam.position);
    }
  }
}
