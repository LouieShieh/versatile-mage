// 用法：在 characters/xiaoyanji 里 npm install，然后 node game/web/build.mjs -> 生成单个网页文件
// Usage: npm install in characters/xiaoyanji, then node game/web/build.mjs -> builds a single web page
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { modelPlugin } from './model.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = await build({ entryPoints: [path.join(here, 'src/main.js')], bundle: true, minify: true, format: 'iife', target: ['es2022', 'safari16.4'], loader: { '.webp': 'dataurl' }, plugins: [modelPlugin], write: false, legalComments: 'eof' });
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync(path.join(here, 'src/index.html'), 'utf8').replace('<!--SCRIPT-->', () => `<script>${js}</script>`);
fs.mkdirSync(path.join(here, 'dist'), { recursive: true });
fs.writeFileSync(path.join(here, 'dist/小炎姬动作演示.html'), html);
console.log('ok', (html.length / 1048576).toFixed(1) + ' MB');
