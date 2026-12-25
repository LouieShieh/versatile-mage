# 小炎姬 | Xiao Yanji

**中文** | [English](#english)

![动作总览 | Overview of the actions](game/media/动作总览.jpg)

## 现在用的：能动的游戏模型

Louie 选了第 5 种画风，三渲二游戏。按那张图做的三维模型在 [`game/`](game/)：有骨骼、表情和 13 个动作，下载 [`小炎姬动作演示.html`](game/web/dist/小炎姬动作演示.html) 双击就能操控。

## 第二版：同一个人，六种画风

![六种画风总览 | Overview of the six styles](anime/images/00_六种画风总览.jpg)

小炎姬画成日本动漫里乖巧的邻家小女孩。六张图是同一个造型，换的是画法。**Louie 选了第 5 种。**

| 编号 | 画风 | 特点 |
|---|---|---|
| 1 | [电视动画](anime/images/01_电视动画.jpg) | 干净的线条，亮部暗部两层颜色 |
| 2 | [轻小说插画](anime/images/02_轻小说插画.jpg) | 柔和的光，细密的发丝，几乎没有线 |
| 3 | [九十年代复古](anime/images/03_九十年代复古.jpg) | 粗线，浓阴影，老胶片的颗粒 |
| 4 | [水彩绘本](anime/images/04_水彩绘本.jpg) | 纸纹和晕染，圆圆的小眼睛 |
| 5 | [三渲二游戏](anime/images/05_三渲二游戏.jpg) | 有立体光影，边缘会发亮 |
| 6 | [Q 版](anime/images/06_Q版.jpg) | 大头小身，粗边贴纸 |

全身的样子见 [全身对比](anime/images/07_全身对比.jpg)。这一版只有图片，能动的模型在 [`game/`](game/)。

### 重新生成

```bash
npm install
python3.13 -m venv .venv && .venv/bin/pip install -r anime/requirements.txt
cd anime
../.venv/bin/python scene.py                         # 搭人物，约 3 秒
../.venv/bin/python backdrop.py                      # 画背景
../.venv/bin/python styles.py 1500 s1 s2 s3 s4 s5 s6 # 每张约 30 秒，全身图写成 s1:full
../.venv/bin/python sheet.py                         # 用 images/ 里的图拼总览
```

生成的 PNG 在 `anime/out/`，`images/` 里是压成 JPG 的成品。改发型和衣服看 `scene.py`，改五官看 `face.py`，改画法看 `styles.py`（`s1_tv` 到 `s6_chibi`）。

## 第一版：六款娃娃（没有选用）

![第一版总览 | Overview of the first version](sheets/00_六款总览.jpg)

六款都是瓷娃娃形态，方便直接比较脸、头发和衣服。原著依据和自由发挥的地方写在 [设计资料](../../docs/characters/xiaoyanji.zh-CN.md) 里。**Louie 没有选用这一版。**

### 怎么看第一版

- **转着看：**下载 [`小炎姬六种形象.html`](viewer/dist/小炎姬六种形象.html)，双击打开，断网也能用。拖动可以旋转，滚轮缩放，数字键 1 到 6 换款，“六款并排”可以一起比较。
- **看图：**`sheets/` 里每款一张设计图，有正面、侧面、背面、脸部和配色。
- **拿模型：**`models/*.glb` 是给网页用的压缩版（meshopt），导入工具要支持 `EXT_meshopt_compression`。要没压缩的 GLB 和 `.blend`，按下面的步骤运行 `render.py all export`，会生成在 `blender/out/`。

### 文件夹

```
blender/   模型的生成代码：Blender 的 Python 版（bpy）
models/    压缩后的成品模型、眨眼贴图、头像、标题字体
sheets/    设计图
viewer/    可转动的对比网页，info.json 是每款的说明文字
```

### 重新生成

```bash
npm install
python3.13 -m venv .venv && .venv/bin/pip install -r blender/requirements.txt
cd blender
../.venv/bin/python render.py all export,hero,front,side,back,face   # 4 核处理器约 25 分钟
for k in 01_zhuxin 02_mantuoluo 03_feitian 04_huoyu 05_jieyan 06_liexia; do ./optimize.sh $k; done
../.venv/bin/python web_assets.py
../.venv/bin/python sheets.py
cd .. && npm run build
```

改长相看 `blender/designs.py`，每款一个函数（`d01` 到 `d06`）；改眼睛、眉毛、嘴看 `blender/face.py`。

### 第三方内容

`viewer/src/meshopt.js` 是 meshoptimizer 的解码器（MIT 许可，版权声明在文件开头）。标题字体是思源宋体（SIL OFL 1.1），只保留了用到的字。模型和贴图都是代码生成的，没有用网上素材。

---

## English

### In use now: the animated game model

Louie chose style 5, the cel-shaded game look. The 3D model built from that picture is in [`game/`](game/). It has a skeleton, expressions and 13 clips; download [`小炎姬动作演示.html`](game/web/dist/小炎姬动作演示.html) and double-click it to control her.

### Version 2: one girl, six art styles

Xiao Yanji is drawn as the sweet, well-behaved girl next door of Japanese anime. All six pictures use the same design; what changes is the way it is drawn. **Louie chose number 5.**

| No. | Style | What sets it apart |
|---|---|---|
| 1 | [TV anime](anime/images/01_电视动画.jpg) | Clean lines, two-tone cel colour |
| 2 | [Light-novel illustration](anime/images/02_轻小说插画.jpg) | Soft light, fine hair strands, almost no outlines |
| 3 | [1990s retro](anime/images/03_九十年代复古.jpg) | Heavy lines, deep shadows, film grain |
| 4 | [Watercolour picture book](anime/images/04_水彩绘本.jpg) | Paper texture, colour washes, small round eyes |
| 5 | [Cel-shaded 3D game](anime/images/05_三渲二游戏.jpg) | Three-dimensional light with glowing edges |
| 6 | [Chibi](anime/images/06_Q版.jpg) | Big head, small body, thick sticker outline |

See the [full-body comparison](anime/images/07_全身对比.jpg) for the whole figure. These are pictures only; the animated model is in [`game/`](game/).

To rebuild them, run the commands in the Chinese section above: `scene.py` builds the figure, `backdrop.py` draws the backgrounds, `styles.py` renders each style (about 30 seconds each; use `s1:full` for the full body), and `sheet.py` lays out the overview from `images/`. PNG files are written to `anime/out/`. Hair and clothes are in `scene.py`, the face in `face.py`, and the six drawing styles in `styles.py`.

### Version 1: six dolls (not chosen)

All six show the porcelain-doll form, so faces, hair and outfits can be compared directly. The passages behind each design, and the parts that are free invention, are listed in the [design reference](../../docs/characters/xiaoyanji.en.md). **This version was not chosen.**

#### How to look at them

- **In 3D:** download [`小炎姬六种形象.html`](viewer/dist/小炎姬六种形象.html) and double-click it; it works offline. Drag to turn, scroll to zoom, press 1 to 6 to switch, and use "Compare all six" to line them up.
- **As pictures:** `sheets/` has one design sheet each, with front, side, back, face and palette.
- **As models:** `models/*.glb` are compressed for the web with meshopt, so an importer must support `EXT_meshopt_compression`. For uncompressed GLB and `.blend` files, run `render.py all export` as shown below; they are written to `blender/out/`.

#### Folders

```
blender/   code that generates the models, using Blender as a Python module (bpy)
models/    finished compressed models, blink maps, thumbnails, title font
sheets/    design sheets
viewer/    the turntable page; info.json holds the captions
```

#### Rebuilding

Run the commands in the block above. The full render takes about 25 minutes on four CPU cores. To change a look, edit `blender/designs.py`, which has one function per design (`d01` to `d06`); eyes, brows and mouths are in `blender/face.py`.

#### Third-party content

`viewer/src/meshopt.js` is the meshoptimizer decoder (MIT; the notice is at the top of the file). The title font is Noto Serif SC (SIL OFL 1.1), subset to the characters used. The models and textures are generated by code; no downloaded art was used.
