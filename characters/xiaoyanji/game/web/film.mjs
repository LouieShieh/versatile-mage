// 逐帧录制自动演示 | Films the auto show frame by frame.
// 用法 | Usage: node game/web/film.mjs 输出.mp4 [宽 高 帧率 秒数]，需要 ffmpeg | needs ffmpeg
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [out, W = 1280, H = 720, FPS = 30, SEC = 0] = process.argv.slice(2).map((x, i) => (i ? +x : x));
const page = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist/小炎姬动作演示.html');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: W, height: H } });
await p.addInitScript(() => { let s = 7; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }); // 每次录出来都一样 | the same film every time
await p.goto(pathToFileURL(page).href + '#test'); await p.waitForFunction('window.demo', null, { timeout: 60000 });
await p.evaluate(([W, H]) => {
  const NAME = { idle: ['站着', 'Idle'], walk: ['走', 'Walk'], run: ['跑', 'Run'], jump: ['跳', 'Jump'], wave: ['挥手', 'Wave'], hug: ['要抱抱', 'Hug me', 2155], pat: ['拍胸脯', 'Leave it to me', 749], breath: ['鼓腮吐火', 'Fire breath', 590], spin: ['转圈圈', 'Twirl', 2447], sulk: ['赌气背影', 'Sulk', 1436], dance: ['跳舞', 'Dance'], float: ['浮空', 'Float', 509], fly: ['飘着走', 'Drift'], land: ['落地', 'Land'] };
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), k = H / 720; demo.play.toggleDemo();
  window.shot = (dt) => {
    for (let i = 0; i < 2; i++) demo.step(dt / 2); demo.render(); g.drawImage(document.getElementById('c'), 0, 0, W, H); const m = demo.play.demo, n = NAME[m.n]; g.globalAlpha = Math.min(1, m.t * 4, Math.max(0, (m.d - m.t) * 5)); g.shadowColor = 'rgba(60,15,35,.7)'; g.shadowBlur = 12 * k; g.fillStyle = '#fff3e6';
    g.font = `700 ${34 * k}px "Noto Sans CJK SC","Noto Sans SC","PingFang SC",sans-serif`; g.fillText(n[0], 48 * k, H - 74 * k); g.font = `400 ${17 * k}px "Noto Sans CJK SC","Noto Sans SC","PingFang SC",sans-serif`; g.fillStyle = '#ffdcc0'; g.fillText(n[1] + (n[2] ? `   小说第 ${n[2]} 章 | novel ch. ${n[2]}` : ''), 48 * k, H - 44 * k); g.globalAlpha = 1; g.shadowBlur = 0;
    return [c.toDataURL('image/jpeg', .95).slice(23), m.i, m.t];
  };
}, [W, H]);
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', FPS, '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', 18, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
let n = 0, seen = 0; for (;;) { const [j, i] = await p.evaluate((d) => window.shot(d), 1 / FPS); if (i > 0) seen = 1; if (seen && i === 0) break; if (SEC && n / FPS >= SEC) break; if (!ff.stdin.write(Buffer.from(j, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r)); if (++n % 100 === 0) console.log(n); }
ff.stdin.end(); await new Promise((r) => ff.on('close', r)); await b.close(); console.log('ok', n, 'frames');
