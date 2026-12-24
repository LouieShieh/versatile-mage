"""对照小说原文，检查图鉴里每个章号是否真的出现了那个名字。
Check against the novel that every cited chapter really contains the name.

小说原文不在仓库里，要自己指定路径 | The novel is not in the repository, so pass its path:
    python3 tools/magic-codex/verify.py --novel /path/to/novel.txt
"""
import argparse
import re
import sys
from collections import defaultdict

import codex

HEADING = re.compile(r"^\W*[毒都帝]?第?\s*([0-9]{1,4})(?:~\d+)?\s*(?:亮晶晶)?\s*[章集节]?\s*(.*)$")
# 番外从这一行开始，章号重新从 1 数 | The epilogue starts at this line and restarts from chapter 1
EPILOGUE_LINE = 176238
# 原文里章号打错的几处：行号 → 正确章号 | Headings misnumbered in the file: line -> correct chapter
FIXED_HEADINGS = {
    25196: 459, 105067: 1863, 105244: 1867, 118828: 2156, 132181: 2386, 132213: 2386,
    139381: 2495, 140781: 2517, 140981: 2520, 143849: 2563, 144317: 2571, 152097: 2704,
}
# 这一段标题错写成 1683 起，实际是 1863 起 | Headings here count from 1683 instead of 1863
SHIFTED_LINES = range(105067, 105244)

# 间隔号在原文里有很多种写法，有时变成问号 | The separator dot appears in many forms, sometimes as "?"
SEPARATOR = r"[·?•・\-—－–:：﹒.‧ ]{0,3}"


def read_chapters(path):
    chapters = defaultdict(list)
    label, previous = "1", 0
    with open(path, encoding="utf-8", errors="replace") as novel:
        for index, line in enumerate(novel.read().split("\n")):
            text = line.strip("\r\ufeff\u3000 ")
            match = HEADING.match(text) if len(text) < 60 and re.match("[毒都帝第]", text) else None
            if match:
                number = int(match.group(1))
                if index in SHIFTED_LINES and number < 1690:
                    number += 1863 - 1683
                number = FIXED_HEADINGS.get(index, number)
                if index >= EPILOGUE_LINE:
                    label = f"番{number}"
                elif previous <= number <= previous + 102:
                    label, previous = str(number), number
            if text:
                chapters[label].append(text)
    return {label: "\n".join(lines) for label, lines in chapters.items()}


def name_pattern(spell):
    names = [SEPARATOR.join(map(re.escape, name.split("·"))) for name in codex.base_names(spell)]
    return re.compile("|".join(names + split_aliases(spell.aliases)))


def split_aliases(aliases):
    return [a for group in aliases for a in group.split("/") if a]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--novel", required=True)
    chapters = read_chapters(parser.parse_args().novel)

    checks = [
        (s.source, s.zh, name_pattern(s), s.chapters)
        for element in codex.load_elements() for s in element.spells
    ] + [
        (c.source, f"{c.a_zh}→{c.b_zh}", re.compile("|".join(split_aliases(c.aliases))), c.chapters)
        for _, rows in codex.load_counters() for c in rows
    ]
    problems = 0
    for source, name, pattern, cited in checks:
        missing = [n for n in cited if not pattern.search(chapters.get(n, ""))]
        if missing:
            problems += 1
            print(f"{source} {name}: {', '.join(missing)} 章没找到 | not found in these chapters")
    for _, rows in codex.load_contradictions():
        for source, fields in rows:
            missing = [n for n in fields[4].split(",") if n not in chapters]
            if missing:
                problems += 1
                print(f"{source} {fields[0]}: 没有这些章 | no such chapters: {', '.join(missing)}")
    print(f"检查 {len(checks)} 条，{problems} 条有问题 | {len(checks)} checked, {problems} with problems")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
