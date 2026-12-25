// 小炎姬的脸：眼睛、眉毛、嘴巴都用参数画，表情之间可以平滑过渡。
// Xiao Yanji's face: eyes, brows and mouth are drawn from parameters, so expressions blend smoothly.
export const BOX = { x: 140, y: 400, w: 720, h: 540 }; // 画布在脸上的范围（脸为 1000 见方）| canvas area on the 1000-unit face square

const C = {
  ex: 178, ey: 634, ew: 1.14, eh: 1.11, tilt: 4, lash: '#3a1218', rim: '#2a0812', iris: [[0, '#1e0610'], [.40, '#6e1420'], [.72, '#d8482a'], [1, '#ffb04a']],
  glow: '255,216,106', blush: '255,122,100', brow: '#9a3a2c', fold: '#c08068', low: '#b8705e', white: '#fffaf6', spark: '#ffe9a8', pupil: '#16040a', shade: '#5a2a4a', mouth: '#7a2622', nose: '#d98a74',
};

// 表情参数。eye 睁眼程度，happy 闭眼时弯成笑眼，squint 下眼皮上抬，by/bt 眉毛高低和角度，m 嘴：半宽、上唇弧度、下唇弧度、上下圆度、高低
// Expression parameters. eye: openness; happy: closed eyes curve into a smile; squint: raised lower lid; by/bt: brow height and tilt; m: mouth half width, upper curve, lower curve, roundness, height
const base = { eye: 1, happy: 0, squint: 0, by: 0, bt: 0, small: 1, blush: .38, m: [44, 18, 26, .64, .73, 0], puff: 0, jaw: 0 };
const X = (o) => ({ ...base, ...o });
export const EXPR = {
  smile: X({}),
  happy: X({ eye: 0, happy: 1, by: -10, blush: .55, m: [46, 10, 62, .55, .86, -2], jaw: .6 }),
  joy: X({ eye: 1.04, squint: .35, by: -12, blush: .5, m: [44, 10, 66, .55, .88, -4], jaw: .7 }),
  surprise: X({ eye: 1.12, by: -22, bt: 2, small: .86, blush: .3, m: [17, -20, 34, 1, 1, 14], jaw: .8 }),
  angry: X({ eye: .80, by: 14, bt: -17, blush: .62, m: [26, -17, -9, .6, .55, 12], puff: .34 }),
  puff: X({ eye: .92, by: 6, bt: -10, blush: .7, m: [9, -9, 10, 1, 1, 10], puff: .62 }),
  shy: X({ eye: .66, by: -4, bt: 11, blush: .95, m: [20, 9, 13, .6, .7, 2] }),
  sleepy: X({ eye: .42, by: 4, bt: 7, blush: .38, m: [16, -7, 11, 1, 1, 8], jaw: .2 }),
  blow: X({ eye: .84, by: 4, bt: -8, blush: .5, m: [13, -17, 20, 1, 1, 12], jaw: .5 }),
};
export const lerpExpr = (a, b, k) => { const o = {}; for (const i in base) o[i] = i === 'm' ? a.m.map((x, j) => x + (b.m[j] - x) * k) : a[i] + (b[i] - a[i]) * k; return o; };

const bez = (p, n = 18) => { const o = []; let q = p[0]; for (let i = 1; i < p.length; i++) { const [a, b, c] = p[i]; for (let j = i > 1 ? 1 : 0; j <= n; j++) { const t = j / n, u = 1 - t; o.push([u * u * u * q[0] + 3 * u * u * t * a[0] + 3 * u * t * t * b[0] + t * t * t * c[0], u * u * u * q[1] + 3 * u * u * t * a[1] + 3 * u * t * t * b[1] + t * t * t * c[1]]); } q = c; } return o; };
const TOP = bez([[-82, 2], [[-78, -50], [-46, -92], [6, -96]], [[58, -98], [92, -58], [96, 2]]]);
const BOT = bez([[-82, 2], [[-66, 62], [-22, 92], [26, 89]], [[72, 84], [94, 42], [96, 2]]]);
const LASH = bez([[-95, 10], [[-90, -46], [-52, -108], [8, -112]], [[54, -114], [88, -88], [104, -48]], [[111, -44], [119, -46], [127, -51]], [[126, -38], [119, -27], [110, -20]], [[108, -6], [107, 16], [101, 36]], [[99, 12], [92, -18], [78, -40]], [[60, -68], [34, -80], [6, -79]], [[-38, -77], [-72, -42], [-95, 10]]], 10);
const FOLD = bez([[-40, -119], [[-10, -134], [30, -134], [60, -116]], [[72, -108], [82, -98], [88, -88]], [[62, -116], [24, -130], [-40, -119]]], 10);
const LOW = bez([[88, 46], [[80, 76], [58, 94], [26, 97]], [[8, 98], [-10, 97], [-24, 92]], [[6, 93], [60, 88], [88, 46]]], 10);
const at = (P, x) => { if (x <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (x <= P[i][0]) { const a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / Math.max(1e-6, b[0] - a[0]); } return P[P.length - 1][1]; };
const mix = (a, b, k) => a + (b - a) * k, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

function eye(g, sx, p, lx, ly) {
  const o = p.eye, hump = (x) => 1 - ((cl(x, -86, 98) - 6) / 92) ** 2;
  const shut = (x) => mix(22 + 36 * hump(x), 32 - 60 * hump(x), p.happy);
  const slant = (x) => p.bt < 0 ? -p.bt * .55 * cl((30 - x) / 110) * cl(o * 2) : 0; // 生气时内眼角压低 | the inner lid drops when angry
  const lid = (x) => mix(shut(x), at(TOP, x), o) + slant(x);
  const bot = (x) => mix(shut(x), at(BOT, x) - p.squint * 26 * hump(x), cl(o * 1.5));
  const poly = (P) => { g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
  g.save(); g.translate(500 + sx * C.ex, C.ey); g.scale(sx * C.ew, C.eh); g.rotate(C.tilt * Math.PI / 180);
  if (o > .06) {
    const xs = Array.from({ length: 41 }, (_, i) => -82 + 178 * i / 40);
    g.save(); poly([...xs.map((x) => [x, lid(x)]), ...xs.slice().reverse().map((x) => [x, Math.max(lid(x), bot(x))])]); g.clip();
    g.fillStyle = C.white; g.fillRect(-100, -130, 220, 260);
    g.save(); g.translate(7 * sx + lx * sx, ly); g.save(); g.scale(1.12 * p.small, p.small);
    const el = (x, y, a, b, f, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fillStyle = f; g.fill(); };
    el(2, -2, 68, 91, C.rim); let q = g.createLinearGradient(0, -87, 0, 83); C.iris.forEach(([a, c]) => q.addColorStop(a, c)); el(2, -2, 61, 85, q);
    g.save(); g.beginPath(); g.ellipse(2, -2, 61, 85, 0, 0, 7); g.clip(); g.translate(2, 69); g.scale(1, 170 / 122); q = g.createRadialGradient(0, 0, 0, 0, 0, 76); q.addColorStop(0, `rgba(${C.glow},1)`); q.addColorStop(.55, `rgba(${C.glow},.55)`); q.addColorStop(1, `rgba(${C.glow},0)`); g.fillStyle = q; g.fillRect(-90, -140, 180, 260); g.restore();
    g.globalAlpha = .75; g.fillStyle = C.spark; g.fill(new Path2D('M-40,38 C-28,70 30,72 44,38 C34,58 -24,58 -40,38Z')); g.globalAlpha = 1; el(2, -6, 25, 39, C.pupil); g.restore();
    // 上眼皮投在眼球上的影子 | shadow of the upper lid on the eyeball
    g.restore(); g.globalAlpha = .36; g.fillStyle = C.shade; g.beginPath(); xs.forEach((x, i) => { const y = lid(x) + 34 + 14 * (1 - hump(x)); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.lineTo(110, -140); g.lineTo(-100, -140); g.fill(); g.globalAlpha = 1;
    const h = -sx; g.translate(7 * sx + lx * sx * .75, ly * .75); el(2 + h * 26, -40, 21, 27, '#fff', -14 * sx * Math.PI / 180); g.globalAlpha = .92; el(2 - h * 28, 38, 11, 13, '#fff'); g.globalAlpha = .8; el(2 - h * 13, 58, 5.5, 5.5, '#fff'); g.globalAlpha = 1; g.restore();
    g.globalAlpha = cl(o * 1.6 - .5); g.fillStyle = C.low; poly(LOW.map(([x, y]) => [x, y + bot(x) - at(BOT, x)])); g.fill(); g.globalAlpha = 1;
  }
  const k = mix(.70, 1, cl(o)); g.fillStyle = C.lash; poly(LASH.map(([x, y]) => { const c = cl(x, -82, 96); return [x, lid(c) + (y - at(TOP, c)) * k]; })); g.fill();
  g.globalAlpha = .55 * mix(.5, 1, cl(o)); g.fillStyle = C.fold; const dy = (lid(6) - at(TOP, 6)) * .42; poly(FOLD.map(([x, y]) => [x, y + dy])); g.fill(); g.globalAlpha = 1; g.restore();
}

function mouth(g, m) {
  const [w, u, l, a, b, y0] = m, gap = (l - u) * .75; g.save(); g.translate(500, 842 + y0); const p = new Path2D(); p.moveTo(-w, 0); p.bezierCurveTo(-w * a, u, w * a, u, w, 0); p.bezierCurveTo(w * b, l, -w * b, l, -w, 0); p.closePath();
  const open = cl((gap - 9) / 10); g.fillStyle = C.mouth; g.fill(p);
  if (open > 0) {
    g.save(); g.clip(p); g.globalAlpha = open; g.fillStyle = '#a8323a'; g.fillRect(-60, -60, 120, 160);
    g.fillStyle = '#f58a86'; g.beginPath(); g.ellipse(0, l * .75 + 4, w * .62, gap * .46, 0, 0, 7); g.fill();
    if (w > 30) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-w * .8, -20); g.lineTo(w * .8, -20); g.lineTo(w * .72, u * .75 + 9); g.quadraticCurveTo(0, u * .75 + 14, -w * .72, u * .75 + 9); g.fill(); } g.restore();
  }
  g.strokeStyle = C.mouth; g.lineWidth = mix(3, 5, open); g.lineJoin = 'round'; g.stroke(p);
  g.globalAlpha = .7; g.strokeStyle = C.nose; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); const d = Math.max(36, l * .75 + 16); g.moveTo(-12, d); g.quadraticCurveTo(0, d + 4, 12, d); g.stroke(); g.restore();
}

export function drawFace(g, W, H, p, lx = 0, ly = 0) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(W / BOX.w, 0, 0, H / BOX.h, -BOX.x * W / BOX.w, -BOX.y * H / BOX.h);
  for (const s of [-1, 1]) { g.save(); g.translate(500 + s * 222, 768); g.scale(1, 52 / 92); const q = g.createRadialGradient(0, 0, 0, 0, 0, 92); [[0, 1], [.5, .55], [1, 0]].forEach(([o, a]) => q.addColorStop(o, `rgba(${C.blush},${p.blush * a})`)); g.fillStyle = q; g.fillRect(-92, -92, 184, 184); g.restore(); }
  g.fillStyle = g.strokeStyle = C.nose; g.lineWidth = 2.5; const n = new Path2D('M497,768 C503,775 503,781 495,784 C499,780 499,774 497,768Z'); g.fill(n); g.stroke(n);
  mouth(g, p.m); eye(g, -1, p, lx, ly); eye(g, 1, p, lx, ly);
  for (const s of [-1, 1]) { g.save(); g.translate(500 + s * 186, 478 + p.by); g.scale(s, 1); g.rotate((4 + p.bt) * Math.PI / 180); g.fillStyle = C.brow; g.fill(new Path2D('M-66,6 C-36,-18 26,-26 74,4 C30,-10 -28,-4 -63,16 C-70,18 -72,10 -66,6Z')); g.restore(); }
}
