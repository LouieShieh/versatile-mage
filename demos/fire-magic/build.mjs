// 用法：npm install && node build.mjs  -> 生成单个网页文件 dist/火系技能演示.html | Usage: npm install && node build.mjs  -> builds a single web page, dist/火系技能演示.html
import { build } from 'esbuild'; import fs from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: ['es2021', 'safari15.4'], loader: { '.webp': 'dataurl' }, write: false, legalComments: 'eof' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'); const html = fs.readFileSync('src/index.html', 'utf8').replace('<!--SCRIPT-->', () => `<script>${js}</script>`);
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/火系技能演示.html', html); console.log('ok', (html.length / 1024).toFixed(0) + ' KB');
