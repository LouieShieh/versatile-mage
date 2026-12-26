// 把模型和贴图压缩后嵌进网页，断网也能打开。这个演示页和火系技能地图（demos/fire-magic/build.mjs）都用它。
// Compresses the model and its textures into the page so it works offline. Used by this demo page and by the fire-magic map (demos/fire-magic/build.mjs).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const model = path.join(path.dirname(fileURLToPath(import.meta.url)), '../model');
const png = (n) => `data:image/png;base64,${fs.readFileSync(path.join(model, 'textures', `${n}.png`)).toString('base64')}`;
export const modelPlugin = { name: 'model', setup(b) {
  b.onResolve({ filter: /^virtual:model$/ }, () => ({ path: 'model', namespace: 'v' }));
  b.onLoad({ filter: /.*/, namespace: 'v' }, () => {
    const glb = zlib.gzipSync(fs.readFileSync(path.join(model, '小炎姬.glb')), { level: 9 }).toString('base64'), tex = Object.fromEntries(['atlas_base', 'atlas_shade', 'skirt_base', 'skirt_shade'].map((n) => [n, png(n)]));
    return { contents: `export const GLB=${JSON.stringify(glb)};export const TEX=${JSON.stringify(tex)};` };
  });
} };
