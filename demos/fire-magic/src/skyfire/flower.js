import * as THREE from 'three';
// 千瓣焰花：1008 片火焰花瓣在高空一层层绽开，然后一片片脱落、化成陨火（1266、1469、2684 章）。
// Thousand-Petal Bloom: 1008 petals of fire open layer by layer high in the sky, then come loose one by one and fall as meteors of fire (ch. 1266, 1469, 2684).
export const PETALS = 1008; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export class Flower {
  constructor(vols, noise) {
    const base = new THREE.PlaneGeometry(1, 1, 4, 9), g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); const d = new Float32Array(PETALS * 4), e = new Float32Array(PETALS * 2); this.d = d; this.fall = e;
    for (let i = 0; i < PETALS; i++) { const f = (i + .5) / PETALS; d.set([i * 2.39996, f, (Math.sin(i * 91.7) * 43758.5) % 1, .85 + .3 * Math.abs((Math.sin(i * 17.3) * 9341.7) % 1)], i * 4); }
    g.setAttribute('iD', new THREE.InstancedBufferAttribute(d, 4)); this.aF = new THREE.InstancedBufferAttribute(e, 2); g.setAttribute('iF', this.aF); g.instanceCount = PETALS;
    this.u = { tNoise: { value: noise }, uT: { value: 0 }, uOpen: { value: 0 }, uS: { value: 1 }, uTime: { value: 0 }, uGain: { value: 1 }, uEdge: { value: V(1, .1, .02) }, uCore: { value: V(1, .4, .1) } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `in vec4 iD; in vec2 iF; uniform float uT,uOpen,uS,uTime; out vec2 q; out float vF,vA,vR; 
        void main(){ float f=iD.y; float op=clamp(uOpen*1.7-(1.-f)*.7,0.,1.); op=op*op*(3.-2.*op); float gone=smoothstep(0.,.35,uT-iF.x); q=vec2(position.x*2.,position.y+.5); vF=f; vR=iD.z; vA=(1.-gone)*smoothstep(0.,.12,op+uOpen*.4);
          float L=mix(7.,27.,pow(f,.62))*iD.w*(.25+.75*op), W=L*.46; float v=q.y; float wd=pow(max(sin(3.14159*pow(v,.72)),0.),.75);
          float el=mix(1.52,mix(1.40,.04,pow(f,.85)),op); float bend=mix(-.10,.50,op)*(.35+.65*f); float a=el+.35-bend*v*1.15;       // 花瓣先竖着合拢，再向外弯开 | Petals start upright and closed, then curl outward
          float x=0.,y=0.; for(int i=0;i<6;i++){ float t=v*(float(i)+.5)/6.; float b=el+.35-bend*t*1.15; x+=cos(b)*v*L/6.; y+=sin(b)*v*L/6.; }
          float fl=sin(uTime*2.6+iD.z*40.+v*4.)*.05*v*L; float r0=mix(.3,2.4,f); vec2 dir=vec2(cos(iD.x),sin(iD.x)); vec2 sd=vec2(-dir.y,dir.x); float cup=q.x*q.x*W*.35*wd;
          vec3 p=vec3(dir*(r0*op+x-sin(a)*cup),y+cos(a)*cup-f*3.*op+fl).xzy; p.xz+=sd*q.x*W*wd*.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(p*uS,1.); }`,
      fragmentShader: `precision highp float; precision highp sampler3D; uniform sampler3D tNoise; uniform float uTime,uGain; uniform vec3 uEdge,uCore; in vec2 q; in float vF,vA,vR; out vec4 o;
        void main(){ if(vA<=.003) discard; vec4 a=texture(tNoise,vec3(q.x*.24+vR,q.y*.55-uTime*.22,vR*3.)), b=texture(tNoise,vec3(q.x*.7+vR*2.,q.y*1.5-uTime*.55,vR*5.));
          float e=1.-abs(q.x); float m=smoothstep(0.,.30,e-(b.a-.45)*.45*smoothstep(.1,1.,q.y)-(a.r-.5)*.25); float tip=1.-smoothstep(.72,1.,q.y+(b.g-.4)*.5);
          float rim=exp(-pow((e-.16)*7.,2.)); float vein=exp(-abs(q.x)*9.)*.45+pow(a.a,5.)*.5; float hot=(1.-q.y)*(.75-.35*vF)+rim*.62+vein*.55+(a.g-.38)*.7; hot=max(hot,0.);
          vec3 c=mix(uEdge,uCore,smoothstep(.15,1.1,hot))*hot*hot*uGain; float al=m*tip*vA; o=vec4(c*al,al*.42); }` }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; vols.scene.add(this.mesh);
  }
  setFire(p) { this.u.uEdge.value.set(...p.edge); this.u.uCore.value.set(...p.core); }
  // 每片花瓣什么时候落：外圈先落，里圈最后 | When each petal falls: the outer ring first, the heart last
  schedule(dur) { for (let i = 0; i < PETALS; i++) { const f = this.d[i * 4 + 1]; this.fall[i * 2] = dur * Math.pow((1 - f) * .8 + Math.random() * .2, .9); } this.aF.needsUpdate = true; this.next = Array.from({ length: PETALS }, (_, i) => i).sort((a, b) => this.fall[a * 2] - this.fall[b * 2]); this.ni = 0; }
  // 花瓣大约在哪 | Roughly where a petal is
  tip(i, S, out) { const a = this.d[i * 4], f = this.d[i * 4 + 1], L = (7 + 20 * Math.pow(f, .62)) * S, el = 1.45 - 1.40 * Math.pow(f, .85); return out.set(Math.cos(a) * (5 * f * S + Math.cos(el) * L * .7), Math.sin(el) * L * .7 - 3 * f * S, Math.sin(a) * (5 * f * S + Math.cos(el) * L * .7)).add(this.mesh.position); }
}
