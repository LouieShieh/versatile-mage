// 空气里慢慢上升的火星 | Embers slowly rising through the air.
import * as THREE from 'three';

export function embers(u, n = 90) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) a[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: u.uT, uMe: u.uMe, uRes: u.uRes },
    vertexShader: 'uniform float uT; uniform vec3 uMe; uniform vec2 uRes; varying float a; void main(){ vec3 r=position; vec3 p=vec3(r.x*9.-4.5,0.,r.z*9.-4.5); p.xz=mod(p.xz-uMe.xz+4.5,9.)-4.5+uMe.xz; float y=fract(r.y+uT*(.018+.03*r.x)); p.y=y*3.4; p.x+=sin(uT*.7+r.z*40.)*.12; a=smoothstep(0.,.1,y)*smoothstep(1.,.6,y)*(.55+.45*sin(uT*3.+r.x*60.)); vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(uRes.y*.012*(.5+r.z)/-v.z,1.,uRes.y*.012); }',
    fragmentShader: 'varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.72,.40)*a*smoothstep(.5,.08,d)*.8,1.); }' })); m.frustumCulled = false; m.renderOrder = 15; return m;
}
