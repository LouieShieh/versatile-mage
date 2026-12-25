import * as THREE from 'three';
import info from '../assets/flipbooks.json';
import flameI from '../assets/flame_i.webp'; import flameA from '../assets/flame_a.webp'; import flameM from '../assets/flame_m.webp';
import seaI from '../assets/sea_i.webp'; import seaA from '../assets/sea_a.webp'; import seaM from '../assets/sea_m.webp';
import torchI from '../assets/torch_i.webp'; import torchA from '../assets/torch_a.webp'; import torchM from '../assets/torch_m.webp';
import burstI from '../assets/burst_i.webp'; import burstA from '../assets/burst_a.webp'; import burstM from '../assets/burst_m.webp';

// 火焰贴图：由 tools/fire-flipbook 的流体模拟拍成，每种 64 帧，全部放进一个贴图数组。
// Fire textures: filmed from the fluid simulation in tools/fire-flipbook, 64 frames each, all packed into one texture array.
export const FRAMES = 64;
export const BOOK = { flame: 0, sea: 1, torch: 2, burst: 3 };        // 单团火、火墙、火舌、爆炸 | single fire, wall of fire, tongue of fire, explosion
export const ASPECT = [info.flame.aspect, info.sea.aspect, info.torch.aspect, info.burst.aspect]; // 宽 / 高 | width / height
const W = 256, H = 320, MW = 64, MH = 80;

const load = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('texture')); i.src = url; });
function grey(img, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; }
// 从 8×8 拼图里取出每一帧，写进贴图数组的一层；行倒过来存，让 v=0 是火的底部 | Copy each frame of the 8x8 sheet into one array layer; rows are flipped so v=0 is the base of the fire
function unpack(src, sw, w, h, y0, dst, book, ch, n) {
  for (let f = 0; f < FRAMES; f++) { const fx = (f % 8) * w, fy = y0 + (f >> 3) * h, o = (book * FRAMES + f) * w * h * n + ch; for (let y = 0; y < h; y++) { let s = ((fy + h - 1 - y) * sw + fx) * 4, d = o + y * w * n; for (let x = 0; x < w; x++, s += 4, d += n) dst[d] = src[s]; } }
}
function array(data, w, h, mip) {
  const t = new THREE.DataArrayTexture(data, w, h, FRAMES * 4); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.magFilter = THREE.LinearFilter; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = mip; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
export async function loadFlipbooks() {
  const sets = [[flameI, flameA, flameM], [seaI, seaA, seaM], [torchI, torchA, torchM], [burstI, burstA, burstM]]; const col = new Uint8Array(W * H * 2 * FRAMES * 4), mot = new Uint8Array(MW * MH * 2 * FRAMES * 4);
  for (let b = 0; b < 4; b++) {
    const [i, a, m] = await Promise.all(sets[b].map(load));
    unpack(grey(i, W * 8, H * 8), W * 8, W, H, 0, col, b, 0, 2); unpack(grey(a, W * 8, H * 8), W * 8, W, H, 0, col, b, 1, 2);
    const d = grey(m, MW * 8, MH * 16); unpack(d, MW * 8, MW, MH, 0, mot, b, 0, 2); unpack(d, MW * 8, MW, MH, MH * 8, mot, b, 1, 2);
  }
  return { tFire: { value: array(col, W, H, true) }, tMove: { value: array(mot, MW, MH, false) } };
}
