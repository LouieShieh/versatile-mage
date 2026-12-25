import * as THREE from 'three';
// 地狱火石：黑色巨石，裂缝里全是熔火，一边翻滚一边坠落（1114、1119、1168 章）| The Hellfire stone: a huge black rock with molten fire in every crack, tumbling as it falls (ch. 1114, 1119, 1168)
export function makeStone(scene, noise) {
  const g = new THREE.IcosahedronGeometry(1, 24), u = { tNoise: { value: noise }, uHot: { value: 1 }, uTime: { value: 0 }, uEdge: { value: new THREE.Vector3() }, uCore: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3(0, -1, 0) } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u,
    vertexShader: `precision highp sampler3D; uniform sampler3D tNoise; out vec3 vO,vW; out float vH; void main(){ vec3 n=normalize(position); vec4 a=textureLod(tNoise,n*.21+.3,0.), b=textureLod(tNoise,n*.55+.7,0.); float h=(a.r-.5)*.95+(b.g-.37)*.42+(b.a-.6)*.16; h=floor(h*7.+.5*b.r)/7.*.55+h*.45; vH=h; vO=n; vec4 w=modelMatrix*vec4(n*(1.+h),1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `precision highp float; precision highp sampler3D; uniform sampler3D tNoise; uniform float uHot,uTime; uniform vec3 uEdge,uCore,uDir; in vec3 vO,vW; in float vH; out vec4 o;
      void main(){ vec3 N=normalize(cross(dFdx(vW),dFdy(vW))); vec4 a=texture(tNoise,vO*.62+.1), b=texture(tNoise,vO*1.9+.4), c=texture(tNoise,vO*5.); float cr=pow(smoothstep(.70,.97,a.a),1.6)+.55*pow(smoothstep(.74,.98,b.a),1.8); float front=smoothstep(-.35,.95,dot(N,uDir));
        vec3 rock=vec3(.020,.016,.014)*(.6+c.g)*(.5+.5*max(0.,dot(N,-uDir)));
        float t=cr*(1.1+.4*sin(uTime*4.+a.r*30.))+front*front*front*(.35+.55*b.g)+(.42-c.g)*.25*front-vH*.8; t=max(t-.12,0.); o=vec4(rock+mix(uEdge,uCore,smoothstep(.1,.9,t))*t*t*7.*uHot,1.); }` }));
  m.visible = false; m.frustumCulled = false; scene.add(m); return m;
}
