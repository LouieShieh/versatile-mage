import * as THREE from 'three';
import { GLSL_FIRE, FIRES } from './palette.js';

// 火焰片：每一片都是会动的真实火焰贴图，几千片前后叠在一起就是一片火海。
// Fire sprites: each one is an animated texture of simulated fire; thousands layered front to back make a sea of fire.
const VS = /* glsl */`
in vec4 iA, iB, iC, iD; uniform vec3 uCam, uUp; uniform float uFar, uNear;
out vec2 vUv; out float vZ; flat out vec4 vC; flat out vec4 vD; flat out vec2 vWH; out float vFog;
void main(){
  vec3 P=iA.xyz, V=uCam-P; float dist=length(V); V/=dist; vec3 ax=iB.xyz;
  // 顺着火的轴线看过去时，改成面向镜头，免得火变成一条线 | When looking along the axis of a flame, turn it to face the camera so it does not collapse into a line
  float s=dot(V,ax); vec3 side=uUp-V*dot(uUp,V); ax=normalize(mix(ax,normalize(side+1e-4),smoothstep(.50,.92,abs(s))));
  vec3 r=normalize(cross(ax,V)); vUv=vec2(position.x*.5*iD.x+.5,position.y*.5+.5);
  vec3 w=P+r*position.x*.5*iA.w+ax*(vUv.y-iD.z)*iB.w;
  vec4 m=viewMatrix*vec4(w,1.); vZ=-m.z; vC=iC; vD=iD; vWH=vec2(iA.w,iB.w); vFog=exp(-dist*uFar)*smoothstep(.12,uNear+.10*iA.w,dist); gl_Position=projectionMatrix*m; }`;
const FS = /* glsl */`
precision highp float; precision highp sampler2DArray; precision highp sampler2D;
precision highp sampler3D; uniform sampler3D tNoise; uniform float uTime; uniform sampler2DArray tFire, tMove; uniform sampler2D tDepth; uniform vec2 uRes, uNF; uniform float uGain; uniform vec3 uSoot, uDust;
in vec2 vUv; in float vZ, vFog; flat in vec4 vC, vD; flat in vec2 vWH; out vec4 o;
${GLSL_FIRE}
void main(){
  float bk=floor(vC.x/64.), fr=vC.x-bk*64., f0=min(floor(fr),63.), f=fr-f0, f1=bk>2.5?min(f0+1.,63.):mod(f0+1.,64.); f0+=bk*64.; f1+=bk*64.;
  // 两帧之间按模拟出的流动方向推着像素走，慢放时也不会重影 | Between two frames, pixels are pushed along the simulated flow, so slow motion shows no ghosting
  // 大片火焰补上几十厘米大小的细节：按真实尺寸扭动，火越高大细节越多 | Large flames get extra detail a few tens of centimetres in size, twisted at real-world scale, so bigger flames show more of it
  float big=smoothstep(1.2,5.,vWH.x); vec2 uv=vUv; float dt=1.; if(big>0.){ vec3 np=vec3(vUv*vWH*.16,vC.x*.004); np.y-=uTime*.62; vec4 n=texture(tNoise,np), n2=texture(tNoise,np*2.7+.3); uv+=((n.rb-.5)*1.5+(n2.rb-.5)*.7)*big*vec2(.52/vWH.x,.75/vWH.y)*smoothstep(0.,.35,vUv.y); dt=1.+big*((n.g-.37)*.9+(n2.g-.37)*.8); }
  vec2 mv=(texture(tMove,vec3(uv,f0)).rg-.5)*.30; mv.x*=1.; vec2 a=texture(tFire,vec3(uv-mv*f,f0)).rg, b=texture(tFire,vec3(uv+mv*(1.-f),f1)).rg; vec2 s=mix(a,b,f);
  // 边缘不是直接变淡，而是像真火一样被“啃”掉，所以看不出贴图的方框 | Edges are not just faded but eaten away like real fire, so the texture rectangle never shows
  float ed=1.; if(bk>.5&&bk<1.5) ed=smoothstep(0.,.20+.34*vUv.y,.5-abs(vUv.x-.5)+(s.g-.5)*.06); if(bk<2.5) ed*=smoothstep(-.015,.15,vUv.y); else { vec4 q=texture(tNoise,vec3(vUv*.9,vWH.x*.37+vD.x)); ed*=smoothstep(0.,.20,.49-length(vUv-.5)+(q.g-.40)*.30); } ed*=1.-smoothstep(.86,1.,vUv.y);
  float e=1.-(1.-vD.y)*ed; float I=pow(max(s.r-e,0.)/max(1.-e*.72,.2),2.2); I*=max(dt,.25); float A=s.g*smoothstep(0.,.55,1.-e); if(vC.y>0.) A*=mix(.22,1.,smoothstep(.02,.34,s.r)); if(bk>2.5) A*=mix(1.,smoothstep(.12,.62,vUv.y),smoothstep(12.,30.,fr)); // 火球冷下来以后，烟只留在上半截，不挡地上的火 | Once the fireball cools, smoke stays in the upper half and does not veil the fire on the ground
 
  float head=0.; if(vC.w>0.){ vec2 q=vec2((vUv.x-.5)*vWH.x,(vUv.y-.15)*vWH.y)/(vWH.x*.5); head=exp(-dot(q,q)*9.)*vC.w; }   // 火滴的头：一团亮火 | Head of a falling drop: a bright ball of fire
  float d=texture(tDepth,gl_FragCoord.xy/uRes).r; float z=uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); float soft=clamp((z-vZ)/max(.04,min(vWH.x*.10,1.2))+.35,0.,1.);
  float k=soft*vFog; vec3 c=fireCol((I*vC.y+head)*uGain)*k; A=min(1.,A*vC.z+head*.5)*k;
  o=vec4(c+mix(uSoot,uDust,vD.w)*A,A); if(max(A,max(c.r,c.g))<.002) discard; }`;
const FL = 16;
export class FireSprites {
  constructor(max, fire, noise) {
    this.max = max; this.n = 0; this.tmp = new Float32Array(max * FL); this.buf = new Float32Array(max * FL); this.key = new Uint32Array(max); this.cam = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.frus = new THREE.Frustum(); this.sph = new THREE.Sphere(); this.pm = new THREE.Matrix4();
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); this.ib = new THREE.InstancedInterleavedBuffer(this.buf, FL, 1).setUsage(THREE.DynamicDrawUsage);
    ['iA', 'iB', 'iC', 'iD'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.ib, 4, i * 4))); g.instanceCount = 0; this.g = g;
    const v3 = (a) => ({ value: new THREE.Vector3(...a) });
    this.u = { ...fire, tNoise: { value: noise }, uTime: { value: 0 }, tDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2() }, uCam: v3([0, 0, 0]), uUp: v3([0, 1, 0]), uEdge: v3(FIRES[0].edge), uCore: v3(FIRES[0].core), uSoot: v3([.020, .009, .007]), uDust: v3([.15, .050, .024]), uGain: { value: 4.6 }, uFar: { value: .0032 }, uNear: { value: .55 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh);
  }
  setFire(p) { this.u.uEdge.value.set(...p.edge); this.u.uCore.value.set(...p.core); this.u.uDust.value.set(...p.light.map((x) => x * .135 + .014)); } // 尘烟被火映成火的颜色 | Smoke picks up the colour of the fire
  // 每帧先 begin，再逐片 push，最后 end 排序上传 | Each frame: begin, push every sprite, then end sorts and uploads
  begin(cam) { this.n = 0; this.cam.copy(cam.position); cam.getWorldDirection(this.dir); this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.frus.setFromProjectionMatrix(this.pm); this.u.uCam.value.copy(cam.position); this.u.uUp.value.set(0, 1, 0).applyQuaternion(cam.quaternion); this.u.uNF.value.set(cam.near, cam.far); }
  // book 哪种火；frame 第几帧；gain 亮度；alpha 遮光；head 火滴头；anchor 0=底部在此点 .5=中心在此点；erode 熄灭程度；dust 1=尘土色
  // book: which fire; frame: frame number; gain: brightness; alpha: opacity; head: drop head; anchor: 0 = base sits here, .5 = centred here; erode: how far it has died out; dust: 1 = dust-coloured
  push(x, y, z, w, h, book, frame, gain, alpha = 1, ax = 0, ay = 1, az = 0, head = 0, flip = 1, erode = 0, anchor = 0, dust = 0) {
    if (this.n >= this.max || gain <= 0 && alpha <= 0) return; const o = (.5 - anchor) * h; this.sph.center.set(x + ax * o, y + ay * o, z + az * o); this.sph.radius = Math.max(w, h) * .62; if (!this.frus.intersectsSphere(this.sph)) return;
    const c = this.cam, d = this.dir; const depth = (this.sph.center.x - c.x) * d.x + (this.sph.center.y - c.y) * d.y + (this.sph.center.z - c.z) * d.z; const i = this.n++, t = this.tmp, b = i * FL;
    t[b] = x; t[b + 1] = y; t[b + 2] = z; t[b + 3] = w; t[b + 4] = ax; t[b + 5] = ay; t[b + 6] = az; t[b + 7] = h; t[b + 8] = book * 64 + (book === 3 ? Math.min(63, frame) : ((frame % 64) + 64) % 64); t[b + 9] = gain; t[b + 10] = alpha; t[b + 11] = head; t[b + 12] = flip; t[b + 13] = erode; t[b + 14] = anchor; t[b + 15] = dust;
    this.key[i] = ((262143 - Math.min(262143, Math.max(0, (depth + 60) * 320))) << 13 | i) >>> 0; // 远的先画 | Far ones are drawn first
  }
  end() {
    const n = this.n; this.mesh.visible = n > 0; this.g.instanceCount = n; if (!n) return; const k = this.key.subarray(0, n); k.sort(); const { tmp, buf } = this;
    for (let i = 0; i < n; i++) { const a = (k[i] & 8191) * FL, b = i * FL; for (let j = 0; j < FL; j++) buf[b + j] = tmp[a + j]; } this.ib.clearUpdateRanges(); this.ib.addUpdateRange(0, n * FL); this.ib.needsUpdate = true;
  }
  prepare(depth, w, h) { this.u.tDepth.value = depth; this.u.uRes.value.set(w, h); }
}
// 两层火：离镜头近的画在全分辨率上，远处成片的画在半分辨率上，既清楚又省显卡。
// Two layers of fire: sprites near the camera are drawn at full resolution, distant masses at half resolution. Sharp where it matters, light on the GPU.
export class FireLayers {
  constructor(fire, noise) { this.mass = new FireSprites(8000, fire, noise); this.near = new FireSprites(1400, fire, noise); this.nearD = 16; this.c = new THREE.Vector3(); }
  setFire(p) { this.mass.setFire(p); this.near.setFire(p); }
  // near：离镜头多近开始变淡；第一人称手上的火就在眼前，要调小 | near: how close to the camera sprites start to fade; smaller in first person, where the fire in hand is right before the eyes
  begin(cam, t = 0, near = .55) { this.mass.u.uNear.value = this.near.u.uNear.value = near; this.mass.begin(cam); this.near.begin(cam); this.mass.u.uTime.value = this.near.u.uTime.value = t; this.c.copy(cam.position); }
  push(x, y, z, w, h, ...r) { const c = this.c, d = Math.hypot(x - c.x, y - c.y, z - c.z); (d < this.nearD ? this.near : this.mass).push(x, y, z, w, h, ...r); }
  end() { this.mass.end(); this.near.end(); }
}
