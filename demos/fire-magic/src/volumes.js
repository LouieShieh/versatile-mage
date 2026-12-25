import * as THREE from 'three';

// ---------- 公共片段：噪声、火焰色阶、光线准备 | Shared snippets: noise, fire color ramp, ray setup ----------
const COMMON = /* glsl */`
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

// ---------- 爆炸：中心火球 + 一圈圈火浪 + 地面余火 + 烟 | Explosion: central fireball + rings of fire + lingering ground fire + smoke ----------
const EXPLOSION = COMMON + /* glsl */`
uniform float uT, uCore, uOuter, uAir, uH, uSeed;
float gSh=1.; // 烟团表面的明暗 | Light and shade on the smoke surface
// 返回 x=密度 y=温度 z=烟 ; bound>0 表示离任何形体至少还有这么远 | Returns x=density y=temperature z=smoke; bound>0 means at least this far from any shape
vec3 field(vec3 p,out float bound){
  bound=1e3; vec3 res=vec3(0.); float t=uT; float S=uOuter/3.;
  vec3 so=vec3(uSeed*.37,uSeed*.71,uSeed*.13);
  // --- 中心火球，随后翻滚上升成烟团 | Central fireball, which then rolls upward into a smoke cloud ---
  {
    float grow=1.-exp(-t*15.);
    float R=uCore*(.30+.86*grow)*(1.+.36*min(t,2.6));
    float rise=(1.35*(1.-exp(-1.7*t))+.50*t)*S*mix(1.,.45,uAir);
    vec3 q=p-vec3(0.,rise+uCore*.22*(1.-uAir),0.);
    float cap=smoothstep(.15,1.1,t);
    q.y*=mix(1.05,.90,cap); q.xz*=1.+cap*.32*smoothstep(.2,-1.,q.y/R);   // 下部收窄，像被热气托起来 | Narrower at the bottom, as if lifted by hot air
    float r=length(q); float lim=R*(1.75+1.0*exp(-t*4.));
    if(r<lim){
      bound=0.;
      vec3 qn=q/R;                               // 噪声跟着火球一起膨胀 | The noise expands together with the fireball
      vec3 roll=vec3(0.,-t*.30,0.);
      vec4 a=N(qn*.27+so+roll*.5);
      vec4 b=N(qn*.72+so.yzx+roll+a.rgb*.16);
      vec4 c=N(qn*1.9+so.zxy+roll*2.+b.rgb*.10);
      vec3 dir=q/max(r,1e-3);
      vec4 sp=N(dir*.36+so.zxy+vec3(0.,-t*.10,0.));  // 火舌：按方向伸出去 | Fire tongues: reach out along their direction
      float tong=pow(sp.a,5.)*exp(-t*3.6)*2.3*smoothstep(-.25,.25,dir.y+uAir);
      float disp=(a.r-.5)*1.05+(b.g-.38)*.80+(c.g-.36)*.24+tong*.8;
      float d=R*(1.+disp*.62)-r;
      float body=smoothstep(0.,.13*R,d);
      float erode=smoothstep(.8,3.6,t);
      body*=smoothstep(erode*1.0-.14,erode*1.0+.18,b.r*.50+a.g*.62);
      if(body>.002){
        float inner=clamp(d/R,0.,1.);
        float heat=1.70*exp(-t*4.4)+.78*exp(-t*1.15);
        float crev=(.40-b.g)*1.55+(.38-c.g)*.70+(a.r-.5)*.5;       // 团块缝隙里更亮，表面发黑 | Brighter in the crevices between clumps, blackened on the surface
        float T=heat*(.20+.95*inner+crev*smoothstep(.02,.35,t));
        T+=exp(-t*9.)*.5;
        float dens=body*mix(9.5,3.4,smoothstep(.2,2.2,t))/uCore;
        res.x+=dens; res.y=max(res.y,T);
        gSh=clamp(.18+1.5*(b.g-.20)+.9*(c.g-.30)+.55*q.y/R-.55*inner,.03,1.6);
        res.z=max(res.z,smoothstep(.20,1.0,t));
      }
    } else bound=min(bound,r-lim);
  }
  // --- 三圈火浪：贴地一圈接一圈向外翻卷；在空中引爆时变成三层火壳 | Three rings of fire: roll outward along the ground one after another; become three fire shells when detonated in the air ---
  if(t<1.6){
    float rho=length(p.xz); vec3 dir=vec3(p.x,0.,p.z)/max(rho,1e-3);
    for(int i=0;i<3;i++){
      float fi=float(i); float ti=t-.02-fi*.23; if(ti<=0.) continue;
      float dur=.84+.05*fi; float L=ti/dur; if(L>=1.) continue;
      float R=uOuter*mix(.10,1.-.04*fi,1.-pow(1.-min(L/.80,1.),1.45));   // 前快后慢，八成时间就推到外圈 | Fast first, then slow: reaches the outer edge at 80% of its duration
      float a=S*mix(.16,.45-.03*fi,pow(L,.5));
      float e=1.-smoothstep(.45,1.,L);
      vec2 o; float dist; vec3 dd=dir;
      if(uAir>.5){ float r=length(p); dd=p/max(r,1e-3); o=vec2(r-R,0.); dist=abs(o.x)*1.25; }
      else { float crest=.55+.75*N(vec3(dir.xz*.55+so.xy,.3+fi*.21)).r;            // 浪头高低不平 | Uneven wave crest height
        o=vec2(rho-R,(p.y+uH-a*.55)); o.x-=max(o.y,0.)*.42; o.y/=o.y>0.?1.25*crest+.45:1.; dist=length(o); }
      float lim=a*1.9;
      if(dist<lim){
        bound=0.;
        float w=-ti*7.5; float cs=cos(w), sn=sin(w);
        vec2 ro=vec2(o.x*cs-o.y*sn,o.x*sn+o.y*cs)/a;   // 绕火浪自身的轴翻卷 | Rolls around the axis of the ring itself
        vec3 np=dd*(1.15+fi*.4)+(dd*ro.x+vec3(0.,1.,0.)*ro.y)*.27;
        vec4 n1=N(np*.50+so*(1.+fi)); vec4 n2=N(np*1.45+so.zxy+vec3(0.,-ti*.6,0.)+n1.rgb*.12);
        float disp=(n1.r-.5)*1.95+(n2.g-.36)*1.25+pow(n2.a,3.)*.75*smoothstep(-.6,.8,o.y/a);
        float d=a*(.74+disp*.62)-dist;
        float body=smoothstep(0.,.24*a,d);
        { float k=smoothstep(.45,1.,L); body*=smoothstep(k*1.0-.22,k*1.0+.12,n1.g*.55+n2.r*.5); if(uAir>.5) body*=smoothstep(.36+.16*L,.56+.16*L,n1.g*.6+n2.r*.45); }
        if(body>.002){
          float inner=clamp(d/a,0.,1.); float lip=smoothstep(-.6,.9,o.x/a);
          float T=(.24+.66*e)*(.18+.88*inner+(.46-n2.g)*1.35+(n1.r-.5)*.65-.16*lip-.12*smoothstep(0.,1.3,o.y/a)+.20*exp(-ti*7.));
          float dens=body*10.*(.25+.75*e)/S;
          res.y=mix(res.y,T,clamp(dens/(res.x+dens),0.,1.)); res.z*=1.-clamp(dens/(res.x+dens),0.,1.);
          res.x+=dens;
        }
      } else bound=min(bound,(dist-lim)*.55);
    }
  }
  // --- 地面余火：落点周围一片一片地烧，几秒后熄灭 | Ground fire: burns in patches around the impact point and dies out after a few seconds ---
  if(uAir<.5&&t>.35){
    float y=p.y+uH; float rho=length(p.xz); float RR=uOuter*.95;
    float hMax=.72*S;
    if(y<hMax&&rho<RR*1.15){
      bound=0.;
      vec4 pt=N(vec3(p.x*.17,.5,p.z*.17)/S+so); vec4 pf=N(vec3(p.x*.55,.2+t*.02,p.z*.55)/S+so.yzx);
      float life=smoothstep(.35,.9,t)*(1.-smoothstep(1.5,4.5,t+(pt.b-.5)*2.6));
      float patchy=smoothstep(.50,.72,pt.r*.62+pf.b*.40-.14*smoothstep(.35,1.,rho/RR))*life;
      if(patchy>.01){
        vec3 w=vec3(p.x,0.,p.z)/S; w.xz+=(N(vec3(w.x*.5,y*.35/S-t*.55,w.z*.5)).rb-.5)*.55*y/hMax;   // 火苗左右摇 | Flames sway from side to side
        vec4 f=N(vec3(w.x*.80,y*.42/S-t*.95,w.z*.80)+so.zxy);
        vec4 f2=N(vec3(w.x*2.0,y*.95/S-t*1.9,w.z*2.0)+so);
        float hh=patchy*(.20+.95*pf.r+.25*f2.r);
        float yy=y/hMax; float d=hh-yy-(.62-f.a)*.55*smoothstep(0.,.35,yy)-(f2.g-.30)*.35*yy-(f.g-.3)*.25;
        float body=smoothstep(.0,.22,d);
        float T=.24+.62*clamp(d,0.,1.)+.20*(1.-smoothstep(0.,.35,yy))*patchy+(f.a-.6)*.30+(f2.a-.6)*.18;
        float dens=body*6.*patchy/S;
        if(dens>.001){ float k=dens/(res.x+dens); res.y=mix(res.y,T,k); res.z*=1.-k; res.x+=dens; }
      }
    } else bound=min(bound,max(y-hMax,(rho-RR*1.15))*.9+.02);
  }
  return res;
}
void main(){
  vec3 ro,rd; float t0,t1; if(!setupRay(ro,rd,t0,t1)) discard;
  float S=uOuter/3.; float jit=ign(gl_FragCoord.xy);
  vec3 acc=vec3(0.); float tr=1.; float t=t0; 
  float glow=2.6*exp(-uT*4.2)+.55*exp(-uT*1.1);
  int steps=int(mix(64.,120.,uQual)); bool first=true;
  for(int i=0;i<steps;i++){
    if(t>t1||tr<.015) break;
    float st=clamp(t*.0085,.040,.15)*S*mix(1.5,1.,uQual);
    float b; vec3 p=ro+rd*(t+jit*st); vec3 m=field(p,b);
    if(b>0.){ t+=max(b*.85,st); continue; }
    if(m.x>.001){
      float smoke=m.z; 
      vec3 em=fire(m.y)*(1.-smoke*smoothstep(.62,.1,m.y)*.85);
      // 烟被火光从里面照红，上方受一点月光 | Smoke is lit red from inside by the fire, with a little moonlight on top
      float dl=length(p*vec3(1.,.8,1.));
      vec3 lit=vec3(1.,.11,.030)*glow*.30/(.35+dl*dl*.45/(S*S))*(.35+.65*gSh)+vec3(.017,.020,.028)*gSh;
      vec3 src=em*.82+lit*mix(.15,1.,smoke);
      float a=1.-exp(-m.x*st*mix(1.,.95,smoke));
      acc+=tr*a*src; tr*=1.-a;
    }
    t+=st;
  }
  outColor=vec4(acc,1.-tr);
}`;

// ---------- 掌心的火团 / 落点上那一小团火 | The fireball in the palm / the small flame at the impact point ----------
const HAND = COMMON + /* glsl */`
uniform float uPow, uR, uSeed, uDim; uniform vec3 uBend;
void main(){
  vec3 ro,rd; float t0,t1; if(!setupRay(ro,rd,t0,t1)) discard;
  float jit=ign(gl_FragCoord.xy); vec3 acc=vec3(0.); float tr=1.;
  float H=uR*4.6; float n=mix(26.,44.,uQual); float st=(t1-t0)/n; 
  for(float i=0.;i<n;i++){
    vec3 p=ro+rd*(t0+(i+jit)*st);
    float h=clamp((p.y+uR*.7)/H,0.,1.);
    p-=uBend*h*h*H;                                   // 手一动，火苗往后倒 | When the hand moves, the flame leans back
    vec3 k=p/uR;
    vec4 a=N(k*.115+vec3(uSeed,-uTime*.62,uSeed*.3));
    vec4 b=N(k*.29+vec3(uSeed*.7,-uTime*1.35,0.)+a.rgb*.16);
    vec3 w=vec3((a.r-.5),0.,(a.b-.5))*uR*3.4*h; 
    vec3 q=p+w; 
    float core=uR*(1.05+(b.g-.38)*.75+(a.r-.5)*.7)-length(q*vec3(1.,.95,1.));
    float yy=q.y/H; float rad=uR*1.02*pow(max(1.-max(yy,0.),0.),.8)*(1.+(b.g-.4)*.9);
    float tongue=(yy>-.05&&yy<1.)?rad-length(q.xz)-uR*(1.-b.a)*(.25+1.6*yy):-1.;
    float d=max(core,tongue);
    float body=smoothstep(0.,uR*.42,d);
    float c=clamp(core/uR,0.,1.);
    float T=(.30+.95*c+.42*clamp(d/uR,0.,1.)-.30*h+(b.a-.5)*.45+(a.g-.4)*.25)*uDim;
    float dens=body*uPow*2.1/uR;
    float al=1.-exp(-dens*st); acc+=tr*al*fire(T)*.62; tr*=1.-al*.82;
    if(tr<.02) break;
  }
  outColor=vec4(acc,1.-tr);
}`;

// ---------- 飞行中的火团：-X 是前方，+X 是尾焰 | The fireball in flight: -X is forward, +X is the tail ----------
const BOLT = COMMON + /* glsl */`
uniform float uLen, uR, uSeed, uPow;
void main(){
  vec3 ro,rd; float t0,t1; if(!setupRay(ro,rd,t0,t1)) discard;
  float jit=ign(gl_FragCoord.xy); vec3 acc=vec3(0.); float tr=1.;
  float n=mix(40.,72.,uQual); float st=(t1-t0)/n;
  for(float i=0.;i<n;i++){
    vec3 p=ro+rd*(t0+(i+jit)*st);
    float s=max(p.x,0.); float u=clamp(s/uLen,0.,1.);
    vec4 a=N(vec3(p.x*.22-uTime*4.6,p.y*.85,p.z*.85)+uSeed);
    vec4 b=N(vec3(p.x*.55-uTime*8.5,p.y*2.3,p.z*2.3)+uSeed*1.7+a.rgb*.1);
    p.yz+=(vec2(a.r,a.b)-.5)*.62*u*(.4+u);             // 尾焰越往后越散、越抖 | The further back, the more the tail spreads and flickers
    float r=length(p.yz);
    float rad=uR*(1.12-.55*u)*(1.+(a.g-.38)*1.1*(.35+u)+(b.g-.38)*.8);
    float dT=rad*(1.-u*u*.55)-r-uR*(1.-b.a)*(.15+1.3*u);
    float dH=uR*(1.+(b.g-.38)*.5)-length(p);
    float d=p.x<0.?dH:max(dT,dH);
    float body=smoothstep(0.,uR*.55,d)*(1.-smoothstep(.35,1.,u+(a.r-.5)*.5));
    float c=clamp(dH/uR,0.,1.);
    float T=.90-.80*pow(u,.55)+.62*c*c+.36*clamp(d/uR,0.,1.)*(1.-u)+(b.a-.55)*.50+(a.g-.4)*.25;
    float dens=body*uPow*mix(8.,2.4,u);
    float al=1.-exp(-dens*st); acc+=tr*al*fire(T)*.62; tr*=1.-al*.75;
    if(tr<.02) break;
  }
  outColor=vec4(acc,1.-tr);
}`;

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
  explosion() { return this._vol(EXPLOSION, { uT: { value: 0 }, uCore: { value: 1 }, uOuter: { value: 3 }, uAir: { value: 0 }, uH: { value: 0 }, uSeed: { value: 0 } }); }
  hand() { return this._vol(HAND, { uPow: { value: 1 }, uR: { value: 0.08 }, uSeed: { value: 0 }, uDim: { value: 1 }, uBend: { value: new THREE.Vector3() } }); }
  bolt() { return this._vol(BOLT, { uLen: { value: 1 }, uR: { value: 0.16 }, uSeed: { value: 0 }, uPow: { value: 1 } }); }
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
