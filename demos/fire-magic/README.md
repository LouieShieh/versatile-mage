# 火系技能小演示 | Fire magic demo

**中文** | [English](#english)

在一片平地上控制一个简单的人物，释放两个火系技能：

- **火滋·爆裂**：初阶第三级。[技能资料](../../docs/skills/fire-burst.zh-CN.md)
- **天焰葬礼**：高阶，四级形态都有：焰雨、地狱火、千瓣焰花、炎姬剑羽。[技能资料](../../docs/skills/skyfire-burial.zh-CN.md)

![天焰葬礼 演示画面 | Screenshot of Skyfire Burial](media/preview.jpg)

## 怎么玩

双击 `dist/火系技能演示.html`，不用安装任何东西。需要支持 WebGL2 的新版 Chrome 或 Safari。想先看效果，可以看视频：[天焰葬礼](media/skyfire-burial-demo.mp4)、[火滋·爆裂](media/fire-burst-demo.mp4)、[第一人称](media/first-person-demo.mp4)。界面文字是中英双语。

**画面有强闪光**，可以按 Tab 打开参数面板调低。

| 按键 | 作用 |
|---|---|
| 1 到 5 | 换技能：火滋·爆裂、焰雨、地狱火、千瓣焰花、炎姬剑羽 |
| W A S D | 走动（按住 Shift 跑） |
| 按住左键 / E | 开始释放，松开出手 |
| C | 自动演示当前技能 |
| Q | 慢放 |
| V | 换视角：肩后 → 第一人称 → 正面 → 落点 |
| 空格 | 跳 |
| R | 清场，回到原点 |
| Tab | 参数面板：范围、高度、时间、火焰颜色等 |

天焰葬礼另有：

| 按键 | 作用 |
|---|---|
| 下雨时再按住左键 / E | 继续往天上送火，火雨不停 |
| 下雨时按住右键 / F | 把火云收拢，集中砸向准星 |
| 还没出手时按右键 / F | 取消 |
| X | 收火 |

火滋·爆裂另有：

| 按键 | 作用 |
|---|---|
| 右键 / F | 握拳，提前引爆；还没投出时是取消 |
| G | 在地上画出爆炸范围 |
| M | 切换“碰到就炸”和“握拳才炸” |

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
| `src/fx/firesprites.js` | 画火苗：把模拟出来的贴图变成场景里成百上千朵火 |
| `src/fx/flipbook.js`、`src/assets/` | 火焰贴图和读取方法。贴图由 [`tools/fire-flipbook`](../../tools/fire-flipbook/) 生成 |
| `src/fx/palette.js` | 四种火焰颜色 |
| `src/spell.js` | 火滋的流程：起手、握在手里、投出、落点停顿、爆炸；`applyBlast` 负责爆炸对物体的作用 |
| `src/startrack.js` | 火滋的七颗星子和星轨 |
| `src/skyfire/skyfire.js` | 天焰葬礼的流程和四种形态 |
| `src/skyfire/constellation.js` | 七幅星图、343 颗星子连成的星座 |
| `src/skyfire/cloud.js` | 火云 |
| `src/skyfire/firefield.js` | 火海：哪里在烧、怎么蔓延、哪里烧焦了 |
| `src/skyfire/stone.js`、`flower.js`、`swords.js` | 地狱火石、千瓣焰花、炎姬剑羽 |
| `src/volumes.js` | 体积画面的公共部分和光晕 |
| `src/sparks.js` | 火星 |
| `src/noise.js` | 火焰和地面用的 3D 噪声 |
| `src/world.js` | 平地、焦痕、大坑、天空、月光 |
| `src/mage.js` | 人物和动作 |
| `src/audio.js` | 声音，全部用代码合成 |
| `src/post.js` | 光晕、热浪扭曲、调色 |
| `src/main.js` | 操作、镜头、界面、自动演示 |
| `src/index.html` | 网页外壳和界面样式 |

## 以后加“能破坏的东西”从哪里接

每次爆炸都会调用 `applyBlast(bodies, 爆心)`：火滋的爆炸、地狱火石砸地、每一柄炎剑入地。把能被影响的东西放进 `bodies`，给它写两个函数：

- `center()`：返回自己的位置。
- `onBlast(h)`：收到爆炸的信息，由它自己决定被推开、烧着还是碎掉。

| `h` 里的值 | 含义 |
|---|---|
| `h.impulse` | 冲击的方向和大小 |
| `h.heat` | 受热程度 |
| `h.dist` | 离爆心多远 |
| `h.inCore` | 是否在中心圈 |
| `h.inOuter` | 是否在外圈 |

火海没有爆心，要看某个位置是不是在烧，读 `src/skyfire/firefield.js` 里的格子。现在 `bodies` 里只有人物自己。

---

## English

Control a simple character on flat ground and cast two Fire spells:

- **Fire Burst: Blast** (火滋·爆裂), level 3 of the basic spell. [Skill reference](../../docs/skills/fire-burst.en.md)
- **Skyfire Burial** (天焰葬礼), the advanced spell, in all four levels: Flame Rain, Hellfire, Thousand-Petal Bloom and Flame Belle Sword Feathers. [Skill reference](../../docs/skills/skyfire-burial.en.md)

### How to play

Double-click `dist/火系技能演示.html`; nothing needs to be installed. It requires a recent Chrome or Safari with WebGL2. To see the effects first, watch the videos: [Skyfire Burial](media/skyfire-burial-demo.mp4), [Fire Burst: Blast](media/fire-burst-demo.mp4), [first person](media/first-person-demo.mp4). The interface shows both Chinese and English.

**The demo contains bright flashes.** Press Tab to open the settings panel and turn them down.

| Key | Action |
|---|---|
| 1 to 5 | Switch skill: Fire Burst: Blast, Flame Rain, Hellfire, Thousand-Petal Bloom, Flame Belle Sword Feathers |
| W A S D | Walk (hold Shift to run) |
| Hold left mouse button / E | Start casting; release to let go |
| C | Auto demo of the current skill |
| Q | Slow motion |
| V | Switch view: over the shoulder → first person → front → impact point |
| Space | Jump |
| R | Clear the scene and return to the start point |
| Tab | Settings panel: area, height, timing, fire colour and more |

For Skyfire Burial:

| Key | Action |
|---|---|
| Hold left button / E again while it rains | Keep sending fire up so the rain does not stop |
| Hold right button / F while it rains | Gather the cloud and pour it on the crosshair |
| Right button / F before release | Cancel |
| X | Dismiss the fire |

For Fire Burst: Blast:

| Key | Action |
|---|---|
| Right button / F | Clench the fist to detonate early; cancels the spell if it has not been thrown yet |
| G | Draw the blast range on the ground |
| M | Switch between "explodes on contact" and "explodes when the fist is clenched" |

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
| `src/fx/firesprites.js` | Draws flames: turns the simulated textures into hundreds of fires in the scene |
| `src/fx/flipbook.js`, `src/assets/` | Flame textures and how they are loaded. The textures come from [`tools/fire-flipbook`](../../tools/fire-flipbook/) |
| `src/fx/palette.js` | The four fire colours |
| `src/spell.js` | Fire Burst flow: wind-up, holding, throwing, the hush at the impact point, explosion; `applyBlast` handles what an explosion does to objects |
| `src/startrack.js` | The seven stars and the star track of Fire Burst |
| `src/skyfire/skyfire.js` | Skyfire Burial flow and its four forms |
| `src/skyfire/constellation.js` | The constellation made of seven star charts and 343 stars |
| `src/skyfire/cloud.js` | The cloud of fire |
| `src/skyfire/firefield.js` | The sea of fire: what is burning, how it spreads and what is charred |
| `src/skyfire/stone.js`, `flower.js`, `swords.js` | The Hellfire stone, the Thousand-Petal Bloom and the flame swords |
| `src/volumes.js` | Shared parts of the volumetric effects, and glows |
| `src/sparks.js` | Sparks |
| `src/noise.js` | 3D noise used by the fire and the ground |
| `src/world.js` | Flat ground, scorch marks, crater, sky, moonlight |
| `src/mage.js` | The character and its animation |
| `src/audio.js` | Sound, entirely synthesized in code |
| `src/post.js` | Bloom, heat distortion, color grading |
| `src/main.js` | Controls, camera, interface, auto demo |
| `src/index.html` | Page shell and interface styles |

### Where to plug in destructible objects later

Every explosion calls `applyBlast(bodies, origin)`: the Fire Burst blast, the Hellfire impact and each flame sword striking the ground. Put anything that can be affected into `bodies` and give it two functions:

- `center()`: returns its position.
- `onBlast(h)`: receives the blast information and decides for itself whether to be pushed, catch fire or break apart.

| Value in `h` | Meaning |
|---|---|
| `h.impulse` | Direction and strength of the push |
| `h.heat` | How much heat it receives |
| `h.dist` | Distance from the blast center |
| `h.inCore` | Whether it is inside the core circle |
| `h.inOuter` | Whether it is inside the outer circle |

The sea of fire has no blast centre. To find out whether a spot is burning, read the cells in `src/skyfire/firefield.js`. At the moment `bodies` contains only the character.
