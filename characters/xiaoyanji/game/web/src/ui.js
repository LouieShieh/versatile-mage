// 界面：动作按钮、表情、模型查看方式、手机摇杆 | Interface: emote buttons, expressions, model views and a touch stick.
import { EMOTES } from './motion.js';

const MOODS = [['', '自动', 'Auto'], ['smile', '微笑', 'Smile'], ['happy', '笑眯眼', 'Happy'], ['joy', '开心', 'Joy'], ['surprise', '惊讶', 'Surprised'], ['shy', '害羞', 'Shy'], ['angry', '生气', 'Angry'], ['puff', '鼓腮', 'Puffed'], ['sleepy', '犯困', 'Sleepy']];
const VIEWS = [['color', '成品', 'Final'], ['clay', '白模', 'Clay'], ['wire', '线框', 'Wireframe'], ['bone', '骨骼', 'Skeleton']];
const el = (t, c, h = '') => { const e = document.createElement(t); if (c) e.className = c; e.innerHTML = h; return e; };
export function ui(play, chr, view) {
  const root = document.getElementById('ui'); const two = (zh, en, k = '') => `${k ? `<kbd>${k}</kbd>` : ''}<b>${zh}</b><i>${en}</i>`;
  const btn = (box, html, fn, title) => { const b = el('button', '', html); b.type = 'button'; if (title) b.title = title; b.addEventListener('click', () => { fn(); b.blur(); }); box.append(b); return b; };
  root.append(el('header', '', '<h1>小炎姬</h1><p>三渲二游戏模型 · 动作演示<br><span>Xiao Yanji, cel-shaded game model</span></p>'));
  const bar = el('nav', 'bar'); const move = el('div', 'grp'); btn(move, two('跳', 'Jump', '空格'), () => play.jump()); const fl = btn(move, two('浮空', 'Float', 'F'), () => play.toggleFloat(), '小说第 509 章 | novel ch. 509'); bar.append(move);
  const em = el('div', 'grp'); const eb = EMOTES.map((e, i) => btn(em, two(e.zh, e.en, i + 1), () => play.do(e.id), e.ch ? `小说第 ${e.ch} 章 | novel ch. ${e.ch}` : '')); bar.append(em); const au = el('div', 'grp'); const ab = btn(au, two('自动演示', 'Auto show', 'C'), () => play.toggleDemo()); bar.append(au); root.append(bar);
  const side = el('aside'); const sec = (zh, en) => { const s = el('section', '', `<h2>${zh}<i>${en}</i></h2>`), g = el('div', 'grid'); s.append(g); side.append(s); return g; };
  const g1 = sec('表情', 'Expression'); const mb = MOODS.map(([k, zh, en]) => [k, btn(g1, two(zh, en), () => { play.mood = k || null; mark(); })]); const g2 = sec('看模型', 'Model view'); const vb = VIEWS.map(([k, zh, en]) => [k, btn(g2, two(zh, en), () => { view(k); cur = k; mark(); })]); let cur = 'color';
  const info = el('p', 'info', `${Math.round(chr.tris / 1e4)} 万个面，${chr.bones.length} 根骨头<br><span>${Math.round(chr.tris / 1000)}k triangles, ${chr.bones.length} bones</span><br><em></em>`); side.append(info); root.append(side); const fps = info.querySelector('em');
  const tog = el('button', 'tog', '☰'); tog.type = 'button'; tog.setAttribute('aria-label', '表情和模型 | Expressions and model'); tog.addEventListener('click', () => side.classList.toggle('open')); root.append(tog);
  root.append(el('footer', '', '<b>WASD</b> 走，按住 <b>Shift</b> 跑，拖动转镜头，滚轮放大。浮空时 <b>空格</b> 上升，<b>X</b> 下降。<br><span>WASD to walk, hold Shift to run, drag to orbit, scroll to zoom. While floating: Space up, X down.</span>'));
  // 手机摇杆 | touch stick
  const st = el('div', 'stick', '<i></i>'), knob = st.firstChild; let id = null; const mv = (e) => { const r = st.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } knob.style.transform = `translate(${x * R * .6}px,${y * R * .6}px)`; play.stick = l > .15 ? { x, y: -y } : null; if (play.demo) play.toggleDemo(); };
  st.addEventListener('pointerdown', (e) => { id = e.pointerId; st.setPointerCapture(id); mv(e); }); st.addEventListener('pointermove', (e) => { if (e.pointerId === id) mv(e); }); const end = () => { id = null; play.stick = null; knob.style.transform = ''; }; st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end); root.append(st);
  function mark() { eb.forEach((b, i) => b.classList.toggle('on', play.emote?.id === EMOTES[i].id)); fl.classList.toggle('on', play.floating); ab.classList.toggle('on', !!play.demo); mb.forEach(([k, b]) => b.classList.toggle('on', (play.mood || '') === k)); vb.forEach(([k, b]) => b.classList.toggle('on', cur === k)); }
  play.changed = mark; mark(); let n = 0; return { fps(f) { if (++n % 30 === 0) fps.textContent = `${Math.round(f)} 帧/秒 fps`; } };
}
