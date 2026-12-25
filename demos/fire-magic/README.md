# 火滋·爆裂 小演示 | Fire Burst: Blast demo

**中文** | [English](#english)

在一片平地上控制一个简单的人物，释放火系初阶魔法「火滋」的第三级「爆裂」。技能设定见[技能资料](../../docs/skills/fire-burst.zh-CN.md)。

![演示画面 | Screenshot](media/preview.jpg)

## 怎么玩

双击 `dist/火系技能演示.html`，不用安装任何东西。需要支持 WebGL2 的新版 Chrome 或 Safari。想先看效果，可以看 [15 秒视频](media/fire-burst-demo.mp4)。界面文字是中英双语。

**画面有强闪光**，可以按 Tab 打开参数面板调低。

| 按键 | 作用 |
|---|---|
| W A S D | 走动（按住 Shift 跑） |
| 按住左键 / E | 释放并把火握在手里，松开投出 |
| 右键 / F | 握拳，提前引爆；还没投出时是取消 |
| Q | 慢放 |
| V | 换视角 |
| C | 自动演示 |
| G | 在地上画出爆炸范围 |
| M | 切换“碰到就炸”和“握拳才炸” |
| 空格 | 跳 |
| R | 清场，回到原点 |
| Tab | 参数面板 |

## 改了源码后重新生成

需要 Node.js。在这个文件夹里运行：

```
npm install
npm run build
```

结果写进 `dist/火系技能演示.html`，和源码一起提交。

## 每个文件管什么

| 文件 | 内容 |
|---|---|
| `src/params.js` | 所有可调数值：范围、释放时间、速度、冲击力等 |
| `src/spell.js` | 技能流程：起手、握在手里、投出、落点停顿、爆炸；`applyBlast` 负责爆炸对物体的作用 |
| `src/startrack.js` | 七颗星子和星轨 |
| `src/volumes.js` | 掌心火、飞行火团、爆炸的火焰画面 |
| `src/sparks.js` | 火星 |
| `src/noise.js` | 火焰和地面用的 3D 噪声 |
| `src/world.js` | 平地、焦痕、天空、月光 |
| `src/mage.js` | 人物和动作 |
| `src/audio.js` | 声音，全部用代码合成 |
| `src/post.js` | 光晕、热浪扭曲、调色 |
| `src/main.js` | 操作、镜头、界面、自动演示 |
| `src/index.html` | 网页外壳和界面样式 |

## 以后加“能破坏的东西”从哪里接

爆炸时会调用 `applyBlast(bodies, 爆心)`。把能被影响的东西放进 `bodies`，给它写两个函数：

- `center()`：返回自己的位置。
- `onBlast(h)`：收到爆炸的信息，由它自己决定被推开、烧着还是碎掉。

| `h` 里的值 | 含义 |
|---|---|
| `h.impulse` | 冲击的方向和大小 |
| `h.heat` | 受热程度 |
| `h.dist` | 离爆心多远 |
| `h.inCore` | 是否在中心圈 |
| `h.inOuter` | 是否在外圈 |

现在 `bodies` 里只有人物自己。

---

## English

Control a simple character on flat ground and cast Blast, the third level of Fire Burst (火滋), the basic Fire spell. The design background is in the [skill reference](../../docs/skills/fire-burst.en.md).

### How to play

Double-click `dist/火系技能演示.html`; nothing needs to be installed. It requires a recent Chrome or Safari with WebGL2. To see the effect first, watch the [15-second video](media/fire-burst-demo.mp4). The in-game interface shows both Chinese and English.

**The demo contains bright flashes.** Press Tab to open the settings panel and turn them down.

| Key | Action |
|---|---|
| W A S D | Walk (hold Shift to run) |
| Hold left mouse button / E | Cast and hold the fire in the hand; release to throw |
| Right mouse button / F | Clench the fist to detonate early; cancels the spell if it has not been thrown yet |
| Q | Slow motion |
| V | Change camera view |
| C | Auto demo |
| G | Draw the blast range on the ground |
| M | Switch between "explodes on contact" and "explodes when the fist is clenched" |
| Space | Jump |
| R | Clear the scene and return to the start point |
| Tab | Settings panel |

### Rebuilding after a source change

Node.js is required. In this folder, run:

```
npm install
npm run build
```

The result is written to `dist/火系技能演示.html`. Commit it together with the source.

### What each file does

| File | Content |
|---|---|
| `src/params.js` | All tunable values: range, cast time, speed, blast force and so on |
| `src/spell.js` | Spell flow: wind-up, holding, throwing, the hush at the impact point, explosion; `applyBlast` handles what the explosion does to objects |
| `src/startrack.js` | The seven stars and the star track |
| `src/volumes.js` | Fire visuals: palm fire, flying fireball, explosion |
| `src/sparks.js` | Sparks |
| `src/noise.js` | 3D noise used by the fire and the ground |
| `src/world.js` | Flat ground, scorch marks, sky, moonlight |
| `src/mage.js` | The character and its animation |
| `src/audio.js` | Sound, entirely synthesized in code |
| `src/post.js` | Bloom, heat distortion, color grading |
| `src/main.js` | Controls, camera, interface, auto demo |
| `src/index.html` | Page shell and interface styles |

### Where to plug in destructible objects later

Each explosion calls `applyBlast(bodies, origin)`. Put anything that can be affected into `bodies` and give it two functions:

- `center()`: returns its position.
- `onBlast(h)`: receives the blast information and decides for itself whether to be pushed, catch fire or break apart.

| Value in `h` | Meaning |
|---|---|
| `h.impulse` | Direction and strength of the push |
| `h.heat` | How much heat it receives |
| `h.dist` | Distance from the blast center |
| `h.inCore` | Whether it is inside the core circle |
| `h.inOuter` | Whether it is inside the outer circle |

At the moment `bodies` contains only the character.
