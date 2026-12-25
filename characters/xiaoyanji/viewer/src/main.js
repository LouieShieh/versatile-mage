// 小炎姬六种形象：可转动、可并排比较 | Six Xiao Yanji designs: turn them, compare them side by side
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { MeshoptDecoder } from './meshopt.js';
import INFO from '../info.json';
import { GLB, BLINK } from './assets.js';

const $ = (s) => document.querySelector(s),
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const N = INFO.length,
  SPACING = 3.7,
  TEST = location.hash === '#test';
const canvas = $('#c');
const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
R.toneMapping = THREE.NeutralToneMapping;
R.toneMappingExposure = 1.22;
R.shadowMap.enabled = true;
R.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(24, 1, 0.1, 200),
  ctl = new OrbitControls(cam, canvas);
Object.assign(ctl, {
  enableDamping: true,
  dampingFactor: 0.08,
  enablePan: false,
  minDistance: 4,
  maxDistance: 60,
  minPolarAngle: 0.5,
  maxPolarAngle: 1.72,
});

// ---------- 背景：每款一个底色 | backdrop: one ground colour per design ----------
const bg = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      a: { value: new THREE.Color(INFO[0].ground[0]) },
      b: { value: new THREE.Color(INFO[0].ground[1]) },
      asp: { value: 1 },
      off: { value: new THREE.Vector2() },
    },
    vertexShader: 'varying vec2 u;void main(){u=position.xy;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:
      'varying vec2 u;uniform vec3 a,b;uniform float asp;uniform vec2 off;void main(){vec2 p=(u-off)*vec2(min(asp,1.6),1.);float d=smoothstep(0.,1.45,length(p*vec2(.85,.95)-vec2(0.,.08)));gl_FragColor=vec4(mix(a,b,d),1.);}',
  }),
);
bg.frustumCulled = false;
bg.renderOrder = -10;
scene.add(bg);

// ---------- 灯光：和 Blender 影棚一致 | lights matched to the Blender studio ----------
function studio() {
  // 柔光箱环境贴图 | softbox environment map
  const s = new THREE.Scene();
  s.background = new THREE.Color(0.1, 0.085, 0.1);
  const box = (x, y, z, w, h, c, i) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  box(-5, 5, 7, 5, 5, '#fff2e6', 7);
  box(7, 2, 5, 5, 6, '#ffdccc', 1.6);
  box(-6, 5, -6, 4, 6, '#ff9a55', 3.2);
  box(6, 4, -6, 4, 6, '#ff6a45', 2.8);
  box(0, 9, 0, 6, 6, '#fff4ea', 1.6);
  box(0, -8, 0, 20, 20, '#3a201c', 0.6);
  const p = new THREE.PMREMGenerator(R),
    t = p.fromScene(s, 0.03).texture;
  p.dispose();
  return t;
}
scene.environment = studio();
scene.environmentIntensity = 0.78;
const key = new THREE.DirectionalLight('#fff3e6', 2.0);
key.position.set(-5, 8, 8);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
key.shadow.radius = 6;
scene.add(key, key.target);
const fill = new THREE.DirectionalLight('#ffd9c8', 0.45);
fill.position.set(6, 3, 6);
scene.add(fill);
const rimL = new THREE.DirectionalLight('#ff9a50', 1.5);
rimL.position.set(-6, 6, -7);
const rimR = new THREE.DirectionalLight('#ff6038', 1.3);
rimR.position.set(6, 5, -6);
scene.add(rimL, rimR);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 30), new THREE.ShadowMaterial({ opacity: 0.34 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.07;
ground.receiveShadow = true;
scene.add(ground);

// ---------- 后期 | post ----------
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }),
  comp = new EffectComposer(R, rt);
comp.addPass(new RenderPass(scene, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.75, 0.86);
comp.addPass(bloom);
comp.addPass(new OutputPass());

// ---------- 模型 | models ----------
const time = { value: 0 },
  wind = { value: calm ? 0.25 : 1 };
const tuned = {
  skin: { clearcoat: 0.22, clearcoatRoughness: 0.2 },
  face: { clearcoat: 0.1, clearcoatRoughness: 0.3 },
  hair: { clearcoat: 0.35, clearcoatRoughness: 0.16 },
  cloth: { sheen: 0.25, sheenRoughness: 0.5 },
  gold: {},
  glow: {},
  glowsolid: {},
};
const EM = { face: 1.4, skin: 1, hair: 1.5, cloth: 1, gold: 1, glow: 1.15, glowsolid: 1.05 };
function dress(mesh) {
  const o = mesh.material,
    k = o.name.split('.')[0],
    alpha = k === 'glow';
  const m = new THREE.MeshPhysicalMaterial({
    name: k,
    map: o.map,
    emissiveMap: o.emissiveMap,
    emissive: '#ffffff',
    emissiveIntensity: EM[k] ?? 1,
    roughnessMap: o.roughnessMap,
    metalnessMap: o.metalnessMap,
    roughness: 1,
    metalness: 1,
    transparent: alpha,
    depthWrite: !alpha,
    side: alpha ? THREE.DoubleSide : THREE.FrontSide,
    ...(tuned[k] || {}),
  });
  if (m.sheen) m.sheenColor.set('#ffb090');
  for (const t of [m.map, m.emissiveMap, m.roughnessMap]) if (t) t.anisotropy = 8;
  if (mesh.geometry.attributes._sway) {
    // 头发、裙摆和火苗随风摆动 | hair, hems and flames sway
    const s = new THREE.Vector3(),
      q = new THREE.Vector3();
    mesh.updateWorldMatrix(true, false);
    mesh.matrixWorld.decompose(q, new THREE.Quaternion(), s);
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uT: time, uW: wind, uS: { value: s }, uO: { value: q } });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float _sway;uniform float uT,uW;uniform vec3 uS,uO;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        vec3 wp=position*uS+uO; float sw=_sway*uW; float ph=wp.y*2.3+wp.x*1.7+wp.z*1.1;
        vec3 dv=vec3(sin(uT*2.1+ph)*.040+sin(uT*4.7+ph*2.1)*.014, sin(uT*3.1+ph*1.6)*.018, cos(uT*1.8+ph*1.2)*.034)*sw; transformed+=dv/uS;`,
        );
    };
  }
  mesh.material = m;
  mesh.castShadow = !alpha && k !== 'glowsolid';
  mesh.receiveShadow = !alpha;
  if (alpha) mesh.renderOrder = 5;
  return m;
}
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register((p) => {
  p.textureLoader = new THREE.TextureLoader(p.options.manager);
  return { name: 'img' };
}); // 只用 <img> 读贴图 | decode textures through <img>
const bytes = (b64) => {
  const s = atob(b64),
    a = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return a.buffer;
};
const dolls = [];
async function load(i) {
  const g = await loader.parseAsync(bytes(GLB[i]), ''),
    root = new THREE.Group(),
    d = { root, i, next: 1.5 + Math.random() * 3, mats: {} };
  g.scene.updateWorldMatrix(true, true);
  const list = [];
  g.scene.traverse((m) => m.isMesh && list.push(m));
  for (const m of list) d.mats[m.material.name.split('.')[0]] = dress(m);
  root.add(g.scene);
  const f = d.mats.face;
  d.open = [f.map, f.emissiveMap];
  d.shut = new THREE.TextureLoader().load(BLINK[i], (t) => {
    t.flipY = false;
    t.colorSpace = THREE.SRGBColorSpace;
    t.channel = f.map.channel;
    t.needsUpdate = true;
  });
  root.position.x = (i - (N - 1) / 2) * SPACING;
  root.position.y = i === 5 ? 0.36 : 0;
  scene.add(root);
  dolls[i] = d;
}
function blink(d, on) {
  const f = d.mats.face;
  if (d.on === on) return;
  d.on = on;
  f.map = on ? d.shut : d.open[0];
  f.emissiveMap = on ? null : d.open[1];
  f.emissive.set(on ? '#3a1c10' : '#ffffff');
  f.needsUpdate = true;
}

// ---------- 视角与切换 | cameras and switching ----------
let cur = 1,
  all = false,
  spin = !calm,
  view = 'q',
  glide = null;
const VIEW = { q: [26, 5], front: [0, 3], side: [90, 3], back: [180, 5], face: [12, 1] };
const wide = () => innerWidth > 900; // 正数让出左边（文字），负数让出右边（按钮） | positive keeps the left clear for text, negative keeps the right clear for buttons
const panelW = () => (!wide() ? 0 : all ? -170 / innerWidth : 0.3),
  panelH = () => (wide() ? (all ? 0.13 : 0.1) : all ? 0.22 : 0.36),
  topH = () => (wide() ? (all ? 0.17 : 0) : 64 / innerHeight);
function frame(instant) {
  const [az, el] = all ? [0, 4] : VIEW[view],
    a = THREE.MathUtils.degToRad(az),
    e = THREE.MathUtils.degToRad(el),
    asp = cam.aspect,
    tan = Math.tan((cam.fov * Math.PI) / 360);
  let t, dist;
  const w = asp * (1 - Math.abs(panelW())),
    h = 1 - panelH() - topH();
  if (all) {
    const two = asp < 1.15;
    t = new THREE.Vector3(0, two ? -0.55 : 2.0, 0);
    dist = Math.max(((two ? 3 : N) * SPACING + (two ? 0.2 : 0.5)) / 2 / tan / w, (two ? 5.4 : 2.75) / tan / h);
  } else if (view === 'face') {
    t = new THREE.Vector3(dolls[cur].root.position.x, 2.66 + dolls[cur].root.position.y, 0);
    dist = Math.max(1.8 / tan / h, 1.6 / tan / w);
  } else {
    t = new THREE.Vector3(dolls[cur].root.position.x, 2.28, 0);
    dist = Math.max(2.95 / tan / h, 2.15 / tan / w);
  }
  const p = t.clone().add(new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(dist));
  if (instant) {
    cam.position.copy(p);
    ctl.target.copy(t);
    glide = null;
  } else glide = { t0: performance.now(), a: cam.position.clone().sub(ctl.target), b: p.clone().sub(t), ta: ctl.target.clone(), tb: t };
}
const sph = (v) => new THREE.Spherical().setFromVector3(v);
function step(now) {
  if (!glide) return;
  const u = Math.min(1, (now - glide.t0) / (calm ? 1 : 650)),
    k = 1 - (1 - u) ** 3,
    A = sph(glide.a),
    B = sph(glide.b);
  let dt = B.theta - A.theta;
  dt = Math.atan2(Math.sin(dt), Math.cos(dt));
  ctl.target.lerpVectors(glide.ta, glide.tb, k);
  cam.position
    .setFromSpherical(new THREE.Spherical(A.radius + (B.radius - A.radius) * k, A.phi + (B.phi - A.phi) * k, A.theta + dt * k))
    .add(ctl.target);
  if (u >= 1) glide = null;
}
// 并排时排一行，窄屏排两行 | line up in one row, or two rows on narrow screens
const homeX = (i) => (all && cam.aspect < 1.15 ? ((i % 3) - 1) * SPACING : (i - (N - 1) / 2) * SPACING),
  homeY = (i) => (i === 5 ? 0.36 : 0) + (all && cam.aspect < 1.15 && i > 2 ? -5.5 : 0);
function show() {
  dolls.forEach((d, i) => {
    d.root.visible = all || i === cur;
    d.root.position.x = homeX(i);
    d.root.rotation.y = all ? -THREE.MathUtils.degToRad(VIEW[view === 'face' ? 'q' : view][0]) : 0;
  });
  ground.visible = !(all && cam.aspect < 1.15);
}
const tint = { a: new THREE.Color(), b: new THREE.Color() };
function paint() {
  const d = INFO[cur];
  tint.a.set(all ? '#5b2a33' : d.ground[0]);
  tint.b.set(all ? '#1d0f17' : d.ground[1]);
  const s = document.documentElement.style;
  s.setProperty('--accent', all ? '#ffc065' : d.accent);
  s.setProperty('--ground', all ? '#1d0f17' : d.ground[1]);
  document.body.classList.toggle('all', all);
  $('#info').innerHTML = all
    ? `<h1>小炎姬 六种形象</h1><p class="en">Xiao Yanji, six designs</p>`
    : `<h1>${d.zh}</h1><p class="en">${d.en}</p><p class="line">${d.line[0]}<span>${d.line[1]}</span></p><h2>长相 <span>Look</span></h2><ul>${d.look.map((x, i) => `<li>${x}<span>${d.looken[i]}</span></li>`).join('')}</ul><h2>原著依据 <span>From the novel</span></h2><ul>${d.canon.map((c) => `<li><b>${c[0]}</b>　${c[1]}<span>${c[2]}: ${c[3]}</span></li>`).join('')}</ul>`;
  $('#info').scrollTop = 0;
  document.querySelectorAll('#pick button').forEach((b, i) => b.setAttribute('aria-pressed', !all && i === cur));
  $('#all').setAttribute('aria-pressed', all);
  $('#spin').setAttribute('aria-pressed', spin);
  document.querySelectorAll('#views button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === view));
}
function pick(i, jump) {
  const was = all;
  cur = i;
  all = false;
  if (!was && dolls[i]) {
    ctl.target.x = dolls[i].root.position.x;
  }
  show();
  paint();
  frame(jump);
  dolls[i].hop = performance.now();
}
function setAll(v) {
  all = v;
  if (v && view === 'face') view = 'q';
  show();
  paint();
  frame();
}
function setView(v) {
  view = v;
  if (all && v === 'face') all = false;
  spin = false;
  show();
  paint();
  frame();
}

function size() {
  const w = innerWidth,
    h = innerHeight,
    r = Math.min(devicePixelRatio, 2);
  R.setPixelRatio(r);
  R.setSize(w, h, false);
  comp.setPixelRatio(r);
  comp.setSize(w, h);
  cam.aspect = w / h;
  bg.material.uniforms.asp.value = w / h;
  if (dolls[cur]) {
    show();
    frame(true);
  }
  offset();
}
function offset() {
  const w = innerWidth,
    h = innerHeight,
    x = (panelW() * w) / 2,
    y = ((panelH() - topH()) * h) / 2;
  cam.setViewOffset(w, h, -x, y, w, h);
  bg.material.uniforms.off.value.set(panelW(), panelH() - topH());
  cam.updateProjectionMatrix();
}
let last = 0;
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  time.value += dt;
  step(now);
  ctl.update();
  offset();
  bg.material.uniforms.a.value.lerp(tint.a, 1 - Math.exp(-dt * 6));
  bg.material.uniforms.b.value.lerp(tint.b, 1 - Math.exp(-dt * 6));
  for (const d of dolls) {
    if (!d || !d.root.visible) continue;
    if (spin) d.root.rotation.y += dt * 0.45;
    d.next -= dt;
    if (d.next < 0) {
      blink(d, d.next > -0.13);
      if (d.next < -0.13) d.next = 2.2 + Math.random() * 3.6;
    }
    const base = homeY(d.i),
      h = d.hop ? (now - d.hop) / 420 : 2;
    d.root.position.y =
      base + (h < 1 && !calm ? Math.sin(h * Math.PI) * 0.22 : 0) + (calm ? 0 : Math.sin(time.value * 1.6 + d.i) * 0.012 + 0.012);
    const q = 1 + (calm ? 0 : Math.sin(time.value * 1.6 + d.i) * 0.004);
    d.root.scale.set(1 / q, q, 1 / q);
  }
  key.target.position.set(all ? 0 : dolls[cur].root.position.x, 1.8, 0);
  key.position.set(key.target.position.x - 5, 9.8, 8);
  const S = all ? 13 : 4;
  if (key.shadow.camera.right !== S) {
    Object.assign(key.shadow.camera, { left: -S, right: S, top: S * (all ? 0.5 : 1), bottom: -S * (all ? 0.5 : 1), near: 1, far: 30 });
    key.shadow.camera.updateProjectionMatrix();
  }
  comp.render(dt);
}
(async () => {
  $('#pick').innerHTML = INFO.map(
    (d, i) => `<button id="p${i}" aria-pressed="false" style="--g:${d.ground[0]}"><img alt="" src="${THUMB[i]}"><b>${d.zh}</b></button>`,
  ).join('');
  for (let i = 0; i < N; i++) {
    $('#load b').style.width = `${(i / N) * 100}%`;
    await load(i);
    await new Promise((r) => setTimeout(r));
  }
  $('#load').remove();
  tint.a.set(INFO[cur].ground[0]);
  size();
  const h = INFO.findIndex((d) => d.key.slice(3) === location.hash.slice(1));
  pick(h < 0 ? cur : h, true);
  dolls[cur].hop = 0;
  bg.material.uniforms.a.value.copy(tint.a);
  bg.material.uniforms.b.value.copy(tint.b);
  document.querySelectorAll('#pick button').forEach((b, i) => (b.onclick = () => pick(i)));
  $('#all').onclick = () => setAll(!all);
  $('#spin').onclick = () => {
    spin = !spin;
    paint();
  };
  document.querySelectorAll('#views button').forEach((b) => (b.onclick = () => setView(b.dataset.v)));
  addEventListener('keydown', (e) => {
    if (e.key >= '1' && e.key <= '6') pick(+e.key - 1);
    else if (e.key === 'ArrowRight') pick((cur + 1) % N);
    else if (e.key === 'ArrowLeft') pick((cur + N - 1) % N);
  });
  addEventListener('resize', size);
  ctl.addEventListener('start', () => {
    glide = null;
  });
  window.__v = {
    pick,
    setAll,
    setView,
    tick,
    dolls,
    blink,
    get cur() {
      return cur;
    },
    set spin(v) {
      spin = v;
    },
  };
  document.body.dataset.ready = 1;
  if (!TEST) R.setAnimationLoop(tick);
})();
import { THUMB } from './assets.js';
