# 小炎姬：能动的游戏模型 | Xiao Yanji: animated game model

**中文** | [English](#english)

![动作总览 | Overview of the actions](media/动作总览.jpg)

Louie 在六种画风里选了第 5 种，三渲二游戏。这里是按那张图做的三维模型，有骨骼、表情和动作，可以直接在网页里操控。

## 怎么看

- **玩：**下载 [`小炎姬动作演示.html`](web/dist/小炎姬动作演示.html)，双击打开，断网也能用。手机上有摇杆。
- **看视频：**[`动作演示.mp4`](media/动作演示.mp4)。
- **拿模型：**[`小炎姬.glb`](model/小炎姬.glb)，Blender、Unity、Unreal 都能导入。

| 按键 | 作用 |
|---|---|
| W A S D | 走 |
| 按住 Shift | 跑 |
| 空格 | 跳；浮空时上升 |
| F | 浮空，再按一次落地 |
| X | 浮空时下降 |
| 1 到 7 | 小动作 |
| C | 自动演示 |
| 拖动、滚轮 | 转镜头、放大 |

右边的面板可以换表情，也可以看白模、线框和骨骼。

## 动作

| 动作 | 名字 | 依据 |
|---|---|---|
| 站、走、跑、跳 | `idle` `walk` `run` `jump` | 游戏基本动作 |
| 浮空、飘着走 | `float` `fly` | 第 509 章 |
| 要抱抱 | `hug` | 第 2155 章，第 941 章也有 |
| 拍胸脯 | `pat` | 第 749 章 |
| 鼓腮吐火 | `breath` | 第 590 章 |
| 转圈圈 | `spin` | 第 2447 章 |
| 赌气背影 | `sulk` | 第 1436 章 |
| 跳舞 | `dance` | 第 1083 章，她扭着腰给疾星狼当拉拉队 |
| 挥手 | `wave` | 自由发挥 |

## 模型数据

| 项目 | 数值 |
|---|---|
| 面数 | 约 11 万个三角面 |
| 骨骼 | 187 根：身体和手指 42 根，其余 145 根是头发、裙子、领结和头上的花 |
| 身高 | 约 1.3 米，脸朝 +Z，y 轴朝上，脚底在原点 |
| 表情 | 9 张脸部贴图 `model/textures/face_*.png`，加两个形变：鼓腮 `cheekPuff`、张嘴 `jawOpen` |
| 格式检查 | glTF Validator 零错误、零警告 |

放进游戏引擎时要注意：

- GLB 里是普通材质。卡通明暗、描线和边缘光写在 `web/src/toon.js`，换引擎要照着再写一次。
- GLB 里的动作只管身体。头发、裙子和领结由 `web/src/spring.js` 实时计算，引擎里可以换成它自带的布料或弹簧骨。
- 做描线要用的数据存在顶点属性 `_LINE`（法线）和 `_AUX`（第四个数是线宽）里。

## 重新生成

在 `characters/xiaoyanji` 里运行：

```bash
npm install
python3.13 -m venv .venv && .venv/bin/pip install -r game/requirements.txt
.venv/bin/python game/build.py           # 模型、骨骼、动作，约 7 秒
npm run faces                            # 9 张表情贴图
.venv/bin/python game/build.py           # 再跑一次，把默认表情放进 GLB
npm run game                             # 演示网页
npm run film -- game/media/动作演示.mp4 1920 1080   # 视频，需要 ffmpeg
node game/web/poses.mjs game/media/动作总览.jpg
```

| 想改什么 | 看哪个文件 |
|---|---|
| 头发、脸型、花 | `parts.py` |
| 衣服、手、腿 | `body.py` |
| 动作 | `anim.py` |
| 颜色 | `textures.py` |
| 表情 | `web/src/face.js` |
| 头发和裙子的飘动 | `web/src/spring.js` |
| 小动作清单、动作之间怎么切换 | `web/src/motion.js` |

`web/model.mjs`（装入模型和贴图）和 `web/src/` 里的 `character.js`、`motion.js`、`toon.js`、`spring.js`、`face.js` 也被 [`demos/fire-magic`](../../../demos/fire-magic/) 直接使用。改了这些，两个网页都要重新生成。

## 还没有做的

- 没有在真实显卡上测过帧率。画面卡的时候会自动降低清晰度。
- 衣服是自由发挥的，可以换。

火焰的形状来自本仓库 [`demos/fire-magic`](../../../demos/fire-magic/) 模拟出来的贴图。模型、贴图和动作都是代码生成的，没有用网上素材。

---

## English

Of the six art styles, Louie chose number 5, the cel-shaded game look. This folder holds the 3D model built from that picture. It has a skeleton, expressions and animation, and you can control it in a web page.

### How to look at it

- **Play:** download [`小炎姬动作演示.html`](web/dist/小炎姬动作演示.html) and double-click it. It works offline, and phones get a touch stick.
- **Watch:** [`动作演示.mp4`](media/动作演示.mp4).
- **Use the model:** [`小炎姬.glb`](model/小炎姬.glb) imports into Blender, Unity and Unreal.

| Key | What it does |
|---|---|
| W A S D | Walk |
| Hold Shift | Run |
| Space | Jump, or rise while floating |
| F | Float; press again to land |
| X | Sink while floating |
| 1 to 7 | Emotes |
| C | Auto show |
| Drag, scroll | Orbit, zoom |

The panel on the right changes her expression and shows the clay, wireframe and skeleton views.

### Actions

| Action | Clip | Source |
|---|---|---|
| Idle, walk, run, jump | `idle` `walk` `run` `jump` | Basic game moves |
| Float, drift | `float` `fly` | Chapter 509 |
| Hug me | `hug` | Chapter 2155, also 941 |
| Leave it to me | `pat` | Chapter 749 |
| Fire breath | `breath` | Chapter 590 |
| Twirl | `spin` | Chapter 2447 |
| Sulk | `sulk` | Chapter 1436 |
| Dance | `dance` | Chapter 1083: she dances to cheer on the Swift Star Wolf (疾星狼) |
| Wave | `wave` | Free invention |

### Model facts

| Item | Value |
|---|---|
| Size | About 110,000 triangles |
| Bones | 187: 42 for body and fingers, 145 for hair, skirt, ribbon and flowers |
| Height | About 1.3 m, facing +Z, y up, soles at the origin |
| Expressions | Nine face textures, `model/textures/face_*.png`, plus two blend shapes: `cheekPuff` and `jawOpen` |
| Format check | glTF Validator: no errors, no warnings |

When you bring it into an engine:

- The GLB uses plain materials. The cel shading, outlines and rim light are in `web/src/toon.js` and need to be rewritten for each engine.
- The clips move the body only. Hair, skirt and ribbon are simulated in `web/src/spring.js`; an engine's own cloth or spring bones can replace that.
- Outline data is stored in the vertex attributes `_LINE` (normals) and `_AUX` (the fourth number is the line width).

### Rebuilding

Run the commands in the block above from `characters/xiaoyanji`. `build.py` runs twice because the default face texture is drawn after the first pass and embedded in the second.

| To change | Edit |
|---|---|
| Hair, face shape, flowers | `parts.py` |
| Clothes, hands, legs | `body.py` |
| Actions | `anim.py` |
| Colours | `textures.py` |
| Expressions | `web/src/face.js` |
| How hair and skirt move | `web/src/spring.js` |
| The emote list and how clips switch | `web/src/motion.js` |

[`demos/fire-magic`](../../../demos/fire-magic/) also uses `web/model.mjs`, which loads the model and textures, and `character.js`, `motion.js`, `toon.js`, `spring.js` and `face.js` in `web/src/`. After changing any of them, rebuild both pages.

### Not done yet

- The frame rate has not been measured on a real graphics card. The page lowers its resolution by itself when it runs slowly.
- The outfit is free invention and can be changed.

Flame shapes come from the simulated textures in [`demos/fire-magic`](../../../demos/fire-magic/). The model, textures and animation are generated by code; no downloaded art was used.
