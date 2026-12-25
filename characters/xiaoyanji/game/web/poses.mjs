// 拍 12 个动作，拼成一张总览图 | Photographs 12 actions and lays them out as one overview picture.
// 用法 | Usage: node game/web/poses.mjs 输出.jpg
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// 名字、英文、开始方式、经过几秒、镜头角度、距离 | name, English, how it starts, seconds, camera yaw, distance
const S = [
  ['站着', 'Idle', '', 1.2, .22, 3.2], ['走', 'Walk', 'p.auto={a:p.head,run:false}', 1.62, .7, 3.3], ['跑', 'Run', 'p.auto={a:p.head,run:true}', 2.16, .95, 3.6], ['跳', 'Jump', 'p.jump()', .52, .4, 3.7],
  ['挥手', 'Wave', 'p.do("wave")', 1.0, .15, 3.1], ['要抱抱', 'Hug me', 'p.do("hug")', 1.45, .25, 3.1], ['拍胸脯', 'Leave it to me', 'p.do("pat")', 1.6, -.15, 3.1], ['鼓腮吐火', 'Fire breath', 'p.do("breath")', 1.75, .35, 3.7],
  ['转圈圈', 'Twirl', 'p.do("spin")', 1.63, 0, 3.4], ['赌气背影', 'Sulk', 'p.do("sulk")', 2.45, 0, 3.2], ['跳舞', 'Dance', 'p.do("dance")', 1.45, .15, 3.1], ['浮空', 'Float', 'p.toggleFloat(true)', 2.2, .35, 3.7],
];
const page = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist/小炎姬动作演示.html');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 600, height: 720 } }); const shots = [];
for (const [zh, en, js, T, yaw, dist] of S) {
  await p.goto('about:blank'); await p.goto(pathToFileURL(page).href + '#test'); await p.waitForFunction('window.demo', null, { timeout: 60000 });
  await p.evaluate(([js, T, yaw, d]) => { const p = demo.play; demo.chr.nextBlink = 99; p.yaw = p.ty = 0; p.dist = p.td = d; for (let i = 0; i < 60; i++) demo.step(1 / 60); new Function('p', js)(p); p.ty = p.yaw = p.lightYaw = yaw; for (let t = 0; t < T; t += 1 / 60) demo.step(1 / 60); demo.render(); }, [js, T, yaw, dist]);
  shots.push([await p.evaluate(() => document.getElementById('c').toDataURL('image/jpeg', .96)), zh, en]);
}
await p.goto('about:blank'); await p.setViewportSize({ width: 2400, height: 2160 });
const url = await p.evaluate(async (L) => {
  const c = document.createElement('canvas'); c.width = 2400; c.height = 2160; const g = c.getContext('2d');
  for (const [i, [src, zh, en]] of L.entries()) { const m = new Image(); m.src = src; await m.decode(); const x = (i % 4) * 600, y = Math.floor(i / 4) * 720; g.drawImage(m, x, y); g.shadowColor = 'rgba(60,15,35,.8)'; g.shadowBlur = 10; g.fillStyle = '#fff3e6'; g.font = '700 34px "Noto Sans CJK SC","PingFang SC","WenQuanYi Zen Hei",sans-serif'; g.fillText(zh, x + 28, y + 660); g.fillStyle = '#ffdcc0'; g.font = '400 20px "Noto Sans CJK SC","PingFang SC","WenQuanYi Zen Hei",sans-serif'; g.fillText(en, x + 28, y + 692); g.shadowBlur = 0; }
  return c.toDataURL('image/jpeg', .92);
}, shots);
fs.writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64')); await b.close(); console.log('ok');
