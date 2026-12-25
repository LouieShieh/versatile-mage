// 用法：在 characters/xiaoyanji 里 npm install，然后 node game/web/build.mjs -> 生成单个网页文件
// Usage: npm install in characters/xiaoyanji, then node game/web/build.mjs -> builds a single web page
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const model = path.join(here, '../model');
const png = (n) => `data:image/png;base64,${fs.readFileSync(path.join(model, 'textures', `${n}.png`)).toString('base64')}`;
// 模型压缩后嵌进网页，断网也能打开 | the model is compressed and embedded, so the page works offline
const glb = zlib.gzipSync(fs.readFileSync(path.join(model, '小炎姬.glb')), { level: 9 }).toString('base64');
const data = { name: 'data', setup(b) { b.onResolve({ filter: /^virtual:model$/ }, () => ({ path: 'model', namespace: 'v' })); b.onLoad({ filter: /.*/, namespace: 'v' }, () => ({ contents: `export const GLB=${JSON.stringify(glb)};export const TEX=${JSON.stringify(Object.fromEntries(['atlas_base', 'atlas_shade', 'skirt_base', 'skirt_shade'].map((n) => [n, png(n)])))};` })); } };
const out = await build({ entryPoints: [path.join(here, 'src/main.js')], bundle: true, minify: true, format: 'iife', target: ['es2022', 'safari16.4'], loader: { '.webp': 'dataurl' }, plugins: [data], write: false, legalComments: 'eof' });
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync(path.join(here, 'src/index.html'), 'utf8').replace('<!--SCRIPT-->', () => `<script>${js}</script>`);
fs.mkdirSync(path.join(here, 'dist'), { recursive: true });
fs.writeFileSync(path.join(here, 'dist/小炎姬动作演示.html'), html);
console.log('ok', (html.length / 1048576).toFixed(1) + ' MB');
