// 看模型的四种方式：成品、白模、线框、骨骼 | Four ways to look at the model: final, clay, wireframe, skeleton.
import * as THREE from 'three';

const COL = { hair: [1, .62, .22], skirt: [1, .36, .55], other: [.36, .86, 1] };
export function views(scene, chr) {
  const wire = new THREE.Group(); wire.visible = false; scene.add(wire);
  for (const k in chr.meshes) { const s = chr.meshes[k], b = chr.toon.main[k], m = new THREE.ShaderMaterial({ vertexShader: b.vertexShader.replace('v.z+uLift', 'v.z+.0025'), fragmentShader: 'void main(){ gl_FragColor=vec4(.42,.16,.24,1.); }', uniforms: b.uniforms, defines: { ...b.defines, LIFT: 1 }, wireframe: true }); const x = new THREE.SkinnedMesh(s.geometry, m); x.bind(s.skeleton, new THREE.Matrix4()); x.frustumCulled = false; if (chr.morph && s.morphTargetInfluences) x.morphTargetInfluences = chr.morph; wire.add(x); }
  const segs = []; for (const b of chr.bones) { const k = b.name.startsWith('hair') ? 'hair' : /^(skirt|bow)/.test(b.name) ? 'skirt' : 'other'; const ch = b.children.filter((c) => c.isBone); if (b.name !== 'root') for (const c of ch) if (!/^(hair|skirt|bow|flower)/.test(c.name) || /^(hair|skirt|bow)/.test(b.name)) segs.push([b, c, null, k]); if (b.userData.tip) segs.push([b, null, new THREE.Vector3().fromArray(b.userData.tip), k]); }
  const n = segs.length, pos = new Float32Array(n * 6), col = new Float32Array(n * 6); segs.forEach((s, i) => { col.set(COL[s[3]], i * 6); col.set(COL[s[3]].map((x) => x * .55 + .1), i * 6 + 3); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const o = { depthTest: false, transparent: true, vertexColors: true }; const bones = new THREE.Group(); bones.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial(o)), new THREE.Points(g, new THREE.PointsMaterial({ ...o, size: 7, sizeAttenuation: false }))); bones.children.forEach((x) => { x.frustumCulled = false; x.renderOrder = 50; }); bones.visible = false; scene.add(bones); const v = new THREE.Vector3();
  return {
    set(k) { chr.u.uMode.value = { color: 0, clay: 1, wire: 2, bone: 1 }[k]; chr.lines.visible = k !== 'wire'; wire.visible = k === 'wire'; bones.visible = k === 'bone'; },
    update() { if (!bones.visible) return; segs.forEach(([a, b, t], i) => { v.setFromMatrixPosition(a.matrixWorld).toArray(pos, i * 6); (b ? v.setFromMatrixPosition(b.matrixWorld) : v.copy(t).applyMatrix4(a.matrixWorld)).toArray(pos, i * 6 + 3); }); g.attributes.position.needsUpdate = true; },
  };
}
