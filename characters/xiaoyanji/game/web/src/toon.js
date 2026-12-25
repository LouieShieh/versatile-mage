// 三渲二着色：明暗两色、暖色交界、头发高光、边缘光、描线 | Cel shading: two-tone light, warm terminator, hair ring, rim light and outlines.
import * as THREE from 'three';

const VERT = /* glsl */`
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
attribute vec4 _aux; attribute vec3 _line;
varying vec2 vUv; varying vec4 vAux; varying vec3 vN, vW; varying float vZ;
uniform float uLift, uLine; uniform vec2 uRes;
void main(){
  #include <skinbase_vertex>
  #ifdef OUTLINE
  vec3 objectNormal=_line;
  #else
  vec3 objectNormal=normal;
  #endif
  #ifdef USE_TANGENT
  vec3 objectTangent=vec3(0.);
  #endif
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  vec4 w=modelMatrix*vec4(transformed,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*objectNormal); vUv=uv; vAux=_aux;
  vec4 v=viewMatrix*w; vZ=-v.z; gl_Position=projectionMatrix*v;
  #ifdef OUTLINE
  // 线宽按真实尺寸走，但限制在一定像素内，远近都好看 | Line width follows real size but is clamped in pixels so it reads at any distance
  float px=clamp(.0021*projectionMatrix[1][1]*uRes.y*.5/vZ, uLine*.75, uLine*2.6)*_aux.w;
  vec2 n=(projectionMatrix*viewMatrix*vec4(vN,0.)).xy; n/=max(length(n),1e-4); gl_Position.xy+=n*px*2./uRes*gl_Position.w; gl_Position.z+=.00006*gl_Position.w;
  if(floor(uv.y*16.)==9.){ vec4 q=projectionMatrix*vec4(v.xy,v.z-.012,1.); gl_Position.z=q.z/q.w*gl_Position.w; } // 花瓣很薄，描线往后挪一点才不会透出来 | petals are thin, so their outline sits a little further back
  #endif
  #ifdef LIFT
  vec4 q=projectionMatrix*vec4(v.xy,v.z+uLift,1.); gl_Position.z=q.z/q.w*gl_Position.w;
  #endif
}`;

const HEAD = /* glsl */`
precision highp float; precision highp sampler2D;
varying vec2 vUv; varying vec4 vAux; varying vec3 vN, vW; varying float vZ;
uniform sampler2D tBase, tShade, tFace, tShadow, tDepth; uniform vec3 uL, uHeadF, uHeadU; uniform mat4 uSM; uniform vec2 uRes; uniform vec4 uBox; uniform float uMode, uShTexel, uGlow; uniform vec2 uShN; uniform vec3 uGlowC;
float ss(float a,float b,float x){ float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
float shadow(vec3 p,vec3 n){
  vec4 q=uSM*vec4(p+n*.004+uL*.002,1.); vec3 c=q.xyz*.5+.5; if(any(greaterThan(abs(q.xy),vec2(.98)))) return 1.;
  float s=0., z=uShN.x+c.z*(uShN.y-uShN.x)-.004;
  for(int i=0;i<12;i++){ float r=sqrt((float(i)+.5)/12.)*2.6, t=float(i)*2.39996; s+=step(z,texture2D(tShadow,c.xy+vec2(cos(t),sin(t))*r*uShTexel).r); }
  return s/12.; }`;

const FRAG = HEAD + /* glsl */`
void main(){
  #ifdef DEPTHONLY
  gl_FragColor=vec4(vZ,0.,0.,1.); return;
  #endif
  vec3 n=normalize(vN); vec3 V=normalize(cameraPosition-vW); if(!gl_FrontFacing) n=-n;
  #ifdef SKIRT
  int row=3; vec3 b=texture2D(tBase,vUv).rgb, s=texture2D(tShade,vUv).rgb;
  #else
  int row=int(vUv.y*16.); vec3 b=texture2D(tBase,vUv).rgb, s=texture2D(tShade,vUv).rgb;
  #endif
  #ifdef FACE
  row=0; vec2 at=vec2(.5,.5/16.); b=texture2D(tBase,at).rgb; s=texture2D(tShade,at).rgb;
  #endif
  if(uMode>.5){ b=vec3(.86,.85,.84); s=vec3(.50,.48,.54); }
  #ifdef OUTLINE
  #ifdef SKIRT
  s=texture2D(tShade,vec2(vUv.x,min(vUv.y,.75))).rgb;
  #endif
  gl_FragColor=vec4(s*vec3(.46,.32,.38),1.); return;
  #endif
  float nl=dot(n,uL), sh=shadow(vW,n), lit=ss(-.06,.30,nl)*sh;
  #ifdef FACE
  // 脸不用真实法线打光：光从侧面照也只在远端脸颊留一块干净的阴影 | The face uses a simplified light so it only ever gets one clean shadow shape
  vec3 lh=normalize(uL-uHeadU*dot(uL,uHeadU)); float fd=dot(uHeadF,lh); vec3 lf=normalize(uHeadF*1.15+lh*.75+uHeadU*.12); float th=mix(.10,1.05,ss(.05,-.75,fd));
  lit=ss(th,th+.06,dot(n,lf))*mix(1.,sh,.92);
  #endif
  vec3 c=mix(s,b,lit); float band=lit*(1.-lit)*4.; c*=1.+band*vec3(.10,-.03,-.05);
  #ifndef FACE
  c*=.90+.16*ss(-.4,1.,nl);
  #endif
  vec3 H=normalize(uL+V); float nh=max(dot(n,H),0.);
  if(uMode<.5){
    if(row==3||row==4) c+=pow(nh,26.)*.20*lit*vec3(1.,.75,.6);
    if(row==5||row==7) c+=ss(.80,.97,nh)*.6*vec3(1.,.95,.85);
    if(row==6) c+=ss(.86,.97,nh)*.55*vec3(1.,.95,.85);
    if(row==5) c*=.72+.5*ss(-.1,.7,n.y);
    #ifdef HAIR
    if(row==10){
      float S=vAux.y, a=abs(S), el=vAux.x*90., j=fract(sin(vAux.z*917.3+1.7)*4375.85)-.5; if(vAux.z<.001) j=0.;
      float k=40.5-9.9*pow(a,1.4)+4.5+j*4., w=6.5*clamp(1.-pow(a,1.6)*1.15,0.,1.)*(1.+j*.7), aa=fwidth(el)*.8+.15;
      float r=(1.-smoothstep(w-aa*2.,w+.05,abs(el-k)))*step(.05,w)*(.25+.75*sh)*clamp(1.15-abs(el-40.)/9.,0.,1.); c=1.-(1.-c)*(1.-r*vec3(.62,.46,.34));
      float st=0., t=vUv.x; vec3 q=vec3(.38,-.30,-.62), ww=vec3(.035,.03,.025), f=vec3(fwidth(S)); vec3 l=1.-smoothstep(ww*.4,ww+f,abs(vec3(S)-q)); st=max(l.x,max(l.y,l.z))*ss(.25,.5,abs(t-.45)+.12)*step(.001,vAux.z)*clamp(1.4-f.x*9.,0.,1.); c=mix(c,s*.86,st*.35);
    }
    #endif
  }
  #ifdef FACE
  if(uMode<1.5){ vec2 q=(vUv-uBox.xy)/uBox.zw; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&dot(n,uHeadF)>-.2){ vec4 a=texture2D(tFace,q); c=c*(1.-a.a)+a.rgb*mix(.90,1.,lit); } }
  #endif
  // 屏幕空间边缘光：身后比自己远很多的地方，边上亮一条 | Screen-space rim: a bright edge wherever the background is much farther away
  vec2 o=vec2(clamp(.0052/vZ*uRes.y*.9,1.5,9.),0.)/uRes, p=gl_FragCoord.xy/uRes; float dz=max(texture2D(tDepth,p+o+vec2(0.,o.x*.5)).r,texture2D(tDepth,p-o+vec2(0.,o.x*.5)).r)-vZ;
  float rim=ss(.045,.075,dz)*ss(-.1,.5,n.y+.35); c=1.-(1.-c)*(1.-rim*vec3(.62,.50,.34)*.75);
  c*=mix(.86,1.,ss(.0,.75,vW.y)); c+=uGlow*uGlowC*(.35+.65*max(dot(n,uHeadF),0.))*.22; // 火光映在身上 | firelight on her
  gl_FragColor=vec4(c,1.);
}`;

// 眼睛和眉毛透过刘海半透明地显示，这是日系动画的习惯画法 | Eyes and brows show through the fringe, as Japanese animation draws them
const EYES = HEAD + /* glsl */`
void main(){ vec2 q=(vUv-uBox.xy)/uBox.zw; if(q.x<0.||q.x>1.||q.y<0.||q.y>.60||dot(normalize(vN),normalize(cameraPosition-vW))<.12) discard; vec4 a=texture2D(tFace,q); a*=.5*(1.-smoothstep(.56,.60,q.y)); if(a.a<.004) discard; gl_FragColor=a; }`;

export function toonSet(tex, face, box) {
  const u = {
    tFace: { value: face }, tShadow: { value: null }, tDepth: { value: null }, uL: { value: new THREE.Vector3(0, 1, 0) }, uHeadF: { value: new THREE.Vector3(0, 0, 1) }, uHeadU: { value: new THREE.Vector3(0, 1, 0) }, uSM: { value: new THREE.Matrix4() },
    uRes: { value: new THREE.Vector2(1, 1) }, uBox: { value: new THREE.Vector4(box.x / 1000, box.y / 1000, box.w / 1000, box.h / 1000) }, uMode: { value: 0 }, uShTexel: { value: 1 / 2048 }, uShN: { value: new THREE.Vector2(.1, 8) }, uT: { value: 0 }, uMe: { value: new THREE.Vector3() }, uLift: { value: .045 }, uLine: { value: 1 }, uGlow: { value: 0 }, uGlowC: { value: new THREE.Vector3(1, .5, .2) },
  };
  const mk = (key, defs, extra = {}, frag = FRAG) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, defines: Object.fromEntries(defs.map((d) => [d, 1])), uniforms: { ...u, tBase: { value: tex[key === 'skirt' ? 'skirt_base' : 'atlas_base'] }, tShade: { value: tex[key === 'skirt' ? 'skirt_shade' : 'atlas_shade'] } }, ...extra });
  const D = { face: ['FACE'], hair: ['HAIR'], body: [], skirt: ['SKIRT'] };
  const main = {}, line = {}, depth = {};
  for (const k in D) { main[k] = mk(k, D[k]); line[k] = mk(k, [...D[k], 'OUTLINE'], { side: THREE.BackSide }); depth[k] = mk(k, ['DEPTHONLY']); }
  const eyes = mk('face', ['FACE', 'LIFT'], { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, EYES);
  return { u, main, line, depth, eyes };
}
