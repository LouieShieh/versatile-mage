import * as THREE from 'three';
export const FOG = new THREE.Color(0.024, 0.028, 0.041);
const NB = 3, NS = 12;
export class World {
  constructor(scene, noise) {
    this.scene = scene; scene.fog = new THREE.FogExp2(FOG, 0.0125);
    // 天空 | Sky
    const sky = new THREE.Mesh(new THREE.SphereGeometry(350, 32, 20), new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { tNoise: { value: noise }, uFog: { value: FOG }, uFlash: { value: 0 } },
      vertexShader: `out vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
      fragmentShader: `precision highp float; precision highp sampler3D; in vec3 d; out vec4 o; uniform sampler3D tNoise; uniform vec3 uFog; uniform float uFlash;
      void main(){ vec3 n=normalize(d); float y=max(n.y,0.); vec3 c=mix(uFog,vec3(.0048,.0085,.020),pow(y,.42));
        c+=vec3(.012,.007,.006)*exp(-y*10.)*smoothstep(0.,.07,y);
        vec2 p=n.xz/(n.y+.16); float cl=texture(tNoise,vec3(p*.10,.3)).r*.6+texture(tNoise,vec3(p*.27,.7)).r*.4; cl=smoothstep(.47,.72,cl)*smoothstep(.02,.25,n.y);
        c=mix(c,vec3(.014,.018,.027)+vec3(.35,.05,.02)*uFlash*.05,cl*.6);
        vec3 g=floor(n*210.); float h=fract(sin(dot(g,vec3(12.99,78.23,37.72)))*43758.55); float s=smoothstep(.9975,1.,h)*smoothstep(.12,.45,n.y)*(1.-cl); 
        vec3 f=fract(n*210.)-.5; c+=vec3(.55,.62,.75)*s*exp(-dot(f,f)*22.)*.55; o=vec4(c,1.); }`,
    })); sky.frustumCulled = false; sky.renderOrder = 10; scene.add(sky); this.sky = sky;

    // 平地：深色土石 + 淡淡的 1 米 / 5 米格线，方便看范围 | Flat ground: dark soil and stone with faint 1 m / 5 m grid lines, so ranges are easy to read
    this.gu = { tNoise: { value: noise }, uB: { value: Array.from({ length: NB }, () => new THREE.Vector4()) }, uBC: { value: new Array(NB).fill(0) }, uS: { value: Array.from({ length: NS }, () => new THREE.Vector4(0, 0, 0, -1)) }, uSA: { value: new Array(NS).fill(0) }, uRing: { value: new THREE.Vector4(0, 0, 0, 0) }, uRing2: { value: new THREE.Vector2(1, 3) }, uTime: { value: 0 } };
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0 });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.gu);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW; precision highp sampler3D; uniform sampler3D tNoise; uniform vec4 uB[${NB}]; uniform float uBC[${NB}]; uniform vec4 uS[${NS}]; uniform float uSA[${NS}]; uniform vec4 uRing; uniform vec2 uRing2; uniform float uTime;
        float gridLine(vec2 p,float s,float w){ vec2 q=p/s; vec2 fw=fwidth(q); vec2 g=abs(fract(q-.5)-.5); vec2 l=1.-smoothstep(vec2(w/s),vec2(w/s)+fw*1.3,g); l*=clamp(w/s*2.2/max(fw,1e-5),0.,1.); return max(l.x,l.y); }
        float scorchHot=0.; `)
        .replace('#include <color_fragment>', `
        vec2 P=vW.xz; float n0=texture(tNoise,vec3(P*.043,.13)).r, n1=texture(tNoise,vec3(P*.23,.37)).g, n2=texture(tNoise,vec3(P*1.1,.61)).r, n3=texture(tNoise,vec3(P*3.7,.2)).b;
        vec3 alb=mix(vec3(.085,.080,.076),vec3(.135,.124,.112),n0*.55+n1*.35+(n2-.5)*.5); alb*=.80+.42*n3;
        float gg=gridLine(P,1.,.010)*.22+gridLine(P,5.,.018)*.42; alb=mix(alb,vec3(.20,.21,.22),gg*exp(-length(P-cameraPosition.xz)*.035));
        float burn=0.; vec3 hot=vec3(0.);
        for(int i=0;i<${NS};i++){ vec4 s=uS[i]; if(s.w<0.) continue; vec2 d=P-s.xy; float r=length(d)/s.z; if(r>1.7) continue; float sd=float(i)*.17;
          float a=texture(tNoise,vec3(P*.31+sd,.5)).r, b=texture(tNoise,vec3(P*.95+sd,.2)).g, c=texture(tNoise,vec3(P*2.6,.8+sd)).a;
          vec2 nd=d/max(length(d),1e-3); float streak=texture(tNoise,vec3(nd*.62+sd,.35)).a;
          float e=r+(a-.5)*.75+(b-.4)*.25-streak*.26*smoothstep(.2,1.,r); float grow=s.z*1.5*(1.-exp(-s.w*3.6)); float front=1.-smoothstep(grow-.5,grow,length(d)); float m=(1.-smoothstep(.42,1.12,e))*front;
          burn=max(burn,m); float T=max(0.,1.-s.w/(5.2+3.*a)); 
          float cr=smoothstep(.62,.97,c)*smoothstep(1.02,.30,e)+smoothstep(.50,.05,e)*.55*exp(-s.w*1.1)+smoothstep(.10,.0,abs(e-.92))*.40*exp(-s.w*.9)*c;
          hot+=vec3(2.6,.20,.030)*cr*T*T*(.72+.28*sin(uTime*5.+a*30.))*front; }
        alb=mix(alb,vec3(.0075,.0065,.006)*(1.+n3),burn*.95);
        vec3 bl=vec3(0.); for(int i=0;i<${NB};i++){ vec4 q=uB[i]; if(q.w<=0.) continue; float r=length(P-q.xy); float x=(r-q.z); bl+=vec3(1.,.17,.035)*q.w*(exp(-x*x*1.6)+uBC[i]*exp(-r*r*.42)); }
        if(uRing.w>0.){ float r=length(P-uRing.xy); float w=fwidth(r)*1.2; float l1=1.-smoothstep(w,w*2.,abs(r-uRing2.x)-.012), l2=1.-smoothstep(w,w*2.,abs(r-uRing2.y)-.012); float dash=step(.35,fract(atan(P.y-uRing.y,P.x-uRing.x)*9.55)); hot+=(vec3(1.,.75,.4)*l1+vec3(.9,.18,.08)*l2*dash)*uRing.w*.55; }
        hot+=alb*bl; diffuseColor.rgb=alb;`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=hot;');
    };
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), mat); ground.receiveShadow = true; scene.add(ground); this.ground = ground;

    // 光：冷色月光 + 天光，火光由技能自己带 | Lighting: cold moonlight + sky light; firelight comes from the spell itself
    scene.add(new THREE.HemisphereLight(0x7f93bb, 0x2a2420, 1.25));
    const moon = new THREE.DirectionalLight(0xb4c8f0, 1.7); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024);
    Object.assign(moon.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 40 }); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.02; scene.add(moon, moon.target); this.moon = moon;
    this.sc = 0; this.scT = new Array(NS).fill(-1); this.NS = NS;
  }
  scorch(x, z, r) { const i = this.sc++ % NS; this.gu.uS.value[i].set(x, z, r * .88, 0); }
  clearScorch() { for (const s of this.gu.uS.value) s.w = -1; }
  step(dt, t, focus) {
    this.gu.uTime.value = t;
    this.gu.uS.value.forEach((s, i) => { if (s.w >= 0) { s.w += dt; this.gu.uSA.value[i] = Math.min(1, s.w * 5); } });
    this.moon.position.set(focus.x - 8, focus.y + 10, focus.z - 6); this.moon.target.position.copy(focus); this.moon.target.updateMatrixWorld();
  }
}
