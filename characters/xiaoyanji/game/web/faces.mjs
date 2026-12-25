// 把 9 种表情画成贴图，给 Unity、Unreal 这类引擎直接用 | Draws the 9 expressions as textures for engines such as Unity or Unreal.
// 用法 | Usage: node game/web/faces.mjs -> game/model/textures/face_*.png，然后重新运行 build.py | then run build.py again
import { build } from 'esbuild';
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, '../model/textures');
const js = (await build({ entryPoints: [path.join(here, 'src/face.js')], bundle: true, format: 'iife', globalName: 'F', write: false })).outputFiles[0].text;
const atlas = 'data:image/png;base64,' + fs.readFileSync(path.join(dir, 'atlas_base.png')).toString('base64');
const b = await chromium.launch(); const p = await b.newPage(); await p.addScriptTag({ content: js });
const out = await p.evaluate(async (atlas) => {
  const im = new Image(); im.src = atlas; await im.decode(); const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = im.width; c.height = im.height; g.drawImage(im, 0, 0); const skin = g.getImageData(im.width / 2, Math.round(im.height * .5 / 16), 1, 1).data;
  const S = 1024, B = F.BOX, W = Math.round(B.w / 1000 * S * 2), H = Math.round(B.h / 1000 * S * 2), f = document.createElement('canvas'), o = document.createElement('canvas'), r = {}; f.width = W; f.height = H; o.width = o.height = S; const q = o.getContext('2d'); q.imageSmoothingQuality = 'high';
  for (const n in F.EXPR) { F.drawFace(f.getContext('2d'), W, H, F.EXPR[n], 0, 0); q.fillStyle = `rgb(${skin[0]},${skin[1]},${skin[2]})`; q.fillRect(0, 0, S, S); q.drawImage(f, B.x / 1000 * S, B.y / 1000 * S, B.w / 1000 * S, B.h / 1000 * S); r[n === 'smile' ? 'default' : n] = o.toDataURL('image/png'); }
  return r;
}, atlas);
for (const n in out) fs.writeFileSync(path.join(dir, `face_${n}.png`), Buffer.from(out[n].split(',')[1], 'base64'));
await b.close(); console.log('ok', Object.keys(out).join(' '));
