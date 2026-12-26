import * as THREE from 'three';
import { P, DEFAULTS } from './params.js';
import { makeNoise } from './noise.js';
import { VolumeSet } from './volumes.js';
import { Pipeline } from './post.js';
import { Sparks } from './sparks.js';
import { World } from './world.js';
import { Mage } from './mage.js';
import { Spell } from './spell.js';
import { StarTrack } from './startrack.js';
import { Sound } from './audio.js';
import { loadFlipbooks } from './fx/flipbook.js';
import { FireLayers } from './fx/firesprites.js';
import { FIRES } from './fx/palette.js';
import { SkyFire } from './skyfire/skyfire.js';
import { chartAt, LINK_END } from './skyfire/constellation.js';
import { Companion, EMOTES } from './companion.js';

const $ = (s) => document.querySelector(s), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, sm = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const TEST = location.hash === '#test';

// 五个可选技能 | The five selectable skills
const SKILLS = [
  { id: 'burst', zh: '火滋·爆裂', en: 'Fire Burst: Blast', lv: '初阶 Basic' }, { id: 'rain', zh: '天焰葬礼·焰雨', en: 'Skyfire Burial: Flame Rain', lv: '高阶一级 Advanced I' },
  { id: 'stone', zh: '天焰葬礼·地狱火', en: 'Skyfire Burial: Hellfire', lv: '高阶二级 Advanced II' }, { id: 'flower', zh: '天焰葬礼·千瓣焰花', en: 'Skyfire Burial: Thousand-Petal Bloom', lv: '高阶三级 Advanced III' }, { id: 'sword', zh: '天焰葬礼·炎姬剑羽', en: 'Skyfire Burial: Flame Belle Sword Feathers', lv: '高阶四级 Advanced IV' },
];
async function start() {
  const canvas = $('#c');
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) { $('#load').textContent = '这个浏览器不支持所需的 3D 功能（WebGL2），请换新版 Chrome 或 Safari 打开。 | This browser lacks the required 3D support (WebGL2). Please use a recent Chrome or Safari.'; return; }
  gl.getExtension('OES_texture_float_linear');
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, 0.06, 620), noise = makeNoise(64);
  const world = new World(scene, noise), vols = new VolumeSet(noise), sparks = new Sparks(9000), mage = new Mage(scene), sound = new Sound(), pipe = new Pipeline(renderer), fire = new FireLayers(await loadFlipbooks(), noise);
  const player = { center: () => mage.pos.clone().add(V(0, 1.0, 0)), onBlast: (h) => { const f = h.impulse.length(); if (f < .4) return; mage.vel.add(h.impulse); mage.vel.y = Math.max(mage.vel.y, 0) + f * .42; if (mage.vel.y > .8) { mage.ground = false; mage.pos.y += .02; } mage.stagger = Math.max(mage.stagger, cl(f / 9) * .6); mage.wind.copy(h.impulse).multiplyScalar(.35); trauma = Math.max(trauma, cl(f / 9)); } };
  const bodies = [player]; const spell = new Spell({ scene, vols, sparks, world, mage, sound, bodies }), sky = new SkyFire({ scene, vols, sparks, world, mage, sound, bodies, noise }); let skill = 1; const cur = () => skill ? sky : spell;
  // 小炎姬读不出来时（很旧的浏览器）照样能放技能 | If Xiao Yanji cannot be loaded (very old browsers), the skills still work
  const yan = await Companion.load({ scene, renderer, world }).catch((e) => { console.warn(e); return null; }); if (yan) bodies.push(yan);

  // ---------- 状态 | State ----------
  const FPV = 3, VIEWS = [0, FPV, 1, 2]; // 视角：0 肩后，3 第一人称，1 正面，2 落点；按 V 依次切换 | Views: 0 over the shoulder, 3 first person, 1 front, 2 impact; V cycles through them
  let yaw = 0, pitch = -.06, view = 0, trauma = 0, fovKick = 0, slowOn = false, slow = 1, hit = 0, time = 0, started = false, locked = false, panel = false, cine = null, quality = 0, qAuto = true, lookUp = 0, ca = 0;
  const keys = {}; let mx = 0, my = 0, edge = 0; const camP = V(0, 1.7, -4), camQ = new THREE.Quaternion(), look = V(), shk = V();
  let seed = 1; const jn = (t, k) => Math.sin(t * 1.0 + k * 12.9) * .5 + Math.sin(t * 2.3 + k * 4.1) * .3 + Math.sin(t * 5.1 + k * 7.7) * .2;
  spell.events = {
    boom: (e, d) => { const n = cl(1 - d / 45); trauma = Math.min(1.2, trauma + (.25 + .95 * n * n) * P.shake); fovKick = 7 * n * n; ca = .012 * n; if (d < 60 && !cine) hit = .045; yan?.event('boom'); ui.info(e); if (cine) cine.boom = 0; },
    ignite: () => { trauma = Math.max(trauma, .16 * P.shake); if (cine) cine.ign = 0; }, launch: () => { trauma = Math.max(trauma, .22 * P.shake); fovKick = Math.max(fovKick, 2.5); yan?.event('launch'); if (cine) cine.fly = 0; }, star: (i) => ui.star(i),
  };

  sky.events = {
    star: () => {}, linked: () => { trauma = Math.max(trauma, .12 * P.shake); }, ignite: () => { trauma = Math.max(trauma, .22 * P.shake); if (cine) cine.ign = 0; }, launch: () => { trauma = Math.max(trauma, .45 * P.shake); fovKick = Math.max(fovKick, 4); yan?.event('launch'); if (cine) cine.fly = 0; },
    burst: () => { trauma = Math.min(1.2, trauma + .5 * P.shake); ca = .006; yan?.event('burst'); if (cine) cine.boom = 0; }, fall: () => { ui.shout(); if (cine) cine.fall = 0; }, thud: (d, k) => { trauma = Math.min(1, trauma + k * cl(1 - d / 90) * P.shake); },
    stone: () => { if (cine) cine.rock = 0; }, hit: (r, d) => { trauma = Math.min(1.5, trauma + (.55 + .9 * cl(1 - d / 160)) * P.shake); ca = .014; fovKick = 6; yan?.event('burst'); if (!cine) hit = .06; if (cine) cine.hit = 0; }, fire: (f) => { fire.setFire(f); sparks.u.uEdge.value.set(...f.edge); sparks.u.uCore.value.set(...f.core); },
  }; sky.setFire(P.fire);

  // ---------- 尺寸与画质 | Size and quality ----------
  const QL = [{ n: '高 High', d: 1.5, v: 620e3, q: 1 }, { n: '中 Medium', d: 1.15, v: 380e3, q: .6 }, { n: '低 Low', d: .85, v: 210e3, q: .25 }, { n: '极低 Very low', d: .6, v: 120e3, q: 0 }];
  let W = 0, HH = 0;
  function resize() {
    const w = innerWidth, h = innerHeight; const q = QL[quality]; const dpr = Math.min(window.devicePixelRatio || 1, q.d); W = Math.round(w * dpr); HH = Math.round(h * dpr);
    if (!W || !HH) return; renderer.setSize(W, HH, false); pipe.volScale = Math.min(.5, Math.sqrt(q.v / (W * HH))); pipe.qual = q.q; pipe.resize(W, HH); cam.aspect = W / HH; cam.updateProjectionMatrix();
  }
  addEventListener('resize', resize);

  // ---------- 界面 | Interface ----------
  const dots = Array.from({ length: 7 }, () => { const i = document.createElement('i'); $('#dots').append(i); return i; });
  const ui = {
    star: () => {}, info: (e) => { if (cine) return; $('#dist').textContent = `落点 Impact ${spell.last.dist.toFixed(1)} 米 m`; $('#dist').className = 'on'; clearTimeout(ui.t); ui.t = setTimeout(() => ($('#dist').className = ''), 1800); },
    shout: () => { const e = $('#shout'); e.className = ''; void e.offsetWidth; e.className = 'on'; },
    skill: () => { document.querySelectorAll('[data-skill]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.skill === skill)); document.querySelectorAll('[data-for]').forEach((b) => { b.hidden = (b.dataset.for === 'burst') !== (skill === 0) ; if (b.dataset.for === 'rain') b.hidden = skill !== 1; if (b.dataset.for === 'sky') b.hidden = skill === 0; }); },
    tick: () => { const q = cur(), c = q.state === 'cast', h = q.state === 'hold'; dots.forEach((d, i) => { const on = h || (c && q.u > (skill ? chartAt(i + 1) - .012 : StarTrack.lockAt(i))); d.className = on ? (h || q.u > (skill ? LINK_END : StarTrack.CONV) ? 'on hot' : 'on') : ''; }); $('#dots').className = c || h ? 'show' : ''; $('#cross').style.opacity = started && !cine && (view === 0 || view === FPV) ? 1 : 0;
      const s = []; if (slowOn) s.push(['慢放中（Q 恢复）', 'Slow motion (Q to resume)']); if (sky.raining() && !cine) s.push(['按住左键：继续送火，雨不停　按住右键：火云集中到准星　X：收火', 'Hold LMB: feed the rain   Hold RMB: pour on the crosshair   X: dismiss']); if (P.detonate === 'manual' && !skill) s.push(spell.armed() ? ['火团待爆：按 F 或右键握拳', 'Fireball armed: press F or right-click'] : ['手动引爆模式', 'Manual detonation']); if (cine) s.push(['自动演示中（C 退出）', 'Auto demo (C to exit)']); if (view === FPV && !cine) s.push(['第一人称视角', 'First-person view']); if (view === 1) s.push(['正面视角', 'Front view']); if (view === 2) s.push(['落点视角', 'Impact view']); if (yan?.asked) s.push([`小炎姬：${yan.asked.zh}`, `Xiao Yanji: ${yan.asked.en}`]); const x = [0, 1].map((i) => s.map((p) => p[i]).join('　')).join('\n'); if ($('#stat').textContent !== x) $('#stat').textContent = x; },
  };
  const SL = [['outerR', '火浪外圈半径|Outer radius', 1, 12, .5, '米 m'], ['coreR', '中心火球半径|Core radius', .3, 4, .1, '米 m'], ['castTime', '释放时间|Cast time', .2, 4, .1, '秒 s'], ['speed', '飞行速度|Flight speed', 10, 100, 5, '米/秒 m/s'], ['push', '冲击力|Blast force', 0, 30, 1, ''], ['hush', '爆前停顿|Hush before blast', 0, .6, .02, '秒 s'], ['slow', '慢放倍率|Slow-motion rate', .05, .6, .05, '倍 ×'], ['flash', '闪光强度|Flash', 0, 1.5, .1, ''], ['shake', '镜头震动|Camera shake', 0, 1.5, .1, ''], ['volume', '音量|Volume', 0, 1, .05, '']];
  const SL2 = [['skyR', '覆盖半径|Radius', 40, 125, 5, '米 m'], ['skyH', '火云高度|Cloud height', 25, 90, 1, '米 m'], ['skyCast', '画星座时间|Constellation time', .5, 8, .1, '秒 s'], ['rainT', '火雨持续|Rain duration', 3, 30, 1, '秒 s'], ['rainK', '火雨密度|Rain density', .2, 1.8, .1, '倍 ×'], ['dropS', '火滴大小|Drop size', .5, 3, .1, '倍 ×'], ['seaT', '火海燃烧|Sea burn time', 3, 40, 1, '秒 s'], ['flameH', '火焰高度|Flame height', 3, 26, 1, '米 m'], ['stoneR', '地狱火石半径|Stone radius', 2, 10, .5, '米 m'], ['stoneW', '地狱火冲击波|Hellfire shockwave', 30, 110, 5, '米 m'], ['swordL', '炎剑长度|Sword length', 5, 24, 1, '米 m'], ['swordW', '炎剑散布|Sword spread', 10, 80, 5, '米 m']]; const ALL = [...SL, ...SL2];
  const fmt = (v, s) => (+v).toFixed(s < .1 ? 2 : s < 1 ? 1 : 0);
  const mkS = (L) => L.map(([k, n, a, b, s]) => `<label for="p-${k}"><span>${n.replace('|', '<span class="en" lang="en">')}</span></span><output id="o-${k}"></output><input id="p-${k}" type="range" min="${a}" max="${b}" step="${s}"></label>`).join(''); const COM = ['slow', 'flash', 'shake', 'volume']; $('#sl').innerHTML = mkS(SL.filter((x) => !COM.includes(x[0]))); $('#sl2').innerHTML = mkS(SL2); $('#sl3').innerHTML = mkS(SL.filter((x) => COM.includes(x[0])));
  $('#fires').innerHTML = FIRES.map((f, i) => `<button data-fire="${i}">${f.zh}<span class="en" lang="en">${f.en}</span></button>`).join('');
  const sync = () => { document.querySelectorAll('[data-fire]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.fire === P.fire)); if (sky.fire !== FIRES[P.fire]) sky.setFire(P.fire); for (const [k, , , , s, u] of ALL) { $('#p-' + k).value = P[k]; $('#o-' + k).textContent = fmt(P[k], s) + (u ? ' ' + u : ''); } document.querySelectorAll('[data-cast]').forEach((b) => b.setAttribute('aria-pressed', Math.abs(P.castTime - b.dataset.cast) < .01)); document.querySelectorAll('[data-det]').forEach((b) => b.setAttribute('aria-pressed', P.detonate === b.dataset.det)); document.querySelectorAll('[data-q]').forEach((b) => b.setAttribute('aria-pressed', qAuto ? b.dataset.q === 'auto' : +b.dataset.q === quality)); $('#rng').checked = P.showRange; $('#yon').checked = !!yan?.on; sound.setVol(P.volume); };
  if (yan) { $('#yan').innerHTML = EMOTES.map((e) => `<button data-act="${e.id}"${e.ch ? ` title="小说第 ${e.ch} 章 | Novel ch. ${e.ch}"` : ''}>${e.zh}<span class="en" lang="en">${e.en}</span></button>`).join(''); document.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => { yan.do(b.dataset.act); sync(); })); $('#yon').addEventListener('change', (e) => yan.toggle(e.target.checked)); } else document.querySelectorAll('[data-yan]').forEach((b) => { b.hidden = true; });
  document.querySelectorAll('[data-fire]').forEach((b) => b.addEventListener('click', () => { P.fire = +b.dataset.fire; sync(); }));
  for (const [k] of ALL) $('#p-' + k).addEventListener('input', (e) => { P[k] = +e.target.value; if (k === 'coreR' && P.outerR < P.coreR) P.outerR = P.coreR; if (k === 'outerR' && P.coreR > P.outerR) P.coreR = P.outerR; sync(); });
  document.querySelectorAll('[data-cast]').forEach((b) => b.addEventListener('click', () => { P.castTime = +b.dataset.cast; sync(); })); document.querySelectorAll('[data-det]').forEach((b) => b.addEventListener('click', () => { P.detonate = b.dataset.det; sync(); }));
  document.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => { qAuto = b.dataset.q === 'auto'; quality = qAuto ? 0 : +b.dataset.q; resize(); sync(); })); $('#rng').addEventListener('change', (e) => { P.showRange = e.target.checked; }); $('#reset').addEventListener('click', () => { Object.assign(P, DEFAULTS); sync(); });
  const setPanel = (v) => { panel = v; $('#panel').hidden = !v; document.body.classList.toggle('set', v && innerWidth > 1100); document.activeElement?.blur?.(); if (v && document.pointerLockElement) document.exitPointerLock(); if (!v) grab(); };
  $('#close').addEventListener('click', () => setPanel(false)); $('#gear').addEventListener('click', (e) => { e.stopPropagation(); setPanel(!panel); });
  const grab = () => { if (!started || cine) return; try { const p = canvas.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* 没有鼠标锁定时改用光标直接转向 | If pointer lock is unavailable, turn with the cursor directly instead */ } };
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; if (!locked) { if (spell.state === 'cast') spell.wantThrow = false; sky.pouring = false; if (sky.state === 'feed') sky.release(); for (const k in keys) keys[k] = false; } $('#re').hidden = locked || panel || !started || !!cine || !hadLock; if (locked) hadLock = true; });
  let hadLock = false; new ResizeObserver(() => { $('#skills').style.bottom = $('#keys').offsetHeight + 28 + 'px'; }).observe($('#keys')); // 按键提示折成几行都不会盖住技能按钮 | However many lines the key hints wrap to, they never cover the skill buttons
  const begin = (auto) => { if (started) return; started = true; attract(false); sound.init(); sound.c?.resume?.(); sound.setVol(P.volume); $('#start').hidden = true; $('#hud').hidden = false; if (auto) runCine(); else grab(); };
  $('#go').addEventListener('click', () => begin(false)); $('#auto').addEventListener('click', () => begin(true));

  // 开始画面：人物双手托火站在右侧 | Start screen: the character stands on the right with fire in both hands
  const attract = (on) => { if (on) { sky.state = 'hold'; sky.u = 2; sky.g = 1; sky.ht = 0; sky.want = false; sky.handK = 1; mage.set('sky'); mage.lift = .62; mage.eye = 1; } else { spell.clear(); sky.clear(); mage.set('idle'); camP.set(.7, 1.9, -3.4); } };
  // ---------- 操作 | Controls ----------
  canvas.addEventListener('mousedown', (e) => { if (!started || cine) return; if (!locked) { grab(); if (hadLock) return; } if (e.button === 0) cur().press(); if (e.button === 2) alt(true); });
  addEventListener('mouseup', (e) => { if (cine) return; if (e.button === 0) cur().release(); if (e.button === 2) sky.focus(false); }); addEventListener('contextmenu', (e) => e.preventDefault());
  const alt = () => { if (skill) { if (!sky.focus(true)) sky.cancel(); } else if (spell.armed()) spell.detonateAll(); else spell.cancel(); };
  const pick = (i) => { if (i === skill || cine) return; cur().cancel(); skill = i; if (i) sky.form = SKILLS[i].id; ui.skill(); }; document.querySelectorAll('[data-skill]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); pick(+b.dataset.skill); }));
  addEventListener('mousemove', (e) => { if (!started || panel || cine) return; if (!locked) { const x = e.clientX / innerWidth; edge = x < .06 ? 1 : x > .94 ? -1 : 0; } const k = .0021; yaw -= cl(e.movementX, -160, 160) * k; pitch = cl(pitch - cl(e.movementY, -160, 160) * k, -1.25, 1.35); });
  const CODES = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', KeyA: 'l', KeyD: 'r', ArrowDown: 'b', ArrowLeft: 'tl', ArrowRight: 'tr', ShiftLeft: 'run', ShiftRight: 'run' };
  addEventListener('keydown', (e) => {
    if (!started) { if (e.code === 'Enter') begin(false); return; } if (e.target.tagName === 'INPUT' && e.code !== 'Tab') return; if (e.metaKey || e.ctrlKey) return;
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.repeat) return;
    if (e.code === 'KeyC') { cine ? endCine() : runCine(); return; } if (cine) return; if (CODES[e.code]) keys[CODES[e.code]] = true;
    if (/^Digit[1-5]$/.test(e.code)) pick(+e.code[5] - 1); if (e.code === 'KeyX') sky.dismiss(); if (e.code === 'KeyE') cur().press(); if (e.code === 'KeyF') alt(); if (e.code === 'KeyQ') slowOn = !slowOn; if (e.code === 'KeyT') { yan?.next(); sync(); } if (e.code === 'KeyH') { yan?.toggle(); sync(); } if (e.code === 'KeyV') view = VIEWS[(VIEWS.indexOf(view) + 1) % VIEWS.length]; if (e.code === 'KeyR') { spell.clear(); sky.clear(); mage.set('idle'); mage.pos.set(0, 0, 0); mage.vel.set(0, 0, 0); yaw = 0; pitch = -.06; yan?.place(beside()); }
    if (e.code === 'Tab') setPanel(!panel); if (e.code === 'KeyG') { P.showRange = !P.showRange; sync(); } if (e.code === 'KeyM') { P.detonate = P.detonate === 'manual' ? 'contact' : 'manual'; sync(); } if (e.code === 'Space' && mage.ground) { mage.vel.y = 5.0; mage.ground = false; }
  });
  addEventListener('keyup', (e) => { if (CODES[e.code]) keys[CODES[e.code]] = false; if (e.code === 'KeyE' && !cine) cur().release(); if (e.code === 'KeyF') sky.focus(false); }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  // ---------- 自动演示：一套固定镜头，把整个过程看清楚 | Auto demo: a fixed set of camera shots that shows the whole process clearly ----------
  let saved = null;
  function runCine() { spell.clear(); sky.clear(); saved = { skyCast: P.skyCast, rainT: P.rainT, yaw, pitch, view, cast: P.castTime, det: P.detonate, p: mage.pos.clone(), slowOn }; slowOn = false; P.castTime = 2.4; P.detonate = 'contact'; mage.pos.set(0, 0, 0); mage.vel.set(0, 0, 0); mage.yaw = yaw = 0; mage.set('idle'); cine = { t: 0, ign: -1, fly: -1, boom: -1, fall: -1, rock: -1, hit: -1, first: true, Z: 24 }; if (skill) { P.skyCast = skill === 1 ? 3.6 : 2.4; P.rainT = skill === 1 ? 10 : 9; } if (document.pointerLockElement) document.exitPointerLock(); document.body.classList.add('cine'); yan?.place(beside()); }
  function endCine() { if (!cine) return; P.castTime = saved.cast; P.skyCast = saved.skyCast; P.rainT = saved.rainT; P.detonate = saved.det; view = saved.view; slowOn = saved.slowOn; pitch = saved.pitch; mage.set('idle'); if (spell.busy()) spell.cancel(); if (sky.busy()) sky.cancel(); cine = null; camP.set(0, 1.9, -4); document.body.classList.remove('cine'); $('#re').hidden = !hadLock; }
  // 天焰葬礼的镜头：绕星座 -> 双手 -> 仰拍火团上天、火云铺开 -> 第一滴落下 -> 远看三层（云、雨、海） -> 火海之中 -> 俯拍 | Shots for Skyfire Burial: around the constellation -> the hands -> looking up as the fire rises and the cloud spreads -> the first drop -> a wide view of all three tiers (cloud, rain, sea) -> inside the sea of fire -> from above
  const shot = (px, py, pz, lx, ly, lz, f) => { camP.set(px, py, pz); look.set(lx, ly, lz); cam.fov = f; }, mv = (k, a, b) => a + (b - a) * k;
  function skyCine(rdt, dt) {
    const c = cine, a = c.t; c.t += dt; for (const k of ['ign', 'fly', 'boom', 'fall', 'rock', 'hit']) if (c[k] >= 0) c[k] += dt; if (a < .3 && c.t >= .3) { sky.aim.set(sky.form === 'sword' ? 4 : 8, 0, sky.form === 'sword' ? 62 : 78); sky.press(); } const H = sky.form === 'flower' ? P.skyH * 1.25 : P.skyH; let s = 1;
    if (c.ign < 0) { const k = sm(c.t / (P.skyCast * 1.24 + .3)), an = mv(k, 2.5, .22), b = sky.form === 'sword' ? 1.85 : 1, r = mv(k, 6.6, 4.1) * b; shot(Math.sin(an) * r, mv(k, 2.7, .95), Math.cos(an) * r, 0, mv(k, 1.75, 1.62) * (b * .5 + .5), 0, 54); }
    else if (c.fly < 0) { const k = sm(c.ign / 1.7), an = mv(k, .42, .08); shot(Math.sin(an) * 1.75, mv(k, 1.22, 1.40), Math.cos(an) * 1.75, 0, mv(k, 1.40, 1.62), 0, 50); s = .85; if (c.ign > 1.75 && sky.state === 'hold') { sky.held = false; sky.push(); } if (sky.state === 'push') { shot(2.6, .55, 3.9, 0, 2.0, 0, 56); s = .6; } }
    else if (c.boom < 0) { const o = sky.orb.p, k = sm(c.fly / .7); shot(2.9, .55, -5.2, mv(k, 0, o.x), Math.min(o.y * .80 + .8, H), mv(k, 0, o.z), 62); s = c.fly < .25 ? .6 : 1; }
    else if (sky.form === 'rain') {
      const f = c.fall; if (f < 0) { const k = sm(c.boom / 1.9); shot(mv(k, 2.9, 3.4), .55, mv(k, -5.2, -7.6), 1, mv(k, H * .85, 25), mv(k, 6, 20), mv(k, 62, 76)); }
      else if (f < 2.6) { const k = sm(f / 2.6); shot(mv(k, 2.4, 2.0), mv(k, 1.5, 1.75), mv(k, -5.0, -4.2), mv(k, 3.6, 4.4), mv(k, 7.5, 4.2), 16, 62); s = f < 1.2 ? 1 : .8; }
      else if (f < 7.0) { const k = (f - 2.6) / 4.4, an = mv(k, -2.25, -1.72), r = mv(k, 205, 180); shot(Math.sin(an) * r, mv(k, 16, 27), Math.cos(an) * r, 0, mv(k, 29, 25), 0, 47); }
      else if (f < 11) { if (f < 9.8 && sky.state === 'idle') { sky.press(); sky.mage.at = 1; } if (f > 9.9 && sky.state === 'feed') sky.release(); const k = (f - 7) / 4, an = mv(k, .55, -.15); shot(Math.sin(an) * mv(k, 7.2, 5.2), mv(k, 1.15, 1.45), Math.cos(an) * mv(k, 7.2, 5.2), 0, mv(k, 2.6, 2.1), 0, 58); s = .8; }
      else if (f < 15) { const k = sm((f - 11) / 4), an = mv(k, 2.7, 3.4); shot(Math.sin(an) * mv(k, 34, 62), mv(k, 13, 30), Math.cos(an) * mv(k, 34, 62), 0, mv(k, 5, 3), 0, 60); }
      else { const k = sm((f - 15) / 5); shot(mv(k, -1.6, -2.6), mv(k, 1.6, 2.3), mv(k, -4.0, -6.8), 0, mv(k, 2.6, 4.2), 14, 60); if (f > 21) { endCine(); return 1; } }
    } else if (sky.form === 'stone') {
      const T = sky.rock.to; if (c.hit < 0) { if (c.rock < 0) shot(2.9, .55, -5.2, 0, H * .85, 6, 62); else { const r = sky.rock, k = sm(c.rock / 1.4), e = sky.rock.k || 0; shot(mv(k, 2.9, 1.9), mv(k, .55, 1.55), mv(k, -5.2, -5.6), mv(k, 0, r.p.x * .55), mv(k, H * .85, r.p.y * .55 + 2), mv(k, 6, r.p.z * .55), mv(e, 62, 56)); if (e > .55) { const u = sm((e - .55) / .45); shot(T.x - 92, 12, T.z - 52, T.x + (r.p.x - T.x) * .6, 6 + r.p.y * .62, T.z + (r.p.z - T.z) * .6, 50 - 12 * u); s = .55; } } }
      else { const h = c.hit; if (h < 4.2) { const k = sm(h / 4.2); shot(T.x - mv(k, 92, 78), mv(k, 12, 22), T.z - mv(k, 52, 58), T.x, mv(k, 14, 7), T.z, mv(sm(h / .5), 38, 57)); s = h < 1.2 ? .42 : .9; } else { const k = sm((h - 4.2) / 4.5), an = mv(k, 3.7, 4.5); shot(T.x + Math.sin(an) * 44, mv(k, 38, 50), T.z + Math.cos(an) * 44, T.x, -2, T.z, 54); if (h > 10) { endCine(); return 1; } } }
    } else if (sky.form === 'sword') { const f = c.fall, T = sky.swAt || V(0, 0, 70);
      if (f < 0) { const k = sm(c.boom / 2.35); shot(mv(k, 2.9, -6), mv(k, .55, 1.3), mv(k, -5.2, -34), 0, mv(k, H * .92, H * .80), mv(k, 6, 17), mv(k, 58, 44)); }
      else if (f < 1.5) { const k = sm(f / 1.5); shot(mv(k, -6, -5), mv(k, 1.3, 2.6), mv(k, -34, -26), mv(k, 0, T.x * .5), mv(k, 38, 26), mv(k, 17, T.z * .5), 66); s = .8; }
      else if (f < 5.4) { const k = (f - 1.5) / 3.9; shot(T.x - mv(k, 62, 50), mv(k, 6, 13), T.z - mv(k, 34, 44), T.x, mv(k, 14, 7), T.z, 56); s = f < 2.6 ? .5 : .85; }
      else { const k = sm((f - 5.4) / 3.4), an = mv(k, 3.6, 4.3); shot(T.x + Math.sin(an) * 44, mv(k, 12, 26), T.z + Math.cos(an) * 44, T.x, 2, T.z, 56); if (f > 8.8) { endCine(); return 1; } }
    } else { const f = c.fall; if (f < 0) { const k = sm(c.boom / 3.1); if (c.boom < 1.9) shot(mv(k, 2.9, 2), .6, mv(k, -5.2, -10), 0, mv(k, H * .85, H * .72), 5, mv(k, 62, 74)); else { const j = sm((c.boom - 1.9) / 1.3); shot(mv(j, -74, -66), mv(j, 48, 56), mv(j, -50, -56), 0, H * 1.12, 5, 62); } }
      else if (f < 4.2) { const k = f / 4.2; shot(mv(k, -128, -112), mv(k, 24, 30), mv(k, -82, -88), 0, 40, 0, 58); }
      else if (f < 7.4) { const k = (f - 4.2) / 3.2, an = mv(k, .5, -.1); shot(Math.sin(an) * 7, 1.2, Math.cos(an) * 7, 0, 3, 0, 62); s = .8; }
      else { const k = sm((f - 7.4) / 5), an = mv(k, 2.7, 3.5); shot(Math.sin(an) * mv(k, 60, 104), mv(k, 34, 62), Math.cos(an) * mv(k, 60, 104), 0, 4, 0, 58); if (f > 12.6) { endCine(); return 1; } } }
    return s;
  }
  function stepCine(rdt, dt) {
    if (skill) return skyCine(rdt, dt); const c = cine; const a = c.t; c.t += dt; if (a < .35 && c.t >= .35) { spell.aim.set(0, 0, c.Z); spell.aimHit = true; spell.press(); } let s = 1;
    if (c.ign < 0) { const k = sm(c.t / 2.9); const an = lerp(-.95, -.28, k), r = lerp(3.0, 2.15, k); camP.set(Math.sin(an) * r, lerp(1.05, 1.45, k), Math.cos(an) * r); look.set(-.12 * k, lerp(1.12, 1.24, k), 0); cam.fov = 46; }
    else if (c.fly < 0) { c.ign += dt; const k = sm(c.ign / 1.5); if (c.ign < 1.45) { s = .75; const h = mage.palm; const an = lerp(-1.05, -.55, k); camP.set(h.x + Math.sin(an) * .82, h.y + lerp(.10, .26, k), h.z + Math.cos(an) * .82); look.set(h.x + .02, h.y + .13, h.z); cam.fov = 44; } else { s = .55; if (spell.state === 'hold') spell.throwIt(); camP.set(-3.0, 1.25, 2.6); look.set(-.1, 1.25, .5); cam.fov = 48; } }
    else { c.fly += dt; if (c.boom >= 0) c.boom += dt; const k = sm((c.boom < 0 ? c.fly * .35 : c.boom + .3) / 3); const q = spell.last.thrown; if (c.fly < .10) { s = .36; camP.set(-3.0, 1.25, 2.6); look.set(-.1, 1.25, .5 + c.fly * 8); cam.fov = 48; } else if (c.fly < .33 && c.boom < 0) { s = .30; const u = (c.fly - .10) / .23; camP.set(q.p.x - lerp(1.5, 2.3, u), q.p.y + lerp(.35, .75, u), q.p.z - lerp(1.6, 3.4, u)); look.set(q.p.x, q.p.y - .05, q.p.z + .6); cam.fov = 52; } else { { const h = c.boom < 0 ? 0 : sm(c.boom / .5); camP.set(lerp(-7.0, -5.4, h), lerp(1.0, 3.7, h), c.Z - lerp(4.2, 5.4, h)); } look.set(0, .95, c.Z - .1); cam.fov = 50; s = c.boom < 0 ? .5 : c.boom < .85 ? .24 : lerp(.24, 1, sm((c.boom - .85) / .7)); } if (c.boom > 4.6) { endCine(); return 1; } }
    return s;
  }

  // 告诉小炎姬现在的情况：他在哪、在不在施法、该看哪团火；at 是指定站位，自动演示的镜头多在他左侧，所以那时她站右边 | What Xiao Yanji needs to know: where he is, whether he is casting and which fire to watch; `at` fixes her spot: the auto-demo cameras are mostly on his left, so she stands on his right
  const yl = [spell.light, spell.boomLight, sky.light, sky.sun], yf = V();
  const watch = () => { const b = spell.bolts.find((x) => x.on), e = spell.booms.find((x) => x.on && x.t < 1.6); return sky.orb.on ? sky.orb.p : sky.rock.on ? sky.rock.p : sky.bloom.on && sky.bloom.t < 6 ? sky.bloom.c : sky.swords.on && sky.swords.t < 6 ? sky.swords.look : sky.cloud.on && sky.cloud.t < 4 ? sky.cloud.c : e ? e.p : b ? b.p : spell.busy() ? mage.palm : sky.busy() ? yf.copy(mage.palm).add(mage.palmL).multiplyScalar(.5) : null; };
  const beside = () => ({ mage, cam, yaw, fp: started && !cine && view === FPV, cine: !!cine, play: started, ...(started ? { cast: spell.busy() || sky.busy(), busy: spell.busy() || sky.active(), focus: watch(), at: cine && skill && cine.fly < 0 ? [-1.25, -.55] : null } : { at: [1.00, -.34] }), lights: yl });

  // ---------- 每帧 | Every frame ----------
  const fwd = V(), right = V(), tmp = V(), ray = V(), vc = V();
  function step(rdt) {
    let scale = 1; if (cine) scale = cine.s ?? 1; slow = lerp(slow, slowOn ? P.slow : 1, 1 - Math.exp(-rdt * 14)); if (hit > 0) { hit -= rdt; scale *= .07; } const dt = rdt * scale * (cine ? 1 : slow); time += dt;
    if (!locked && edge && !panel && !cine) yaw += edge * rdt * 1.6; if (keys.tl) yaw += rdt * 1.9; if (keys.tr) yaw -= rdt * 1.9;
    // 走位：释放时也能边走边放 | Movement: you can walk while casting
    fwd.set(Math.sin(yaw), 0, Math.cos(yaw)); right.set(-Math.cos(yaw), 0, Math.sin(yaw)); tmp.set(0, 0, 0); if (!cine) { if (keys.f) tmp.add(fwd); if (keys.b) tmp.sub(fwd); if (keys.r) tmp.add(right); if (keys.l) tmp.sub(right); } if (tmp.lengthSq()) tmp.normalize().multiplyScalar((keys.run ? 6.4 : 4.0) * (spell.busy() || sky.busy() ? .72 : 1));
    const ctl = mage.stagger > 0 ? .6 : mage.ground ? 11 : 1.6; const k = 1 - Math.exp(-ctl * dt); mage.vel.x += (tmp.x - mage.vel.x) * k; mage.vel.z += (tmp.z - mage.vel.z) * k; if (!mage.ground) { mage.vel.y -= 13 * dt; } mage.pos.addScaledVector(mage.vel, dt); if (mage.pos.y <= 0 && mage.vel.y <= 0) { if (!mage.ground) mage.landing = cl(-mage.vel.y / 8); mage.pos.y = 0; mage.vel.y = 0; mage.ground = true; }
    const dy = Math.atan2(Math.sin(yaw - mage.yaw), Math.cos(yaw - mage.yaw)); const fp = started && !cine && view === FPV; mage.setFP(fp); mage.yaw += dy * (1 - Math.exp(fp ? -26 * rdt : -16 * dt)); mage.pitch = cine ? 0 : pitch; mage.fpPitch += (pitch + lookUp - mage.fpPitch) * (1 - Math.exp(-26 * rdt)); // 第一人称的手按真实时间跟着视线，慢放时也不掉队 | First-person hands follow the view in real time, so they keep up in slow motion
    // 瞄准：第一人称从眼睛算，其余都按越肩镜头的准星算 | Aiming: from the eyes in first person, otherwise from the crosshair of the over-the-shoulder camera
    ray.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); vc.copy(mage.pos).add(V(0, 1.62, 0)).addScaledVector(ray, -3.1).addScaledVector(right, .72); if (fp) vc.copy(mage.eyeW); vc.y = Math.max(.22, vc.y);
    if (!cine) { const tt = ray.y < -1e-3 ? (0.02 - vc.y) / ray.y : 1e9; const ok = tt < P.range + 3; spell.aimHit = ok; spell.aim.copy(vc).addScaledVector(ray, ok ? tt : P.range); const q = Math.min(tt, 125 / Math.max(.05, Math.cos(pitch))); sky.aim.copy(vc).addScaledVector(ray, q).setY(0); }
    if (spell.state === 'idle' && !sky.busy() && (mage.action === 'throw' && mage.at > .85 || mage.action === 'clench' && mage.at > .55)) mage.set(spell.bolts.some((b) => b.on && b.st === 'wait') ? 'idle' : 'idle');
    spell.camPos = sky.camPos = camP; mage.update(dt); spell.step(dt, time); sky.step(dt, time); sparks.step(dt, time); world.step(dt, time, mage.pos); yan?.update(dt, beside());
    // 镜头 | Camera
    if (cine) cine.s = stepCine(rdt, dt); else { cam.fov = fp ? 68 : 58; if (view === 0 || fp) { const f = spell.busy() ? .9 : 1; pull = lerp(pull, skill && sky.active() ? 1 : 0, 1 - Math.exp(-rdt * 1.8)); const T = !skill ? null : sky.orb.on ? sky.orb.p : fp && sky.state === 'push' && !sky.sent ? pv.copy(camP).addScaledVector(fwd, 4).add(V(0, 4.4, 0)) : sky.rock.on && sky.rock.k < .97 ? sky.rock.p : sky.bloom.on && sky.bloom.t < 3 ? sky.bloom.c : sky.swords.on && sky.swords.t < 2.5 ? sky.swords.look : sky.cloud.on && sky.cloud.t < 1.7 ? sky.cloud.c : null; lookUp = lerp(lookUp, T ? cl(Math.atan2(T.y - camP.y, Math.hypot(T.x - camP.x, T.z - camP.z)) * (sky.cloud.on && !sky.orb.on ? .55 : .92) - pitch, 0, 1.2) : 0, 1 - Math.exp(-rdt * (T ? (fp ? 5.5 : 3.4) : 2.6))); /* 火上天时镜头跟着抬头，落下时再放平；第一人称推火时就开始抬头 | The camera tilts up with the rising fire and levels out as it falls; in first person it starts tilting with the push */ tmp.copy(mage.pos).add(V(0, 1.62 + .5 * pull, 0)).addScaledVector(ray, -(3.1 + 2.6 * pull) * f).addScaledVector(right, .72); if (fp) tmp.copy(mage.eyeW); look.copy(tmp).add(V(Math.sin(yaw) * Math.cos(pitch + lookUp), Math.sin(pitch + lookUp), Math.cos(yaw) * Math.cos(pitch + lookUp)).multiplyScalar(10)); } else if (view === 1) { const a = yaw + .55; tmp.copy(mage.pos).add(V(Math.sin(a) * 2.7, 1.35 - pitch * 1.2, Math.cos(a) * 2.7)); look.copy(mage.pos).add(V(0, 1.15, 0)); } else { const q = spell.bolts.find((b) => b.on), e = spell.booms.find((b) => b.on && b.t < 4); const L = e ? e.p : q && spell.aimHit !== false ? spell.lastAim || spell.aim : spell.aim; if (!q && !e) spell.lastAim = null; else if (q && !spell.lastAim) spell.lastAim = spell.aim.clone(); const g = Math.max(1, P.outerR / 3); tmp.set(L.x - right.x * -7.2 * g - fwd.x * 3.5 * g, 1.7 * g, L.z - right.z * -7.2 * g - fwd.z * 3.5 * g); look.set(L.x, 1.1 * g, L.z); } tmp.y = Math.max(.22, tmp.y); if (fp) camP.copy(tmp); else if (view === 0) camP.lerp(tmp, 1 - Math.exp(-rdt * 26)); else camP.lerp(tmp, 1 - Math.exp(-rdt * 10)); if (camP.distanceTo(tmp) > 14) camP.copy(tmp); }
    if (!started) { const a = -.62 + Math.sin(time * .22) * .05, w = cl(cam.aspect / 1.9, .35, 1); camP.set(Math.sin(a) * 2.75, 1.42, Math.cos(a) * 2.75); look.set(-.66 * w - .10, 1.42, -.42 * w); cam.fov = lerp(62, 44, cl(cam.aspect / 1.6)); }
    if (window.__cam) { camP.fromArray(window.__cam, 0); look.fromArray(window.__cam, 3); cam.fov = window.__cam[6] || 50; }
    trauma = Math.max(0, trauma - rdt * 1.35); fovKick *= Math.exp(-rdt * 7); ca *= Math.exp(-rdt * 6); for (const w of sky.shock) w.r = w.r0 + w.v * w.t; const q2 = trauma * trauma, T = time * 0 + performanceT * 38; cam.position.copy(camP).add(shk.set(jn(T, 1), jn(T, 2), jn(T, 3)).multiplyScalar(.09 * q2)); cam.lookAt(look.x + shk.x * .2, look.y, look.z); cam.rotateZ(jn(T, 4) * .035 * q2); cam.rotateX(jn(T, 5) * .022 * q2); cam.rotateY(jn(T, 6) * .022 * q2); cam.fov += fovKick; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); performanceT += rdt;
    // 点光阴影只在离人物近时更新 | Point-light shadows update only when the light is near the character
    for (const l of [spell.light, spell.boomLight]) { const on = l.intensity > .05 && l.position.distanceTo(mage.pos) < 26; l.shadow.autoUpdate = on; l.shadow.intensity = on ? 1 : 0; }
    // 屏幕空间扭曲 | Screen-space distortion
    pipe.shock.forEach((s, i) => { const S = [...spell.shock, ...sky.shock.map((w) => ({ p: w.p, r: w.r, k: w.k * (1 - w.t / w.life) }))], h = S[i]; if (h && proj(h.p, h.r, s)) s.w = h.k * cl(h.r * 6 / Math.max(6, camP.distanceTo(h.p))) ; else s.w = 0; }); pipe.haze.forEach((s, i) => { const h = [...spell.hazes, ...sky.hazes][i]; if (h && proj(h.p, h.r, s)) s.w = h.k * cl(s.z * 3); else s.w = 0; });
    const g = world.gu.uRing.value; if (P.showRange && (spell.aimHit || cine)) { const b = spell.bolts.find((x) => x.on && x.st !== 'fly'); const L = b ? b.p : spell.aim; g.set(L.x, L.z, 0, 1); world.gu.uRing2.value.set(P.coreR, P.outerR); } else g.w = 0;
    ui.tick();
    // 摆好镜头以后再排火焰片 | Lay out the fire sprites once the camera is in place
    fire.nearD = [16, 11, 7, 4][quality]; fire.begin(cam, time, fp ? .30 : .55); spell.draw(fire, time); sky.draw(fire, time, { lod: [1, .8, .55, .4][quality], dt }); yan?.draw(fire, dt); fire.end();
  }
  let performanceT = 0, pull = 0; const pv = V(); const proj = (p, r, out) => { pv.copy(p).applyMatrix4(cam.matrixWorldInverse); if (pv.z > -.1) return false; const d = -pv.z; pv.applyMatrix4(cam.projectionMatrix); out.set(pv.x * .5 + .5, pv.y * .5 + .5, r / d * cam.projectionMatrix.elements[5] * .5, 1); return true; };
  const render = () => { renderer.info.reset(); yan?.prepass(cam, W, HH); pipe.render(scene, vols, sparks, fire, cam, time, { flash: Math.max(spell.flash, sky.flash), ca, exp: sky.expo, tint: sky.flash > spell.flash ? sky.fire.light : [1, .155, .055] }); };

  // ---------- 预热：先把所有着色器编译好，第一次释放不卡 | Warm-up: compile all shaders first so the first cast does not stutter ----------
  resize(); sync(); ui.skill(); step(.016); fire.begin(cam); for (const y of [2, 40]) fire.push(camP.x, y, camP.z + (y > 9 ? 40 : 5), 1, 1, 0, 0, 1); fire.mass.n = fire.near.n = 1; fire.end(); sky.stone.visible = world.craterMesh.visible = sky.stars.group.visible = sky.swords.mesh.visible = true; for (const m of vols.scene.children) { m.visible = true; } for (const m of vols.list) { m.position.set(0, 1, 6); } spell.track.mesh.visible = spell.track.stars.visible = true; render(); for (const m of vols.scene.children) m.visible = false; spell.track.hide(); sky.stone.visible = world.craterMesh.visible = sky.swords.mesh.visible = false; sky.stars.hide(); if (!TEST) attract(true); for (let i = 0; i < 30; i++) step(.016); render();
  $('#load').hidden = true; $('#start').classList.add('ready');
  let last = 0, acc = 0, n = 0, fa = 0, fn = 0; const loop = (now) => { const rdt = Math.min(.05, (now - last) / 1000 || .016); const raw = now - last; last = now; step(rdt); render(); if (raw < 1200) { fa += raw; if (++fn >= 30) { if (panel) $('#fps').textContent = `${Math.round(1000 * fn / fa)} 帧/秒 fps，当前画质 Quality：${QL[quality].n}`; fa = fn = 0; } } if (qAuto && started && raw < 1200 && document.visibilityState === 'visible') { acc += raw; if (++n >= 45 || (acc > 2500 && n > 3)) { const avg = acc / n; if (avg > 24 && quality < QL.length - 1) { quality++; resize(); } acc = 0; n = 0; } } requestAnimationFrame(loop); };
  window.__demo = { step, render, spell, sky, fire, pick, get cine() { return cine; }, mage, yan, world, sparks, cam, P, pipe, renderer, sound, vols, set: (o) => { if ('yaw' in o) yaw = mage.yaw = o.yaw; if ('pitch' in o) pitch = o.pitch; if ('view' in o) view = o.view; if ('started' in o) { started = o.started; $('#start').hidden = true; $('#hud').hidden = false; } if ('slowOn' in o) slowOn = o.slowOn; if ('quality' in o) { quality = o.quality; resize(); } if (o.keys) Object.assign(keys, o.keys); }, get state() { return { time, cine, trauma, quality, W, HH, locked, view, yaw, pitch }; }, runCine, endCine, resize };
  if (!TEST) requestAnimationFrame((t) => { last = t; loop(t); });
}
requestAnimationFrame(() => setTimeout(() => start().catch((e) => { console.error(e); document.querySelector('#load').textContent = '启动失败 | Failed to start: ' + e.message; }), 30));
