// 动作的公共部分：选动作、混合、表情时间表。演示网页（play.js）和火系技能地图（demos/fire-magic）都用它。
// Shared motion logic: choosing and blending clips, and the expression tracks. Used by the demo page (play.js) and by the fire-magic map (demos/fire-magic).
import * as THREE from 'three';

export const WALK = 1.05, RUN = 2.9, FLY = 2.4;
export const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const near = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
export const wrap = (a) => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };

// 小动作。ch 原著章号；look 看镜头的程度；face 表情时间表；yaw 整个人转多少 | Emotes. ch: novel chapter; look: how much she watches the camera; face: expression track; yaw: whole-body turn
export const EMOTES = [
  { id: 'wave', zh: '挥手', en: 'Wave', look: 1, face: [[0, 'joy'], [1.7, 'smile']] },
  { id: 'hug', zh: '要抱抱', en: 'Hug me', ch: 2155, look: .6, face: [[0, 'smile'], [.35, 'joy'], [1.2, 'happy'], [2.2, 'joy']] },
  { id: 'pat', zh: '拍胸脯', en: 'Leave it to me', ch: 749, look: .7, face: [[0, 'smile'], [.35, 'joy'], [1.4, 'happy'], [2.2, 'smile']] },
  { id: 'breath', zh: '鼓腮吐火', en: 'Fire breath', ch: 590, look: 0, side: .75, face: [[0, 'surprise'], [.22, 'puff'], [1.0, 'blow'], [2.5, 'smile']] },
  { id: 'spin', zh: '转圈圈', en: 'Twirl', ch: 2447, look: 0, face: [[0, 'joy'], [.4, 'happy'], [2.0, 'joy']], yaw: (t) => Math.PI * 4 * ease(.30, 1.85, t) },
  { id: 'sulk', zh: '赌气背影', en: 'Sulk', ch: 1436, look: 0, face: [[0, 'angry'], [3.5, 'smile']], yaw: (t) => 2.75 * (ease(.15, .85, t) - ease(3.45, 4.0, t)) },
  { id: 'dance', zh: '跳舞', en: 'Dance', ch: 1083, look: .35, loops: 2, face: [[0, 'joy'], [1.84, 'happy'], [3.68, 'joy'], [5.52, 'happy']] },
];

export class Motion {
  constructor(chr) { this.chr = chr; this.pos = chr.root.position; this.vel = new THREE.Vector3(); this.head = 0; this.phase = 0; this.t = 0; this.air = null; this.vy = 0; this.floating = false; this.alt = .34; this.emote = null; this.mood = null; this.lean = 0; }
  // 开始一个小动作，to 是要转向的方向 | start an emote; to: heading to turn towards
  start(id, to) { const e = EMOTES.find((x) => x.id === id), s = this.chr.act[id]; this.emote = { ...e, t: 0, d: s.d * (e.loops || 1), y0: this.head, y1: to + (e.side || 0) }; s.t = 0; }
  // 推进小动作，返回整个人额外转的角度 | advance the emote and return the extra whole-body turn
  emoteStep(dt) {
    const e = this.emote; let add = 0; if (!e) return 0; e.t += dt; if (e.t < .6) this.head = e.y0 + wrap(e.y1 - e.y0) * ease(0, .45, e.t); if (e.yaw) add = e.yaw(e.t); if (e.t >= e.d) { this.head = wrap(this.head + add); add = 0; this.emote = null; } return add;
  }
  jumpStep(dt) {
    const a = this.air; a.t += dt; if (a.k === 'pre' && a.t > .13) { a.k = 'fly'; this.vy = 2.65; } if (a.k === 'fly') { this.vy -= 7.4 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= 0 && this.vy < 0) { this.pos.y = 0; a.k = 'land'; a.t = 0; } } if (a.k === 'land' && a.t > .30) { this.air = null; return; }
    a.c = a.k === 'pre' ? a.t / .13 * .2 : a.k === 'land' ? .78 + a.t / .30 * .22 : this.vy > 0 ? .2 + .3 * (1 - this.vy / 2.65) : .5 + .28 * Math.min(1, -this.vy / 2.65);
  }
  pose(dt, sp) {
    const c = this.chr, A = c.act, w = {}, t = {}; const u = Math.min(1, sp / WALK), v = Math.min(1, Math.max(0, (sp - WALK) / (RUN - WALK))); this.phase = (this.phase + dt * sp / (.798 + (1.45 - .798) * v)) % 1; t.walk = this.phase * A.walk.d; t.run = this.phase * A.run.d;
    for (const k of ['idle', 'float', 'fly']) t[k] = (A[k].t + dt) % A[k].d; let fade = 9;
    if (this.air) { w.jump = 1; t.jump = this.air.c || 0; fade = { jump: 26 }; if (this.air.k === 'land' && sp > .5) { w.jump = 1 - this.air.t / .3; w.walk = (1 - v) * (1 - w.jump); w.run = v * (1 - w.jump); } }
    else if (this.emote) { const e = this.emote; w[e.id] = 1; t[e.id] = e.t % A[e.id].d; fade = 11; }
    else if (this.floating) { const f = Math.min(1, sp / FLY); w.float = 1 - f; w.fly = f; fade = 5; }
    else { w.idle = 1 - u; w.walk = u * (1 - v); w.run = v; fade = 14; }
    c.animate(dt, w, t, fade);
  }
  expression(sp) { const e = this.emote; if (e) { let f = 'smile'; for (const [t, n] of e.face) if (e.t >= t) f = n; return f; } if (this.mood) return this.mood; if (this.air) return this.air.k === 'fly' ? 'joy' : 'smile'; return sp > 1.8 ? 'joy' : 'smile'; }
}
