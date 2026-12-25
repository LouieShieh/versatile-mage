// 用法：npm install && npm run build  -> 生成单个网页文件 | Usage: npm install && npm run build  -> builds a single web page
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const models = path.join(here, '../models');
const info = JSON.parse(fs.readFileSync(path.join(here, 'info.json'), 'utf8'));
const b64 = (name) => fs.readFileSync(path.join(models, name)).toString('base64');
const webp = (name) => `data:image/webp;base64,${b64(name)}`;
const list = (name, fn) => `export const ${name} = ${JSON.stringify(info.map(fn))};\n`;

// 模型和贴图都嵌进网页，断网也能打开 | models and textures are embedded so the page works offline
fs.writeFileSync(
  path.join(here, 'src/assets.js'),
  list('GLB', (d) => b64(`${d.key}.glb`)) + list('BLINK', (d) => webp(`${d.key}_blink.webp`)) + list('THUMB', (d) => webp(`${d.key}_thumb.webp`)),
);

const out = await build({
  entryPoints: [path.join(here, 'src/main.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2021', 'safari15.4'],
  write: false,
  legalComments: 'eof',
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const font = `@font-face{font-family:XYJ;src:url(data:font/woff2;base64,${b64('title.woff2')}) format("woff2");font-weight:900}`;
const html = fs
  .readFileSync(path.join(here, 'src/index.html'), 'utf8')
  .replace('/*FONT*/', () => font)
  .replace('<!--SCRIPT-->', () => `<script>${js}</script>`);
fs.mkdirSync(path.join(here, 'dist'), { recursive: true });
fs.writeFileSync(path.join(here, 'dist/小炎姬六种形象.html'), html);
console.log('ok', (html.length / 1048576).toFixed(1) + ' MB');
