# 火焰贴图生成工具 | Fire flipbook generator

**中文** | [English](#english)

演示里的火苗不是手画的，也不是从网上下载的，而是用这里的程序算出来的：在三维网格里模拟燃料燃烧、热空气上升和涡旋，再从侧面“拍”成 64 帧循环播放的贴图。素材全部自制，没有版权问题。

## 四种火

| 名字 | 用在哪里 | 网格 | 循环 |
|---|---|---|---|
| `flame` | 普通火苗：手上的火、地面余火、火浪 | 128×160×128 | 是 |
| `sea` | 左右可以连成片的火：火海、火墙 | 128×160×128 | 是 |
| `torch` | 细长的火：飞行尾焰、火滴、炎剑 | 104×208×104 | 是 |
| `burst` | 一次性的爆炸火球，最后变成烟 | 144×144×144 | 否 |

每种火输出三张灰度图，每张 8×8 共 64 帧：

- `*_i.webp`：亮度。颜色在演示里上，所以同一套贴图能变成赤红、玫炎、金焰、森绿。
- `*_a.webp`：遮光度（火和烟挡住后面多少光）。
- `*_m.webp`：每个像素往哪里流。演示用它在两帧之间补画面，慢放时也不会重影。

## 重新生成

需要 g++（带 OpenMP）、Python 3、NumPy 和 Pillow。四种火一起算大约需要 20 分钟（4 核 CPU）。

```
cd tools/fire-flipbook
g++ -O3 -march=native -ffast-math -fopenmp firesim.cpp -o firesim
mkdir -p raw
./firesim flame 128 76 raw/flame.raw
./firesim sea   128 76 raw/sea.raw
./firesim torch 104 76 raw/torch.raw
./firesim burst 144 64 raw/burst.raw
python3 pack.py raw ../../demos/fire-magic/src/assets
```

循环的三种多算 12 帧，`pack.py` 用它把结尾和开头揉在一起，接缝看不出来。`raw/` 和编译出的 `firesim` 不用提交。

---

## English

The flames in the demo are neither hand-painted nor downloaded. They are computed by the program here: a 3D grid simulates burning fuel, rising hot air and swirling motion, and the result is filmed from the side as 64-frame textures. All of the material is our own, so there are no licensing issues.

### Four kinds of fire

| Name | Used for | Grid | Loops |
|---|---|---|---|
| `flame` | Ordinary flames: fire in the hand, lingering ground fire, rings of fire | 128×160×128 | Yes |
| `sea` | Fire that joins up sideways: the sea of fire, walls of fire | 128×160×128 | Yes |
| `torch` | Long, thin fire: trails in flight, falling drops, flame swords | 104×208×104 | Yes |
| `burst` | A one-off exploding fireball that ends as smoke | 144×144×144 | No |

Each kind produces three greyscale sheets of 8×8 = 64 frames:

- `*_i.webp`: radiance. Colour is applied in the demo, so one set of textures can become crimson, rose, golden or green fire.
- `*_a.webp`: opacity (how much light from behind is blocked by fire and smoke).
- `*_m.webp`: which way each pixel flows. The demo uses it to fill in between frames, so slow motion shows no ghosting.

### Regenerating

Requires g++ (with OpenMP), Python 3, NumPy and Pillow. All four together take about 20 minutes on a 4-core CPU. Run the commands in the Chinese section above.

The three looping kinds compute 12 extra frames, which `pack.py` blends into the start so that the seam is invisible. `raw/` and the compiled `firesim` are not committed.
