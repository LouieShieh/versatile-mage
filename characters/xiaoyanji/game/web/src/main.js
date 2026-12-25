import * as THREE from 'three';
import { Character } from './character.js';
import { stage } from './stage.js';
import { Post } from './post.js';
import { Fire } from './fire.js';
import { Play } from './play.js';
import { ui } from './ui.js';
import { views } from './views.js';
import { embers } from './embers.js';

const TEST = location.hash.startsWith('#test'); const canvas = document.getElementById('c');
const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: TEST }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = true;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(27, 1, .08, 90), sun = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 8); const post = new Post(r), fire = new Fire(), chr = new Character();

async function start() {
  await Promise.all([chr.load(r.capabilities.getMaxAnisotropy()), fire.load()]); const u = chr.u; scene.add(stage(u), chr.root, chr.lines, chr.main, fire.mesh, embers(u));
  const N = 2048, shadow = new THREE.WebGLRenderTarget(N, N, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); u.tShadow.value = shadow.texture; u.uShTexel.value = 1 / N; u.uShN.value.set(sun.near, sun.far); let zrt; const far = new THREE.Color(1e3, 1e3, 1e3), black = new THREE.Color(0, 0, 0);
  let ratio = Math.min(devicePixelRatio || 1, 2); const size = () => { const w = innerWidth, h = innerHeight; r.setPixelRatio(ratio); r.setSize(w, h, false); const W = Math.round(w * ratio), H = Math.round(h * ratio); post.size(W, H, 4); zrt?.dispose(); zrt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); u.tDepth.value = zrt.texture; u.uRes.value.set(W, H); u.uLine.value = H / 1300; cam.aspect = w / h; if (!TEST && w > 820) cam.setViewOffset(w, h, 0, 34, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); }; // 画面往上挪一点，脚不会被按钮挡住 | nudge the picture up so the buttons never hide her feet
  addEventListener('resize', size); size();
  const play = new Play(chr, cam, fire, canvas); const view = views(scene, chr), panel = ui(play, chr, view.set); const L = new THREE.Vector3();
  const step = (dt) => { u.uT.value += dt; play.update(dt); chr.sync(); };
  const render = () => {
    // 主光跟着镜头方向走，这样从哪边看她都是亮面朝前 | the key light follows the camera heading, so she always reads well
    const y = play.lightYaw; L.set(-.40 * Math.cos(y) + .72 * Math.sin(y), .66, .72 * Math.cos(y) + .40 * Math.sin(y)).normalize(); u.uL.value.copy(L); const me = chr.root.position; const k = 1.02; sun.left = sun.bottom = -k; sun.right = sun.top = k; sun.position.set(me.x, me.y * .6 + .62, me.z).addScaledVector(L, 4); sun.lookAt(me.x, me.y * .6 + .62, me.z); sun.updateProjectionMatrix(); sun.updateMatrixWorld(true); u.uSM.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse);
    view.update(); fire.end(cam); r.setClearColor(far, 1); r.setRenderTarget(shadow); r.render(chr.depth, sun); r.setRenderTarget(zrt); r.render(chr.depth, cam); r.setClearColor(black, 1); r.setRenderTarget(post.rt); r.render(scene, cam); post.finish(.24);
  };
  document.getElementById('load').remove();
  if (TEST) { Object.assign(window, { demo: { step, render, play, chr, cam, THREE, u, panel, view, size: (a) => { ratio = a; size(); } } }); step(1 / 60); render(); return; }
  let last = performance.now(), slow = 0, avg = 16;
  r.setAnimationLoop((t) => { const dt = Math.min(.05, Math.max(.001, (t - last) / 1000)); avg += (t - last - avg) * .05; last = t; step(dt); render(); panel.fps(1000 / avg); if (avg > 26 && t > 4000) { if (++slow > 90 && ratio > .8) { ratio = Math.max(.75, ratio * .8); size(); slow = 0; } } else slow = 0; });
}
start().catch((e) => { console.error(e); document.getElementById('load').textContent = '打不开三维画面，请用新版 Chrome 或 Safari 再试 | Could not start 3D. Please try a recent Chrome or Safari.'; });
