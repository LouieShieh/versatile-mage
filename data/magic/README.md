# 魔法图鉴的源数据 | Source data of the magic codex

`docs/magic/` 里的两份图鉴由这里的文件生成。要改内容，改这里，再重新生成，不要直接改生成的文件。
The two codex files in `docs/magic/` are generated from the files here. Edit these and rebuild; do not edit the generated files.

```
python3 tools/magic-codex/build.py                       # 重新生成 | rebuild
python3 tools/magic-codex/verify.py --novel <novel.txt>  # 对照原文核对章号 | check the chapters against the novel
```

小说原文不在仓库里，核对时要用自己手上的文本。
The novel is not in the repository; verification needs your own copy of the text.

## 文件 | Files

| 文件 File | 内容 Content |
|---|---|
| `spells/*.txt` | 全部魔法，每行一条，一个文件一到三个系 · every spell, one per line, one to three elements per file |
| `core.zh.txt`, `core.en.txt` | 每系每阶主要技能一览 · main spells by element and tier |
| `counters.txt` | 克制关系 · counters |
| `contradictions.txt` | 原著里对不上的地方 · contradictions in the novel |
| `terms.txt` | 小节标题、阶位、使用者的英文 · English for section headings, tiers and users |

## `spells/*.txt` 的写法 | Format of `spells/*.txt`

```
@火系|Fire
> 中文说明| English note
## 小节标题
名字|English name|阶位|效果|Effect|谁用过|章号,章号|核对用的其他写法
```

- 用竖线分隔，最后一栏可以不写。 · Fields are separated by `|`; the last one is optional.
- 番外的章号写成 `番12`。 · Epilogue chapters are written `番12`.
- 阶位、使用者、小节标题如果是新的，要在 `terms.txt` 里补上英文。 · A new tier, user or section heading also needs its English in `terms.txt`.
- 最后一栏是正则表达式：原文用词和名字不同时，`verify.py` 靠它核对。 · The last field is a regular expression that `verify.py` uses when the novel words the name differently.
