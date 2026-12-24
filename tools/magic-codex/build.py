"""由源数据生成中英两份魔法图鉴 | Build the Chinese and English magic codex from the source data.

用法 | Usage: python3 tools/magic-codex/build.py
"""
import re
from collections import Counter as Tally

import codex

OUT = codex.ROOT / "docs" / "magic"
TEMPLATES = codex.ROOT / "tools" / "magic-codex" / "templates"

COLUMNS = {
    "zh": ["技能", "阶位", "效果", "谁用过", "出处（章）"],
    "en": ["Spell", "Tier", "Effect", "Used by", "Chapters"],
}
COUNTER_COLUMNS = {
    "zh": ["谁", "关系", "对谁", "说明", "出处（章）"],
    "en": ["Who", "Relation", "Against", "Note", "Chapters"],
}

# 双向的关系，写成“和某系互克” | Two-way relations, written as "mutual with X"
MUTUAL = {"互克", "对立"}
# 能直接带宾语的关系，其余写成“对某物……” | Relations that take a direct object; others read "to X ..."
TRANSITIVE = {"克", "最克", "疑似克", "穿透", "破解", "阻碍", "化解"}


def table(header, rows):
    lines = [header, ["---"] * len(header), *rows]
    return "\n".join("| " + " | ".join(row) + " |" for row in lines)


def chapters(numbers, lang):
    if lang == "zh":
        return "、".join(n.replace("番", "番外") for n in numbers)
    return ", ".join(n.replace("番", "E") for n in numbers)


def anchor(text):
    """按 GitHub 的规则生成标题锚点 | Make a heading anchor the way GitHub does."""
    return re.sub(r"[^\w\- ]", "", text.lower()).replace(" ", "-")


def counter_line(element, counters, lang):
    """列出和这个系有关的克制关系 | List the counters that involve this element."""
    beats, beaten = [], []
    for _, rows in counters[:2]:
        for c in rows:
            a, b = (c.a_zh, c.b_zh) if lang == "zh" else (c.a_en, c.b_en)
            verb = c.verb_zh if lang == "zh" else c.verb_en
            where = chapters(c.chapters, lang)
            if c.verb_zh in MUTUAL and element.zh in (c.a_zh, c.b_zh):
                other = b if element.zh == c.a_zh else a
                beats.append(f"和{other}{verb}（{where}）" if lang == "zh" else f"{verb} {other} ({where})")
            elif element.zh in c.a_zh:
                # 只是这个系里的某一种力量时，写明是哪一种 | Name the power when it is only one within the element
                specific = element.zh not in re.sub("（.*?）", "", c.a_zh).split("、")
                if lang == "zh":
                    phrase = f"{verb}{b}" if c.verb_zh in TRANSITIVE else f"对{b}{verb}"
                    beats.append(f"{a if specific else ''}{phrase}（{where}）")
                else:
                    beats.append(f"{a + ' ' if specific else ''}{verb} {b} ({where})")
            elif element.zh in c.b_zh:
                beaten.append(f"{a}{verb}它（{where}）" if lang == "zh" else f"{a} {verb} it ({where})")
    if not beats + beaten:
        return ""
    if lang == "zh":
        return "**克制关系：**" + "；".join(beats + beaten) + "。\n\n"
    return "**Counters:** " + "; ".join(beats + beaten) + ".\n\n"


def element_block(number, element, counters, terms, lang):
    title = element.zh if lang == "zh" else f"{element.en} ({element.zh})"
    parts = [f"### {number}. {title}\n\n"]
    for note in element.notes:
        parts.append(f"> {note[0 if lang == 'zh' else 1]}\n\n")
    parts.append(counter_line(element, counters, lang))
    for section in element.sections:
        if section.title:
            parts.append(f"#### {section.title if lang == 'zh' else terms[section.title]}\n\n")
        if lang == "zh":
            rows = [
                [f"**{s.zh}**", s.tier, s.effect_zh, s.user, chapters(s.chapters, lang)]
                for s in section.spells
            ]
        else:
            rows = [
                [f"**{s.en}**<br>{s.zh}", terms[s.tier], s.effect_en, terms[s.user], chapters(s.chapters, lang)]
                for s in section.spells
            ]
        parts.append(table(COLUMNS[lang], rows) + "\n\n")
    return "".join(parts)


def counters_block(counters, lang):
    parts = []
    for (zh, en), rows in counters:
        parts.append(f"### {zh if lang == 'zh' else en}\n\n")
        parts.append(table(COUNTER_COLUMNS[lang], [
            [c.a_zh, c.verb_zh, c.b_zh, c.note_zh, chapters(c.chapters, lang)] if lang == "zh"
            else [c.a_en, c.verb_en, c.b_en, c.note_en, chapters(c.chapters, lang)]
            for c in rows
        ]) + "\n\n")
    return "".join(parts).rstrip()


def contradictions_block(groups, lang):
    parts = []
    for (zh, en), rows in groups:
        parts.append(f"### {zh if lang == 'zh' else en}\n\n")
        if lang == "zh":
            header = ["项目", "原文怎么写", "建议（待定）", "出处（章）"]
            body = [[p[0], p[1], p[2], chapters(p[4].split(","), lang)] for _, p in rows]
        else:
            header = ["Item", "What the novel says", "Chapters"]
            body = [[p[0], p[3], chapters(p[4].split(","), lang)] for _, p in rows]
        parts.append(table(header, body) + "\n\n")
    return "".join(parts).rstrip()


def contents(elements, lang):
    rows = []
    for number, e in enumerate(elements, 1):
        title = e.zh if lang == "zh" else f"{e.en} ({e.zh})"
        rows.append([f"[{number}. {title}](#{anchor(f'{number}. {title}')})", str(len(e.spells))])
    return table(["分类", "条数"] if lang == "zh" else ["Group", "Entries"], rows)


def core_rows(lang):
    path = codex.DATA / f"core.{lang}.txt"
    return "\n".join("| " + " | ".join(line.split("|")) + " |" for line in path.read_text(encoding="utf-8").splitlines())


def main():
    elements = codex.load_elements()
    counters = codex.load_counters()
    contradictions = codex.load_contradictions()
    terms = codex.load_terms()
    spells = [s for e in elements for s in e.spells]
    repeated = sum(n - 1 for n in Tally(s.zh for s in spells).values())

    OUT.mkdir(parents=True, exist_ok=True)
    for lang, suffix in (("zh", "zh-CN"), ("en", "en")):
        text = (TEMPLATES / f"codex.{suffix}.md").read_text(encoding="utf-8")
        values = {
            "total": str(len(spells)),
            "distinct": str(len(spells) - repeated),
            "repeated": str(repeated),
            "contents": contents(elements, lang),
            "core": core_rows(lang),
            "counters": counters_block(counters, lang),
            "contradictions": contradictions_block(contradictions, lang),
            "elements": "".join(
                element_block(n, e, counters, terms, lang) for n, e in enumerate(elements, 1)
            ).rstrip(),
        }
        for key, value in values.items():
            text = text.replace("{{" + key + "}}", value)
        path = OUT / f"magic-codex.{suffix}.md"
        path.write_text(text, encoding="utf-8")
        print(path.relative_to(codex.ROOT), len(spells))


if __name__ == "__main__":
    main()
