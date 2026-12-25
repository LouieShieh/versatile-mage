import * as THREE from 'three';
export const FOG = new THREE.Color(0.024, 0.028, 0.041);
const NB = 3, NS = 12, _c = new THREE.Color();
export class World {
  constructor(scene, noise) {
    this.scene = scene; scene.fog = new THREE.FogExp2(FOG, 0.0125);
    // 天空 | Sky
    const sky = new THREE.Mesh(new THREE.SphereGeometry(350, 32, 20), new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { tNoise: { value: noise }, uFog: { value: scene.fog.color }, uFlash: { value: 0 }, uFire: { value: new THREE.Vector3(1, .2, .05) }, uGlow: { value: 0 } },
      vertexShader: `out vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
      fragmentShader: `precision highp float; precision highp sampler3D; in vec3 d; out vec4 o; uniform sampler3D tNoise; uniform vec3 uFog,uFire; uniform float uFlash,uGlow;
      void main(){ vec3 n=normalize(d); float y=max(n.y,0.); vec3 c=mix(uFog,vec3(.0048,.0085,.020),pow(y,.42));
        c+=vec3(.012,.007,.006)*exp(-y*10.)*smoothstep(0.,.07,y);
        vec2 p=n.xz/(n.y+.16); float cl=texture(tNoise,vec3(p*.10,.3)).r*.6+texture(tNoise,vec3(p*.27,.7)).r*.4; cl=smoothstep(.47,.72,cl)*smoothstep(.02,.25,n.y);
        c=mix(c,vec3(.014,.018,.027)+vec3(.35,.05,.02)*uFlash*.05,cl*.6);
        vec3 g=floor(n*210.); float h=fract(sin(dot(g,vec3(12.99,78.23,37.72)))*43758.55); float s=smoothstep(.9975,1.,h)*smoothstep(.12,.45,n.y)*(1.-cl); 
        vec3 f=fract(n*210.)-.5; c+=vec3(.55,.62,.75)*s*exp(-dot(f,f)*22.)*.55*(1.-min(1.,uGlow*1.5));
        c+=uFire*uGlow*smoothstep(0.,.10,y)*(.016+.055*exp(-y*4.)+.030*cl*(1.-y)); o=vec4(c,1.); }`   // 火海把半边天映红（748 章）| The sea of fire reddens the sky (ch. 748),
    })); sky.frustumCulled = false; sky.renderOrder = 10; scene.add(sky); this.sky = sky;

    // 平地：深色土石 + 淡淡的 1 米 / 5 米格线，方便看范围 | Flat ground: dark soil and stone with faint 1 m / 5 m grid lines, so ranges are easy to read
    this.gu = { tNoise: { value: noise }, uB: { value: Array.from({ length: NB }, () => new THREE.Vector4()) }, uBC: { value: new Array(NB).fill(0) }, uS: { value: Array.from({ length: NS }, () => new THREE.Vector4(0, 0, 0, -1)) }, uSA: { value: new Array(NS).fill(0) }, uRing: { value: new THREE.Vector4(0, 0, 0, 0) }, uRing2: { value: new THREE.Vector2(1, 3) }, uTime: { value: 0 },
      tCell: { value: null }, uFire: { value: new THREE.Vector3(1, .2, .05) }, uSky: { value: new THREE.Vector4(0, 0, 100, 0) }, uCr: { value: new THREE.Vector4(0, 0, 0, 0) }, uMid: { value: new THREE.Vector2() } };
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0 });
    const patch = (s) => {
      Object.assign(s.uniforms, this.gu);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW; precision highp sampler3D; uniform sampler3D tNoise; uniform vec4 uB[${NB}]; uniform float uBC[${NB}]; uniform vec4 uS[${NS}]; uniform float uSA[${NS}]; uniform vec4 uRing; uniform vec2 uRing2; uniform float uTime; uniform sampler2D tCell; uniform vec3 uFire; uniform vec4 uSky,uCr; uniform vec2 uMid;
        float gridLine(vec2 p,float s,float w){ vec2 q=p/s; vec2 fw=fwidth(q); vec2 g=abs(fract(q-.5)-.5); vec2 l=1.-smoothstep(vec2(w/s),vec2(w/s)+fw*1.3,g); l*=clamp(w/s*2.2/max(fw,1e-5),0.,1.); return max(l.x,l.y); }
        float scorchHot=0.; `)
        .replace('#include <color_fragment>', `
        vec2 P=vW.xz;
        #ifndef CRATER
        if(uCr.z>0.&&length(P-uCr.xy)<uCr.z*.90) discard;   // 弹坑里换成另一块凹下去的地面 | Inside the crater, a separate sunken piece of ground is shown instead
        #endif
        float n0=texture(tNoise,vec3(P*.043,.13)).r, n1=texture(tNoise,vec3(P*.23,.37)).g, n2=texture(tNoise,vec3(P*1.1,.61)).r, n3=texture(tNoise,vec3(P*3.7,.2)).b;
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
        // 火海烧过的地：焦黑、裂缝里透着红 | Ground under the sea of fire: charred black with red showing through the cracks
        float far=1.-smoothstep(112.,126.,length(P-uMid)); vec2 cu=(P+(vec2(n1,n0)-.5)*7.)/256.; vec4 ce=texture(tCell,cu)*far; vec4 cg=textureLod(tCell,P/256.,1.6)*far;
        burn=max(burn,smoothstep(.06,.62,ce.g*(.62+.75*n2)));
        float cw=texture(tNoise,vec3(P*.36,.44)).a, cv=texture(tNoise,vec3(P*1.3,.71)).a; float vein=smoothstep(.72,.98,cw)*.8+smoothstep(.70,.98,cv)*.5;
        hot+=uFire*(ce.r*(.16+2.6*vein*vein)+ce.g*(1.-ce.r)*.10*vein)*(.8+.2*sin(uTime*3.+n0*40.));
        #ifdef CRATER
        { float cr=length(P-uCr.xy)/uCr.z; float pool=1.-smoothstep(.10,.62,cr+(n1-.4)*.35); burn=max(burn,1.-smoothstep(.9,1.7,cr)); float w1=texture(tNoise,vec3(P*.075+(vec2(n1,n0)-.5)*.10,.2)).a, w2=texture(tNoise,vec3(P*.21+(vec2(n2,n1)-.5)*.05,.6)).a; float crust=pow(smoothstep(.66,.97,w1),1.5)*1.6+pow(smoothstep(.70,.98,w2),1.6);   // 熔岩：黑壳、亮缝 | Lava: black crust with bright cracks
          hot+=uFire*uCr.w*(pool*(.10+4.2*crust)+vein*vein*2.4*(1.-smoothstep(.5,1.5,cr)))*1.9; }
        #endif
        alb=mix(alb,vec3(.0075,.0065,.006)*(1.+n3),burn*.95);
        vec3 bl=vec3(0.); for(int i=0;i<${NB};i++){ vec4 q=uB[i]; if(q.w<=0.) continue; float r=length(P-q.xy); float x=(r-q.z); bl+=vec3(1.,.17,.035)*q.w*(exp(-x*x*1.6)+uBC[i]*exp(-r*r*.42)); }
        if(uRing.w>0.){ float r=length(P-uRing.xy); float w=fwidth(r)*1.2; float l1=1.-smoothstep(w,w*2.,abs(r-uRing2.x)-.012), l2=1.-smoothstep(w,w*2.,abs(r-uRing2.y)-.012); float dash=step(.35,fract(atan(P.y-uRing.y,P.x-uRing.x)*9.55)); hot+=(vec3(1.,.75,.4)*l1+vec3(.9,.18,.08)*l2*dash)*uRing.w*.55; }
        // 四周火光、头顶火云照在地上 | Light from the surrounding fire and from the burning cloud overhead
        { float r=length(P-uSky.xy)/max(uSky.z,1.); bl+=uFire*(cg.r*2.4+uSky.w*.55/(1.+r*r*r*r*.9)); }
        hot+=(alb+.006)*bl; diffuseColor.rgb=alb;`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=hot;');
    };
    mat.onBeforeCompile = patch;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), mat); ground.receiveShadow = true; scene.add(ground); this.ground = ground;

    // 光：冷色月光 + 天光，火光由技能自己带 | Lighting: cold moonlight + sky light; firelight comes from the spell itself
    this.hemi = new THREE.HemisphereLight(0x7f93bb, 0x2a2420, 1.25); scene.add(this.hemi); this.hemi0 = [this.hemi.color.clone(), this.hemi.groundColor.clone()];
    const moon = new THREE.DirectionalLight(0xb4c8f0, 1.7); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024);
    Object.assign(moon.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 40 }); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.02; scene.add(moon, moon.target); this.moon = moon;
    // 弹坑：中间凹、边缘翻起的一圈地，平时藏起来 | Crater: sunken centre and raised rim, hidden until needed
    const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95, metalness: 0 }); cm.defines = { ...cm.defines, CRATER: 1 }; cm.onBeforeCompile = patch; cm.customProgramCacheKey = () => 'crater';
    this.craterMesh = new THREE.Mesh(this.craterGeo(noise), cm); this.craterMesh.receiveShadow = true; this.craterMesh.visible = false; scene.add(this.craterMesh);
    this.sc = 0; this.scT = new Array(NS).fill(-1); this.NS = NS;
  }
  craterGeo() {
    const A = 96, K = 30, pos = [], idx = []; const n2 = (x, y) => Math.sin(x * 2.1 + 1.3) * Math.cos(y * 1.7 + .4) * .5 + Math.sin(x * 4.7 + y * 3.9) * .27 + Math.sin(x * 9.1 - y * 8.3) * .14;
    for (let k = 0; k <= K; k++) for (let a = 0; a <= A; a++) { const q = a / A * Math.PI * 2, r = 1.75 * Math.pow(k / K, .85), x = Math.cos(q) * r, z = Math.sin(q) * r; const lip = 1 + .10 * Math.sin(q * 5 + 1) + .07 * Math.sin(q * 11 + 2);
      let y = r < .84 ? -.30 * (1 - Math.pow(r / .84, 2.2)) : .115 * lip * Math.sin(Math.min(1, (r - .84) / .22) * Math.PI / 2) * (r > 1.06 ? Math.pow(Math.max(0, 1 - (r - 1.06) / .69), 1.8) : 1); y += n2(x * 3, z * 3) * .035 * Math.sin(Math.min(1, r / 1.75) * Math.PI) ; if (k === K) y = -.02; pos.push(x, y, z); }
    for (let k = 0; k < K; k++) for (let a = 0; a < A; a++) { const i = k * (A + 1) + a, j = i + A + 1; idx.push(i, i + 1, j, i + 1, j + 1, j); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  crater(x, z, r) { this.gu.uCr.value.set(x, z, r, 1); this.craterMesh.position.set(x, 0, z); this.craterMesh.scale.setScalar(r); this.craterMesh.visible = true; }
  // 整个场景被火映红：k 0..1.5，col 火光颜色 | The whole scene lit by fire: k 0..1.5, col = colour of the firelight
  setFire(k, col) { this.gu.uFire.value.set(...col); const u = this.sky.material.uniforms; u.uFire.value.set(...col); u.uGlow.value = k; const q = Math.min(1, k); this.hemi.color.copy(this.hemi0[0]).lerp(_c.setRGB(col[0], col[1] * 1.15 + .03, col[2] * 1.3 + .02), q * .85); this.hemi.groundColor.copy(this.hemi0[1]).lerp(_c, q * .9); this.hemi.intensity = 1.25 + .7 * k; this.moon.intensity = 1.7 * (1 - .8 * q); const d = 1 - .85 * q; this.scene.fog.color.setRGB(FOG.r * d + (col[0] * .105 + .004) * k, FOG.g * d + (col[1] * .105 + .004) * k, FOG.b * d + (col[2] * .105 + .004) * k); }
  scorch(x, z, r) { const i = this.sc++ % NS; this.gu.uS.value[i].set(x, z, r * .88, 0); }
  clearScorch() { for (const s of this.gu.uS.value) s.w = -1; this.gu.uCr.value.set(0, 0, 0, 0); this.craterMesh.visible = false; }
  step(dt, t, focus) {
    this.gu.uTime.value = t; this.gu.uMid.value.set(focus.x, focus.z); const cr = this.gu.uCr.value; cr.w *= Math.exp(-dt * .11);
    this.gu.uS.value.forEach((s, i) => { if (s.w >= 0) { s.w += dt; this.gu.uSA.value[i] = Math.min(1, s.w * 5); } });
    this.moon.position.set(focus.x - 8, focus.y + 10, focus.z - 6); this.moon.target.position.copy(focus); this.moon.target.updateMatrixWorld();
  }
}
