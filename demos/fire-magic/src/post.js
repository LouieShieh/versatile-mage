import * as THREE from 'three';
const FS = `out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const H = `precision highp float; precision highp sampler2D; in vec2 vUv; out vec4 o;\n`;
const mk = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS, fragmentShader: H + frag, uniforms, depthTest: false, depthWrite: false, ...extra });

// 合成：场景 + 体积火焰（按深度放大，避免人物边缘漏光）+ 热浪与冲击波扭曲 | Composite: scene + volumetric fire (depth-aware upscaling, so light does not leak around the character) + heat haze and shockwave distortion
const COMPOSITE = `
uniform sampler2D tScene,tVol,tDepth; uniform vec2 uVolRes,uNF; uniform float uAspect,uTime; 
uniform vec4 uShock[3]; uniform vec4 uHaze[3];
float lin(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 uv=vUv; vec2 off=vec2(0.);
  for(int i=0;i<3;i++){ // 冲击波：一圈透明的折射环 | Shockwave: a transparent ring of refraction
    vec4 s=uShock[i]; if(s.w<=0.) continue; vec2 d=(uv-s.xy)*vec2(uAspect,1.); float r=length(d);
    float w=max(s.z*.16,.012); float x=(r-s.z)/w; off+=-normalize(d+1e-5)/vec2(uAspect,1.)*exp(-x*x)*s.w*x*1.6;
  }
  for(int i=0;i<3;i++){ // 热浪：火焰上方空气抖动 | Heat haze: air shimmering above the flames
    vec4 s=uHaze[i]; if(s.w<=0.) continue; vec2 d=(uv-s.xy)*vec2(uAspect,1.)/s.z; d.y=d.y*.62-.28; float m=exp(-dot(d,d)*2.2);
    vec2 q=(uv*vec2(uAspect,1.))/s.z*3.2; q.y-=uTime*2.6;
    off+=(vec2(vn(q),vn(q+17.3))-.5)*m*s.w;
  }
  uv=clamp(uv+off,vec2(.001),vec2(.999));
  vec3 c=texture(tScene,uv).rgb;
  float z=lin(texture(tDepth,uv).r);
  vec2 p=uv*uVolRes-.5, i=floor(p), f=p-i; vec4 v=vec4(0.); float ws=0.;
  for(int y=0;y<2;y++)for(int x=0;x<2;x++){
    vec2 t=(i+vec2(x,y)+.5)/uVolRes; float w=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y);
    w*=1./(.02+abs(lin(texture(tDepth,t).r)-z)/z); w+=1e-5; v+=texture(tVol,t)*w; ws+=w; }
  v/=ws;
  o=vec4(c*(1.-v.a)+v.rgb,1.);
}`;
const DOWN = `uniform sampler2D t; uniform vec2 px; uniform float uFirst;
vec3 s(vec2 d){ vec3 c=texture(t,vUv+d*px).rgb; return min(c,vec3(60.)); }
float k(vec3 c){ return mix(1.,1./(1.+max(c.r,max(c.g,c.b))*.35),uFirst); }
void main(){ vec3 a=s(vec2(-1,-1)),b=s(vec2(1,-1)),c=s(vec2(-1,1)),d=s(vec2(1,1)),e=s(vec2(0));
 float wa=k(a),wb=k(b),wc=k(c),wd=k(d),we=k(e)*4.; vec3 r=(a*wa+b*wb+c*wc+d*wd+e*we)/(wa+wb+wc+wd+we);
 if(uFirst>.5){ float l=max(r.r,max(r.g,r.b)); r*=smoothstep(.55,1.6,l); }
 o=vec4(r,1.); }`;
const UP = `uniform sampler2D t; uniform vec2 px; uniform float w;
void main(){ vec3 r=vec3(0.); 
 r+=texture(t,vUv+px*vec2(-1,-1)).rgb+texture(t,vUv+px*vec2(1,-1)).rgb+texture(t,vUv+px*vec2(-1,1)).rgb+texture(t,vUv+px*vec2(1,1)).rgb;
 r+=2.*(texture(t,vUv+px*vec2(-1,0)).rgb+texture(t,vUv+px*vec2(1,0)).rgb+texture(t,vUv+px*vec2(0,1)).rgb+texture(t,vUv+px*vec2(0,-1)).rgb)+4.*texture(t,vUv).rgb;
 o=vec4(r/16.*w,1.); }`;
const FINAL = `uniform sampler2D t,tB; uniform vec2 px; uniform float uFlash,uCA,uTime,uBloom,uAspect,uFade,uExp; uniform vec3 uTint;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
float L(vec3 c){ return dot(aces(c),vec3(.3,.59,.11)); }
vec3 fx(vec2 uv){ // FXAA（精简版） | FXAA (compact version)
  vec3 m=texture(t,uv).rgb; float M=L(m);
  float a=L(texture(t,uv+px*vec2(-1,-1)).rgb),b=L(texture(t,uv+px*vec2(1,-1)).rgb),c=L(texture(t,uv+px*vec2(-1,1)).rgb),d=L(texture(t,uv+px*vec2(1,1)).rgb);
  float mn=min(M,min(min(a,b),min(c,d))),mx=max(M,max(max(a,b),max(c,d))); if(mx-mn<max(.03,mx*.11)) return m;
  vec2 dir=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); float rm=1./(min(abs(dir.x),abs(dir.y))+max((a+b+c+d)*.03125,.0078));
  dir=clamp(dir*rm,-8.,8.)*px;
  vec3 A=.5*(texture(t,uv+dir*(1./3.-.5)).rgb+texture(t,uv+dir*(2./3.-.5)).rgb);
  vec3 B=A*.5+.25*(texture(t,uv-dir*.5).rgb+texture(t,uv+dir*.5).rgb); float l=L(B); return (l<mn||l>mx)?A:B; }
void main(){
  vec2 q=vUv-.5; vec3 c=fx(vUv);
  if(uCA>.0005){ c.r=texture(t,vUv+q*uCA).r; c.b=texture(t,vUv-q*uCA).b; }
  c+=texture(tB,vUv).rgb*uBloom;
  c*=1.+uFlash*1.2; c+=uTint*.55*uFlash;
  c*=1.08*uExp; vec3 x=aces(c);
  float l=dot(x,vec3(.3,.59,.11)); x=mix(vec3(l),x,1.06);
  x*=1.-dot(q*vec2(uAspect*.62,1.),q*vec2(uAspect*.62,1.))*.72;
  x=mix(x*12.92,1.055*pow(max(x,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,x));
  float n=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453); x+=(n-.5)*.014;
  o=vec4(x*uFade,1.);
}`;

export class Pipeline {
  constructor(renderer) {
    this.r = renderer; this.quadScene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.quadScene.add(this.quad);
    const opt = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
    this.opt = opt;
    this.rtScene = new THREE.WebGLRenderTarget(4, 4, { ...opt, depthBuffer: true });
    this.rtScene.depthTexture = new THREE.DepthTexture(4, 4); this.rtScene.depthTexture.type = THREE.UnsignedIntType;
    this.rtScene.depthTexture.minFilter = this.rtScene.depthTexture.magFilter = THREE.NearestFilter;
    this.rtVol = new THREE.WebGLRenderTarget(4, 4, opt); this.rtComp = new THREE.WebGLRenderTarget(4, 4, opt);
    this.mips = Array.from({ length: 6 }, () => new THREE.WebGLRenderTarget(4, 4, opt));
    const v2 = () => new THREE.Vector2();
    this.shock = [0, 1, 2].map(() => new THREE.Vector4()); this.haze = [0, 1, 2].map(() => new THREE.Vector4());
    this.mComp = mk(COMPOSITE, { tScene: { value: this.rtScene.texture }, tVol: { value: this.rtVol.texture }, tDepth: { value: this.rtScene.depthTexture }, uVolRes: { value: v2() }, uNF: { value: v2() }, uAspect: { value: 1 }, uTime: { value: 0 }, uShock: { value: this.shock }, uHaze: { value: this.haze } });
    this.mDown = mk(DOWN, { t: { value: null }, px: { value: v2() }, uFirst: { value: 0 } });
    this.mUp = mk(UP, { t: { value: null }, px: { value: v2() }, w: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.mFinal = mk(FINAL, { t: { value: this.rtComp.texture }, tB: { value: this.mips[0].texture }, px: { value: v2() }, uFlash: { value: 0 }, uCA: { value: 0 }, uTime: { value: 0 }, uBloom: { value: 0.075 }, uAspect: { value: 1 }, uFade: { value: 1 }, uExp: { value: 1 }, uTint: { value: new THREE.Vector3(1, .155, .055) } });
    this.black = new THREE.Color(0, 0, 0); this.volScale = 0.5; this.qual = 1;
  }
  resize(w, h) {
    this.w = w = Math.max(8, Math.round(w)); this.h = h = Math.max(8, Math.round(h));
    this.rtScene.setSize(w, h); this.rtComp.setSize(w, h);
    this.vw = Math.ceil(w * this.volScale); this.vh = Math.ceil(h * this.volScale); this.rtVol.setSize(this.vw, this.vh);
    let a = w, b = h; for (const m of this.mips) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); m.setSize(a, b); }
    this.mComp.uniforms.uVolRes.value.set(this.vw, this.vh); this.mFinal.uniforms.px.value.set(1 / w, 1 / h);
    this.mComp.uniforms.uAspect.value = this.mFinal.uniforms.uAspect.value = w / h;
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.quadScene, this.cam); }
  render(scene, vols, sparks, fire, cam, time, fx) {
    const r = this.r; r.autoClear = true; r.setClearColor(this.black, 0);
    r.setRenderTarget(this.rtScene); r.render(scene, cam);
    vols.prepare(cam, this.rtScene.depthTexture, this.vw, this.vh, time, this.qual);
    r.setRenderTarget(this.rtVol); r.render(vols.scene, cam);
    r.autoClear = false; if (fire.mass.n) { fire.mass.prepare(this.rtScene.depthTexture, this.vw, this.vh); r.render(fire.mass.scene, cam); }
    const c = this.mComp.uniforms; c.uNF.value.set(cam.near, cam.far); c.uTime.value = time;
    this.pass(this.mComp, this.rtComp);
    if (fire.near.n) { fire.near.prepare(this.rtScene.depthTexture, this.w, this.h); r.setRenderTarget(this.rtComp); r.render(fire.near.scene, cam); } // 近处的火用全分辨率 | Fire near the camera at full resolution
    r.autoClear = false; sparks.prepare(cam, this.rtScene.depthTexture, this.w, this.h); r.setRenderTarget(this.rtComp); r.render(sparks.scene, cam);
    const d = this.mDown.uniforms; let src = this.rtComp;
    for (let i = 0; i < this.mips.length; i++) { d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.uFirst.value = i === 0 ? 1 : 0; this.pass(this.mDown, this.mips[i]); src = this.mips[i]; }
    const u = this.mUp.uniforms, W = [1, 1, 0.95, 0.85, 0.75];
    for (let i = this.mips.length - 1; i > 0; i--) { u.t.value = this.mips[i].texture; u.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); u.w.value = W[i - 1]; this.pass(this.mUp, this.mips[i - 1]); }
    const f = this.mFinal.uniforms; f.uTime.value = time; f.uFlash.value = fx.flash; f.uCA.value = fx.ca; f.uFade.value = fx.fade ?? 1; f.uExp.value = fx.exp ?? 1; if (fx.tint) f.uTint.value.set(...fx.tint);
    this.pass(this.mFinal, null); r.autoClear = true;
  }
}
