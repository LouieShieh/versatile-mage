// 小炎姬：跟在莫凡身边的伙伴。模型、动作和飘动都用 characters/xiaoyanji/game 里的，这里只管她在这张地图里怎么跟、怎么看、怎么被火光照亮。
// Xiao Yanji, Mo Fan's companion. Her model, clips and spring bones come from characters/xiaoyanji/game; this file only decides how she follows, where she looks and how this map's light falls on her.
// 原著依据：悬浮在身旁（984）、在旁边加油叫好（1083、1332、1705）、收回契约空间（1287）| From the novel: floating at his side (ch. 984), cheering from the side (ch. 1083, 1332, 1705), returning to the contract space (ch. 1287)
import * as THREE from 'three';
import { Character } from '../../../characters/xiaoyanji/game/web/src/character.js';
import { EMOTES, Motion, RUN, WALK, ease, near, wrap } from '../../../characters/xiaoyanji/game/web/src/motion.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), UP = V(0, 1, 0);
// 她先单独画成一张抗锯齿的图（颜色和设计图一致），再按深度合进这张地图：把颜色反算回地图的亮度，乘上当场的光
// She is first drawn on her own into an antialiased picture, in exactly the designed colours, then merged into the map by depth: colours are converted back through the map's tone curve and lit by the light on the spot
const MERGE = {
  vertexShader: `uniform vec4 uRect; out vec2 v; void main(){ vec2 p=mix(uRect.xy,uRect.zw,position.xy+.5); v=p*.5+.5; gl_Position=vec4(p,0.,1.); }`,
  fragmentShader: `precision highp float; uniform sampler2D tC,tD; uniform vec2 uPx; uniform vec3 uLight; uniform vec4 uAir; in vec2 v; out vec4 o;
vec3 grade(vec3 c){ vec3 l=mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c)); l=min(l*uLight,vec3(.93)); vec3 a=2.51-2.43*l, b=.03-.59*l; return (-b+sqrt(b*b+.56*l*a))/(2.*a)/1.08; }
void main(){ vec4 c=texture(tC,v); if(c.a<.004) discard; float d=texture(tD,v).r; if(c.a<.999) for(int i=0;i<9;i++) d=min(d,texture(tD,v+vec2(i%3-1,i/3-1)*uPx).r);
  gl_FragDepth=d; o=vec4(mix(uAir.rgb,grade(clamp(c.rgb/c.a,0.,1.)),uAir.w)*c.a,c.a); }`,
};
// 衬裙的底：把裙摆里面封住，镜头再低也只看得到白色衬裙和小腿 | The bottom of the petticoat: closes the inside of the skirt, so however low the camera goes it only sees white petticoat and legs
const SEG = 48;
class Petticoat {
  constructor() {
    const g = new THREE.BufferGeometry(), id = [], a = new Float32Array(SEG + 1).map((_, i) => i ? (i - 1) / SEG : -1); for (let i = 0; i < SEG; i++) id.push(0, 1 + i, 1 + (i + 1) % SEG); this.p = new THREE.BufferAttribute(new Float32Array((SEG + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.p); g.setAttribute('a', new THREE.BufferAttribute(a, 1)); g.setIndex(id);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'attribute float a; varying float r; varying vec2 q; void main(){ r=a<0.?0.:1.; q=vec2(cos(a*6.28318),sin(a*6.28318))*r; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying float r; varying vec2 q; void main(){ float f=.5+.5*sin(atan(q.y,q.x)*30.); gl_FragColor=vec4(vec3(.76,.74,.84)*mix(.86,1.,smoothstep(.2,1.,r))*mix(1.,.95+.05*f,smoothstep(.4,.9,r)),1.); }' })); this.mesh.frustumCulled = false; this.k = V(); this.c = V();
  }
  update(skirt) {
    const n = skirt.length, P = skirt.map((c) => { const j = c.js[c.js.length - 1]; return V().lerpVectors(j.h, j.p, .62); }), c = this.c.set(0, 0, 0), k = this.k; for (const q of P) c.add(q); c.divideScalar(n); this.p.setXYZ(0, c.x, c.y + .035, c.z);
    for (let i = 0; i < SEG; i++) { const t = i / SEG * n, b = Math.floor(t), f = t - b, [p0, p1, p2, p3] = [n - 1, 0, 1, 2].map((o) => P[(b + o) % n]); for (const x of ['x', 'y', 'z']) k[x] = .5 * (2 * p1[x] + (p2[x] - p0[x]) * f + (2 * p0[x] - 5 * p1[x] + 4 * p2[x] - p3[x]) * f * f + (3 * p1[x] - p0[x] - 3 * p2[x] + p3[x]) * f * f * f); k.lerp(c, .02); this.p.setXYZ(i + 1, k.x, k.y, k.z); } this.p.needsUpdate = true;
  }
}
const IDLE = ['wave', 'hug', 'spin', 'pat', 'dance', 'sulk']; // 没事时自己玩的小动作 | What she does on her own when nothing is going on
const FLYV = 9.5;

export class Companion extends Motion {
  static async load({ scene, renderer, world }) {
    const chr = new Character(); await chr.load(renderer.capabilities.getMaxAnisotropy(), .5); return new Companion(chr, scene, renderer, world);
  }
  constructor(chr, scene, renderer, world) {
    super(chr); Object.assign(this, { r: renderer, world, on: true, vis: 1, puff: [], jets: [], emit: 0, anchor: 0, rest: 0, bored: 0, nextPlay: 6, gz: 0, look: V(), aim: V(), wind: V(), q: V(), feet: 0, glow: 0, cheerT: 0, moodT: 0, warm: 0, fireDir: V(0, 1, 0), key: V(.3, .7, .6).normalize(), lit: V(.5, .5, .5) });
    this.ball = new THREE.Sphere(V(), 1.25); this.stage = new THREE.Scene(); this.petti = new Petticoat(); this.stage.add(chr.main, chr.lines, this.petti.mesh); scene.add(chr.root);
    // 地图里只放一个看不见的她，用来在地上投影子 | In the map itself there is only an invisible copy, which casts her shadow on the ground
    const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); this.casters = new THREE.Group(); for (const k in chr.meshes) { const s = chr.meshes[k], m = new THREE.SkinnedMesh(s.geometry, ghost); m.bind(chr.skeleton, new THREE.Matrix4()); m.boundingSphere = this.ball; m.castShadow = true; this.casters.add(m); } scene.add(this.casters);
    this.mu = { tC: { value: null }, tD: { value: null }, uPx: { value: new THREE.Vector2() }, uRect: { value: new THREE.Vector4(-1, -1, 1, 1) }, uLight: { value: this.lit }, uAir: { value: new THREE.Vector4() } };
    this.card = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, ...MERGE, uniforms: this.mu, transparent: true, depthFunc: THREE.LessEqualDepth, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.card.frustumCulled = false; this.card.renderOrder = -1e3; scene.add(this.card); this.fog = scene.fog;
    this.lamp = new THREE.PointLight(0xffffff, 0, 5, 2); this.lamp.color.setRGB(1, .42, .16); scene.add(this.lamp); // 她身上的火照亮脚边 | Her own fire lights the ground around her
    const float = renderer.getContext().getExtension('EXT_color_buffer_float'), rt = (t) => ({ type: t, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.shadow = new THREE.WebGLRenderTarget(1536, 1536, rt(float ? THREE.FloatType : THREE.HalfFloatType)); this.depth = new THREE.WebGLRenderTarget(4, 4, rt(THREE.HalfFloatType)); this.pic = new THREE.WebGLRenderTarget(4, 4, { samples: 4, generateMipmaps: false }); this.pic.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.mu.tC.value = this.pic.texture; this.mu.tD.value = this.pic.depthTexture; this.sun = new THREE.OrthographicCamera(-1.05, 1.05, 1.05, -1.05, .1, 8); const u = chr.u; u.tShadow.value = this.shadow.texture; u.tDepth.value = this.depth.texture; u.uShTexel.value = 1 / 1536; u.uShN.value.set(.1, 8); this.far = new THREE.Color(1e3, 1e3, 1e3); this.none = new THREE.Color(0, 0, 0); this.frus = new THREE.Frustum(); this.pm = new THREE.Matrix4();
    let s = 20131; this.rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647); // 自己的随机数，不影响技能 | Her own random numbers, so the skills are unaffected
  }
  // 爆炸也会吹到她，但火烧不伤火元素 | Blasts reach her too, but fire cannot hurt a fire elemental
  center() { return this.on ? this.pos.clone().add(V(0, .7, 0)) : V(0, -1e6, 0); }
  onBlast(h) { this.wind.addScaledVector(h.impulse, 1.6); if (h.impulse.length() > 2) this.feel('surprise', .8); }
  feel(name, t) { this.mood = name; this.moodT = t; }
  // 技能里发生的事 | Things that happen in a spell
  event(k) { if (!this.on) return; if (k === 'burst') { this.feel('surprise', .7); this.cheerT = 1.1; } else if (k === 'boom') { this.feel('surprise', .45); this.cheerT = .7; } else if (k === 'launch') this.feel('joy', 2); }
  toggle(on = !this.on) { if (on === this.on) return; this.on = on; this.emote = null; for (let i = 0; i < 16; i++) this.puff.push({ a: i * 2.4, h: this.rnd(), r: .10 + .22 * this.rnd(), t: -.18 * this.rnd(), l: .42 + .30 * this.rnd(), f: this.rnd() * 64, p: V() }); if (on) { this.place(); this.pos.y = .5; this.floating = true; this.feel('joy', 1.6); } }
  // 玩家点名要的小动作 | An emote the player asked for
  do(id) { if (!this.on) this.toggle(true); this.floating = false; this.still = 0; this.start(id, id === 'breath' ? this.ctx.yaw + .3 : this.face3(.9)); /* 火往左前方吐，不对着他 | She breathes fire to the front left, never at him */ this.asked = this.emote; this.bored = 0; }
  next() { this.ni = ((this.ni ?? -1) + 1) % EMOTES.length; this.do(EMOTES[this.ni].id); return EMOTES[this.ni]; }
  // 立刻到位（开场、清场、切镜头时）| Snap into place (start, reset, cuts)
  place(ctx = this.ctx) { this.ctx = ctx; this.anchor = ctx.yaw; this.spot(this.aim); this.pos.set(this.aim.x, 0, this.aim.z); this.vel.set(0, 0, 0); this.head = this.rest = ctx.yaw; this.floating = false; this.emote = null; this.chr.springs.reset(); }
  // 站位：平时在他左手边；第一人称时站到左前方，才看得见 | Where she stands: at his left; in first person ahead to the left, so she can be seen
  spot(out) { const c = this.ctx, a = this.anchor, [l, f] = c.at || (c.fp ? [1.25, 2.05] : c.cast ? [1.30, -.05] : [1.02, .16]); return out.set(c.mage.pos.x + Math.cos(a) * l + Math.sin(a) * f, 0, c.mage.pos.z - Math.sin(a) * l + Math.cos(a) * f); }
  // 朝向：k=0 朝莫凡，k=1 朝镜头 | Heading: k=0 faces Mo Fan, k=1 faces the camera
  face3(k) { const { mage, cam } = this.ctx, p = this.pos, am = Math.atan2(mage.pos.x - p.x, mage.pos.z - p.z), ac = Math.atan2(cam.position.x - p.x, cam.position.z - p.z); return wrap(am + wrap(ac - am) * k); }

  update(dt, ctx) {
    this.ctx = ctx; if (dt <= 0) return; this.t += dt; const { mage, cam } = ctx, c = this.chr, pos = this.pos; this.vis = near(this.vis, this.on ? 1 : 0, this.on ? 30 : 9, dt); const show = this.show = this.on || this.vis > .35; this.casters.visible = show; c.lines.visible = cam.position.distanceTo(pos) < 45; if (!show) { this.lamp.intensity = 0; return; }
    // 站位跟着他的朝向绕，但他原地左右看时她不跟着打转 | Her spot turns with him, but she does not circle around while he just looks left and right
    const mv = Math.hypot(mage.vel.x, mage.vel.z), off = wrap(ctx.yaw - this.anchor); if (mv > .8) this.anchor = wrap(this.anchor + off * (1 - Math.exp(-5 * dt))); else { if (Math.abs(off) > (ctx.fp ? .42 : .85)) this.swing = true; if (Math.abs(off) < .05) this.swing = false; if (this.swing) this.anchor = wrap(this.anchor + Math.sign(off) * Math.min(Math.abs(off) * 3, 2.4) * dt); }
    this.spot(this.aim); const dx = this.aim.x - pos.x, dz = this.aim.z - pos.z, dist = Math.hypot(dx, dz); if (dist > 25) this.place(ctx);
    const e = this.emote; if (e && (mv > 1 || dist > 1.6)) this.emote = null; if (this.asked !== this.emote) this.asked = null;
    // 他一走她就飘起来跟着，停下一会儿再落地；施法时浮在旁边看 | She floats up and follows when he moves, and lands a moment after he stops; while he casts she hovers and watches
    if (!this.floating && !this.emote && !this.air && (mv > 1.3 || dist > 2.0 || ctx.cast)) { this.floating = true; this.still = 0; } if (this.air && mv > 1.3) this.air = null;
    if (this.floating) {
      const ox = pos.x - mage.pos.x, oz = pos.z - mage.pos.z, or = Math.hypot(ox, oz) || 1, push = cl((.95 - or) / .3) * 2.2, k = 1 - Math.exp(-10 * dt); let vx = mage.vel.x + dx * 3.4 + ox / or * push, vz = mage.vel.z + dz * 3.4 + oz / or * push; const l = Math.min(1, FLYV / Math.max(1e-3, Math.hypot(vx, vz))); this.vel.x += (vx * l - this.vel.x) * k; this.vel.z += (vz * l - this.vel.z) * k; // 靠得太近时先让开 | Gives way before getting too close
      this.alt = (ctx.cast ? (ctx.cine ? .20 : .52) : .30 + .12 * cl(mv / 4)) + Math.max(0, mage.pos.y) * .8 + Math.sin(this.t * 1.9) * .025; pos.y = near(pos.y, this.alt, 3.6, dt); this.still = mv < .4 && dist < .3 && !ctx.cast ? (this.still || 0) + dt : 0; if (this.still > .9) this.floating = false;
    } else {
      const go = !this.emote && !this.air && (dist > (this.going ? .07 : .42)); this.going = go; const v = go ? Math.min(dist > 1.1 ? RUN : WALK * 1.15, .30 + dist * 1.9) : 0, k = 1 - Math.exp(-8 * dt); this.vel.x += ((dist > 1e-3 ? dx / dist * v : 0) - this.vel.x) * k; this.vel.z += ((dist > 1e-3 ? dz / dist * v : 0) - this.vel.z) * k; if (this.air) this.jumpStep(dt); else pos.y = pos.y > .002 ? Math.max(0, pos.y - dt * (.35 + pos.y * 3.2)) : 0;
    }
    pos.x += this.vel.x * dt; pos.z += this.vel.z * dt; const rx = pos.x - mage.pos.x, rz = pos.z - mage.pos.z, rr = Math.hypot(rx, rz); if (rr < .62 && rr > 1e-3) { pos.x += rx / rr * (.62 - rr); pos.z += rz / rr * (.62 - rr); } // 不穿过他 | Never passes through him
    const sp = Math.hypot(this.vel.x, this.vel.z), sf = this.floating ? Math.max(0, sp - .5) : sp;

    // 朝向：走动时看路，施法时和他一起看前方，平时朝着他和镜头之间 | Heading: the way she moves, ahead while he casts, otherwise between him and the camera
    let want; if (sf > (this.floating ? 1.0 : .25)) want = Math.atan2(this.vel.x, this.vel.z); else if (ctx.busy) { const am = this.face3(0); want = wrap(ctx.yaw + wrap(am - ctx.yaw) * .28); } else { this.rest = this.face3(ctx.fp ? .85 : .52); want = this.rest; }
    const turn = wrap(want - this.head); if (!this.emote) this.head = wrap(this.head + cl(turn * (1 - Math.exp(-(sf > 1 ? 8 : 3.2) * dt)), -6 * dt, 6 * dt)); let add = this.emoteStep(dt); if (this.twirl > 0) { this.twirl = Math.max(0, this.twirl - dt / .95); add += Math.PI * 2 * ease(0, 1, 1 - this.twirl); }
    this.lean = near(this.lean, cl(-turn * sf * .06, -.16, .16), 6, dt); this.tilt = near(this.tilt || 0, this.floating ? cl(sf / 5) * .13 : 0, 5, dt); c.root.rotation.set(this.tilt, this.head + add, this.lean, 'YXZ');

    // 炸响以后先一惊，再高兴地跳一下，浮着就转一圈 | Startled by the blast, then a happy jump, or a twirl if she is floating
    if (this.cheerT > 0 && (this.cheerT -= dt) <= 0) { this.feel('happy', 2.4); if (this.floating) this.twirl = 1; else if (!this.emote) this.jump(); }
    this.moodT -= dt; if (this.moodT <= 0) this.mood = null;
    // 闲久了自己玩一会儿 | Left alone for a while, she entertains herself
    if (this.emote || this.floating || ctx.busy || ctx.cine || !ctx.play || mv > .2) this.bored = 0; else if ((this.bored += dt) > this.nextPlay) { this.bored = 0; this.nextPlay = 8 + 7 * this.rnd(); this.start(IDLE[this.rnd() * IDLE.length | 0], this.face3(.8)); }

    this.pose(dt, this.floating ? 0 : sp); // 镜头总在身后，飞的时候身子保持直立，只稍微前倾 | The camera is always behind them, so she flies upright, leaning forward only slightly
    c.root.updateMatrixWorld(true);
    // 看哪儿：有火看火，没事就看看他、看看镜头 | Where she looks: at the fire if there is any, otherwise now at him, now at the camera
    this.gz -= dt; if (this.gz <= 0) { this.gz = 2 + 3 * this.rnd(); this.atCam = !this.atCam; } const L = ctx.focus && !this.emote ? ctx.focus : this.emote || this.atCam ? cam.position : mage.headW; this.look.lerp(L, 1 - Math.exp(-9 * dt)); const lk = this.emote ? this.emote.look : ctx.focus ? 1 : sf > 1 ? .35 : .9; this.eye = near(this.eye || 0, lk, 5, dt); c.lookAt(this.look, this.eye, dt); c.root.updateMatrixWorld(true);
    this.wind.multiplyScalar(Math.exp(-3.2 * dt)); c.springs.wind.copy(mage.wind).multiplyScalar(2.2).add(this.wind); c.springs.update(dt); this.petti.update(c.springs.skirt); c.face(dt, this.expression(sf), this.emote?.id === 'breath' ? 16 : 11); this.ball.center.set(pos.x, pos.y + .72, pos.z); this.light(dt, ctx); c.sync();
  }
  jump() { if (!this.air && !this.emote) this.air = { k: 'pre', t: 0 }; }

  // 场上的光：月光、天光、火云，加上离她最近的几团火 | Light on the spot: moon, sky, burning cloud, plus the fires nearest to her
  light(dt, ctx) {
    const { hemi, moon } = this.world, u = this.chr.u, p = this.ball.center, s = V(), dir = V(), v = V(); const add = (c, k, warm) => { const g = Math.max(c.r, c.g, c.b) * warm; s.x += (c.r + (g - c.r) * .36) * k; s.y += (c.g + (g - c.g) * .36) * k; s.z += (c.b + (g - c.b) * .36) * k; }; add(hemi.color, hemi.intensity * .40, 1); add(moon.color, moon.intensity * .165, 1); let fire = 0;
    for (const l of ctx.lights) { if (l.intensity < .02) continue; v.copy(l.position).sub(p); const d = Math.max(.55, v.length()), k = l.intensity / Math.pow(d, l.decay) * .20; if (k < .002) continue; const q = k / (1 + k * .55); add(l.color, q, .80); fire += q; dir.addScaledVector(v.normalize(), q); }
    s.addScaledVector(V(1, .55, .30), .05 + .22 * this.glow); s.set(s.x / (1 + s.x * .22), s.y / (1 + s.y * .22), s.z / (1 + s.z * .22)); this.lit.lerp(s, 1 - Math.exp(-18 * dt)); 
    // 主光：平时跟着镜头，从哪边看脸都是亮的；旁边有大火时转向火 | Key light: follows the camera so her face always reads; swings towards a strong fire nearby
    const y = Math.atan2(ctx.cam.position.x - p.x, ctx.cam.position.z - p.z); v.set(-.40 * Math.cos(y) + .72 * Math.sin(y), .66, .72 * Math.cos(y) + .40 * Math.sin(y)).normalize(); const w = cl(fire / .9) * .75; if (w > .01) { dir.y = Math.max(dir.y, dir.length() * .15); v.lerp(dir.normalize(), w); } this.key.lerp(v, 1 - Math.exp(-7 * dt)).normalize(); u.uL.value.copy(this.key);
    this.lamp.position.set(p.x, p.y + .05, p.z).addScaledVector(V(Math.sin(this.head), 0, Math.cos(this.head)), .35); this.lamp.intensity = this.vis * (.55 + 1.5 * this.glow + .35 * this.feet) * (1 + .07 * Math.sin(this.t * 17) + .05 * Math.sin(this.t * 29)); u.uGlow.value = this.glow;
  }
  // 主画面之前：她自己的影子、轮廓深度、抗锯齿的单独一张图 | Before the main picture: her own shadow map, silhouette depth and antialiased picture
  prepass(cam, W, H) {
    const { r, chr: c, mu, ball } = this, u = c.u; this.card.visible = false; if (!this.show) return; this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.frus.setFromProjectionMatrix(this.pm); if (!this.frus.intersectsSphere(ball)) return; this.card.visible = true;
    if (this.depth.width !== W || this.depth.height !== H) { this.depth.setSize(W, H); this.pic.setSize(W, H); mu.uPx.value.set(1 / W, 1 / H); u.uRes.value.set(W, H); u.uLine.value = H / 1300; }
    const s = this.sun, p = this.pos, y = p.y + .64; s.position.set(p.x, y, p.z).addScaledVector(u.uL.value, 4); s.lookAt(p.x, y, p.z); s.updateMatrixWorld(true); u.uSM.value.multiplyMatrices(s.projectionMatrix, s.matrixWorldInverse);
    const go = (sc, cm, t, col, a) => { r.setClearColor(col, a); r.setRenderTarget(t); r.render(sc, cm); }; r.autoClear = true; go(c.depth, s, this.shadow, this.far, 1); go(c.depth, cam, this.depth, this.far, 1); go(this.stage, cam, this.pic, this.none, 0);
    // 只在她所在的那块屏幕上合成 | Merge only the part of the screen she covers
    const q = this.q.copy(ball.center).applyMatrix4(cam.matrixWorldInverse), z = -q.z, R = ball.radius, d = z - R; if (d < .3) mu.uRect.value.set(-1, -1, 1, 1); else { const e = cam.projectionMatrix.elements, f = (x, k) => [cl(Math.min((x - R) / d, (x - R) / (z + R)) * k, -1, 1), cl(Math.max((x + R) / d, (x + R) / (z + R)) * k, -1, 1)], a = f(q.x, e[0]), b = f(q.y, e[5]); mu.uRect.value.set(a[0], b[0], a[1], b[1]); }
    const f = z * this.fog.density; mu.uAir.value.set(this.fog.color.r, this.fog.color.g, this.fog.color.b, Math.exp(-f * f));
  }
  // 她用的火和技能的火是同一套贴图 | Her flames use the same simulated fire as the skills
  draw(F, dt) {
    const c = this.chr, p = V(), d = V(), t = this.t; for (const q of this.puff) { q.t += dt; const k = q.t / q.l; if (k <= 0 || k >= 1) continue; const a = q.a + q.t * 3, h = .55 * Math.sin(Math.PI * Math.min(1, k * 1.25)) + .12; F.push(this.pos.x + Math.cos(a) * q.r, this.pos.y + q.h * 1.0 + q.t * .5, this.pos.z + Math.sin(a) * q.r, h * .75, h, 2, q.f + q.t * 40, 1.1 * (1 - k * .5), .5, Math.cos(a) * .25, 1, Math.sin(a) * .25, 0, q.f > 32 ? 1 : -1, k * k * .8, .2); } this.puff = this.puff.filter((q) => q.t < q.l); if (!this.show) return;
    // 浮空时脚下有两团小火托着 | Two small flames carry her while she floats
    this.feet = near(this.feet, this.floating && this.pos.y > .1 ? 1 : 0, 6, dt); if (this.feet > .04) for (const [n, s] of [['toe_L', 1], ['toe_R', -1]]) { p.setFromMatrixPosition(c.by[n].matrixWorld); d.set(-this.vel.x * .16, -1, -this.vel.z * .16).normalize(); p.addScaledVector(d, .02); for (let j = 0; j < 2; j++) { const h = (.24 - j * .07) * this.feet; F.push(p.x, p.y, p.z, h * .56, h, 2, t * (38 + j * 5) + s * 9 + j * 23, .95, .35, d.x, d.y, d.z, 0, s * (j ? -1 : 1), .04); } }
    // 吐火（590 章）| Fire breath (ch. 590)
    const e = this.emote, on = e?.id === 'breath' && e.t > 1.0 && e.t < 2.45; if (on) { c.mouth(p, d); d.y = Math.max(d.y, -.16); d.normalize(); this.emit += dt * 46; const R = () => (this.rnd() - .5) * .16; while (this.emit > 1) { this.emit--; this.jets.push({ p: p.clone(), v: d.clone().add(V(R(), R(), R())).multiplyScalar(2.6 + this.rnd() * .9), a: 0, l: .50 + this.rnd() * .2, f: this.rnd() * 64, s: this.rnd() > .5 ? 1 : -1 }); } }
    let hot = 0; for (const j of this.jets) { j.a += on ? dt : dt * 1.7; j.v.multiplyScalar(Math.exp(-1.4 * dt)); j.v.y += dt * .9; j.p.addScaledVector(j.v, dt); const k = j.a / j.l; if (k >= 1) continue; d.copy(j.v).normalize(); const s = .06 + .42 * Math.pow(k, .8); F.push(j.p.x - d.x * s * .8, j.p.y - d.y * s * .8, j.p.z - d.z * s * .8, s, s * 2.1, 2, j.f + j.a * 40, 1.05 * (1 - k * .4), .45, d.x, d.y, d.z, 0, j.s, .06 + .6 * k * k); hot += .03; } this.jets = this.jets.filter((j) => j.a < j.l); this.glow = near(this.glow, Math.min(1, hot), 10, Math.max(dt, 1e-4));
  }
}
export { EMOTES };
