// 舞台：晚霞天空、会映光的地面、法阵，配色照着第 5 张设计图 | The stage: sunset sky, softly lit ground and a magic circle, coloured after design picture 5.
import * as THREE from 'three';

const N = /* glsl */`float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }`;
const SKY = /* glsl */`${N}
vec3 sky(vec3 d,float t){ float y=d.y; vec3 c=mix(vec3(.93,.66,.50),vec3(.74,.42,.44),smoothstep(.0,.10,y)); c=mix(c,vec3(.44,.24,.42),smoothstep(.06,.30,y)); c=mix(c,vec3(.20,.13,.32),smoothstep(.24,.80,y));
  vec2 e=normalize(d.xz+vec2(1e-5,0.)); float r=ns(e*2.3+7.)*.6+ns(e*5.7+t*.004)*.4; c+=vec3(.80,.42,.30)*smoothstep(.50,.84,r)*exp(-max(y,0.)*4.2)*.26;
  vec3 p=vec3(e*3.2,y*12.); float cl=ns(p.xy*1.1+p.z*.7+t*.004)*.5+ns(p.yx*2.1+vec2(p.z*1.3,-p.z*.6)+t*.006)*.32+ns(p.xy*4.7+p.z*2.)*.18; c=mix(c,vec3(.98,.70,.58),smoothstep(.55,.78,cl)*smoothstep(.015,.08,y)*smoothstep(.40,.12,y)*.45); return c; }`;

export function stage(u) {
  const g = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uT: u.uT }, vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `uniform float uT; varying vec3 d; ${SKY} void main(){ vec3 q=normalize(d); vec3 c=sky(q,uT); vec2 s=vec2(atan(q.x,q.z)*40.,q.y*46.); vec2 i=floor(s); float r=h1(i); c+=vec3(1.,.86,.66)*step(.975,r)*smoothstep(.16,.02,length(fract(s)-.5))*smoothstep(.22,.6,q.y)*(.5+.5*sin(uT*1.5+r*90.)); gl_FragColor=vec4(c,1.); }`,
  })); dome.frustumCulled = false; dome.renderOrder = -10; g.add(dome);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { ...u }, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: /* glsl */`precision highp float; uniform float uT,uShTexel,uGlow; uniform vec3 uMe,uL; uniform mat4 uSM; uniform vec2 uShN; uniform sampler2D tShadow; varying vec3 w; ${SKY}
    float ln(float d,float k){ float f=fwidth(d); return 1.-smoothstep(k*.5,k*.5+f*1.2+.0006,abs(d)); }
    void main(){ vec2 p=w.xz; float r=length(p), a=atan(p.x,p.y); vec3 V=normalize(w-cameraPosition); float dist=length(w-cameraPosition);
      vec3 c=mix(vec3(.47,.27,.36),vec3(.36,.20,.33),smoothstep(0.,7.,r)); float pool=exp(-dot(p-uMe.xz,p-uMe.xz)*.35); c+=vec3(.30,.17,.11)*pool*.60;
      // 地面石纹：走动时能看出速度 | paving so movement reads clearly
      float R=floor(r/.9), n=max(6.,floor(R*5.)+6.), sg=abs(fract(a/6.28318*n+R*.37)-.5)*6.28318*r/n; float e=min(abs(fract(r/.9)-.5)*-.9+.45,1.); float f=fwidth(r)*1.; float j=max(1.-smoothstep(.006,.012+f,abs(fract(r/.9+.5)-.5)*.9),1.-smoothstep(.006,.012+f,(3.14159*r/n-sg))); c*=1.-j*.13*exp(-dist*.10); c*=.965+.07*h1(vec2(R,floor(a/6.28318*n+R*.37)));
      // 法阵 | magic circle
      float m=0.; m=max(m,ln(r-1.50,.012)); m=max(m,ln(r-1.42,.005)*.8); m=max(m,ln(r-1.02,.006)*.7); m=max(m,ln(r-.42,.006)*.6);
      float t=abs(fract(a/6.28318*60.+uT*.02)-.5); float tick=(1.-smoothstep(.02,.02+fwidth(a)*12.,.5-t)); m=max(m,tick*step(1.42,r)*step(r,1.50)*.7); float t2=abs(fract(a/6.28318*12.+uT*.004)-.5); m=max(m,(1.-smoothstep(.006,.006+fwidth(a)*3.,.5-t2))*step(1.34,r)*step(r,1.56));
      for(int i=0;i<3;i++){ float b=float(i)*2.0944+uT*.03; vec2 q=p-vec2(sin(b),cos(b))*.60; m=max(m,ln(length(q)-.81,.005)*.45*step(r,1.42)); }
      c+=vec3(1.,.70,.42)*m*.62*(1.+uGlow);
      vec3 rf=reflect(V,vec3(0.,1.,0.)); float fr=pow(1.-max(-V.y,0.),4.); c=mix(c,sky(rf,uT),fr*.55);
      vec4 q=uSM*vec4(w,1.); vec3 s=q.xyz*.5+.5; float sh=1.; if(all(lessThan(abs(q.xy),vec2(.98)))){ sh=0.; for(int i=0;i<16;i++){ float rr=sqrt((float(i)+.5)/16.)*7., b=float(i)*2.39996; sh+=step(uShN.x+s.z*(uShN.y-uShN.x)-.006,texture2D(tShadow,s.xy+vec2(cos(b),sin(b))*rr*uShTexel).r); } sh/=16.; }
      float ao=smoothstep(.02,.26,length((p-uMe.xz)*vec2(1.,1.)))*.5+.5; ao=mix(ao,1.,smoothstep(0.,.45,uMe.y)); c*=mix(vec3(.50,.40,.56),vec3(1.),min(sh,1.))*mix(vec3(.72,.62,.74),vec3(1.),ao);
      c=mix(c,sky(normalize(vec3(V.x,0.,V.z)),uT),1.-exp(-max(dist-3.,0.)*.075)); gl_FragColor=vec4(c,1.); }`,
  })); g.add(ground); return g;
}
