"""读取魔法图鉴的源数据 | Load the source data of the magic codex.

格式说明见 data/magic/README.md | The format is described in data/magic/README.md
"""
import re
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "magic"


@dataclass
class Spell:
    zh: str
    en: str
    tier: str
    effect_zh: str
    effect_en: str
    user: str
    chapters: list
    aliases: list
    source: str


@dataclass
class Section:
    title: str
    spells: list = field(default_factory=list)


@dataclass
class Element:
    zh: str
    en: str
    notes: list = field(default_factory=list)
    sections: list = field(default_factory=list)

    @property
    def spells(self):
        return [s for section in self.sections for s in section.spells]


@dataclass
class Counter:
    a_zh: str
    a_en: str
    verb_zh: str
    verb_en: str
    b_zh: str
    b_en: str
    note_zh: str
    note_en: str
    chapters: list
    aliases: list
    source: str


def _lines(path):
    for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if line.strip():
            yield f"{path.name}:{number}", line


def _fields(line, source, minimum):
    parts = line.split("|")
    if len(parts) < minimum:
        raise ValueError(f"{source}: 字段不够 | too few fields: {line}")
    return parts


def load_elements():
    elements = []
    for path in sorted((DATA / "spells").glob("*.txt")):
        for source, line in _lines(path):
            if line.startswith("@"):
                elements.append(Element(*line[1:].split("|")))
            elif line.startswith(">"):
                elements[-1].notes.append([t.strip() for t in line[1:].split("|")])
            elif line.startswith("## "):
                elements[-1].sections.append(Section(line[3:]))
            else:
                p = _fields(line, source, 7)
                if not elements[-1].sections:
                    elements[-1].sections.append(Section(""))
                elements[-1].sections[-1].spells.append(
                    Spell(*p[:6], p[6].split(","), p[7:], source)
                )
    return elements


def load_grouped(name, minimum):
    """读取“## 中文|English”分组的表 | Load a table grouped by "## Chinese|English" headings."""
    groups = []
    for source, line in _lines(DATA / name):
        if line.startswith("## "):
            groups.append((line[3:].split("|"), []))
        else:
            groups[-1][1].append((source, _fields(line, source, minimum)))
    return groups


def load_counters():
    return [
        (title, [Counter(*p[:8], p[8].split(","), p[9:], source) for source, p in rows])
        for title, rows in load_grouped("counters.txt", 10)
    ]


def load_contradictions():
    return load_grouped("contradictions.txt", 5)


def load_terms():
    return {p[0]: p[1] for _, rows in load_grouped("terms.txt", 2) for _, p in rows}


def base_names(spell):
    """去掉括号，拆开并列的名字 | Drop brackets and split names listed together."""
    return re.split("[、，]", re.sub("（.*?）", "", spell.zh))
