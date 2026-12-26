# 全职法师 | Versatile Mage

**中文** | [English](#english)

由网络小说《全职法师》（作者：乱）改编的开放世界游戏。现在处在早期阶段：先一个技能一个技能地做成可以亲手玩的小演示，再往上搭游戏。

![天焰葬礼 演示画面 | Screenshot of the Skyfire Burial demo](demos/fire-magic/media/preview.jpg)

## 现在有什么

| 内容 | 位置 | 状态 |
|---|---|---|
| 火系技能可操作演示：火滋·爆裂（初阶第三级）、天焰葬礼（高阶，四级形态），小炎姬跟在身边 | [`demos/fire-magic/`](demos/fire-magic/) | 第二版已完成，小炎姬已放进地图 |
| 小炎姬：能动的三渲二游戏模型和可操控网页，以及早期的六种画风 | [`characters/xiaoyanji/`](characters/xiaoyanji/) · [资料](docs/characters/xiaoyanji.zh-CN.md) | 选定三渲二画风，能动的模型第一版已完成 |
| 火滋技能资料 | [中文](docs/skills/fire-burst.zh-CN.md) · [English](docs/skills/fire-burst.en.md) | 已完成，有 6 处设定待定 |
| 天焰葬礼技能资料 | [中文](docs/skills/skyfire-burial.zh-CN.md) · [English](docs/skills/skyfire-burial.en.md) | 已完成，有 5 处设定待定 |
| 魔法图鉴：全书出现过的魔法、阶位、效果、克制关系和章号 | [中文](docs/magic/magic-codex.zh-CN.md) · [English](docs/magic/magic-codex.en.md) | 第一遍已列全，等逐个技能细化 |

**马上试玩：**下载 [`火系技能演示.html`](demos/fire-magic/dist/火系技能演示.html)，双击打开。画面有强闪光，可以在参数里调低。

## 目录

```
characters/  角色设计：模型、设计图和生成代码
demos/       可操作的技能演示，每个系一个文件夹
docs/        设计资料
data/        资料的源数据，docs/magic/ 由它生成
tools/       生成和核对资料的脚本，以及生成火焰贴图的模拟程序
```

## 约定

- 所有文字都用中英双语：README、文档、代码注释、提交说明、issue 和 PR。
- 代码注释写成 `中文 | English`；短文档中英写在同一个文件，长文档分成 `.zh-CN.md` 和 `.en.md` 两个文件。
- 英文技能名和人名是暂用译名，以后可以统一替换。
- 小说原文不放进仓库。原著版权归作者和版权方所有。

---

## English

An open-world game adapted from the Chinese web novel *Quanzhi Fashi* (《全职法师》, *Versatile Mage*) by Luan (乱). The project is at an early stage: skills are first built one at a time as small playable demos, and the game will grow from there.

### What is here

| Content | Location | Status |
|---|---|---|
| Playable Fire magic demo: Fire Burst: Blast (basic, level 3) and Skyfire Burial (advanced, all four levels), with Xiao Yanji at the caster's side | [`demos/fire-magic/`](demos/fire-magic/) | Second version done; Xiao Yanji added to the map |
| Xiao Yanji: animated cel-shaded game model with a playable page, plus the earlier six art styles | [`characters/xiaoyanji/`](characters/xiaoyanji/) · [reference](docs/characters/xiaoyanji.en.md) | Cel-shaded style chosen; first animated model done |
| Fire Burst skill reference | [中文](docs/skills/fire-burst.zh-CN.md) · [English](docs/skills/fire-burst.en.md) | Done, with 6 design choices still open |
| Skyfire Burial skill reference | [中文](docs/skills/skyfire-burial.zh-CN.md) · [English](docs/skills/skyfire-burial.en.md) | Done, with 5 design choices still open |
| Magic codex: every spell in the novel with its tier, effect, counters and chapters | [中文](docs/magic/magic-codex.zh-CN.md) · [English](docs/magic/magic-codex.en.md) | First full pass done; spells to be detailed one at a time |

**Try it now:** download [`火系技能演示.html`](demos/fire-magic/dist/火系技能演示.html) and double-click it. The demo contains bright flashes; you can turn them down in the settings panel.

### Layout

```
characters/  character designs: models, sheets and the code that makes them
demos/       playable skill demos, one folder per magic element
docs/        design references
data/        source data; docs/magic/ is generated from it
tools/       scripts that build and check the references, and the simulation that makes the flame textures
```

### Conventions

- All text is written in both Chinese and English: READMEs, documents, code comments, commit messages, issues and PRs.
- Code comments use the form `中文 | English`. Short documents hold both languages in one file; long ones are split into `.zh-CN.md` and `.en.md`.
- English names for skills and characters are working translations and may be replaced later.
- The text of the novel is not stored in this repository. Rights to the original work belong to its author and publishers.
