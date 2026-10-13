"""Lightweight entity spotting: organisations, money amounts, percentages, dates.

v0 is a gazetteer plus regular expressions. The local deployment replaces the
organisation/person part with a fine-tuned token classifier and keeps the
money and date rules, which are deterministic.
"""

from __future__ import annotations

import re
from collections import Counter

from ..contracts import EntityCount

ENTITY_IMPL = "gazetteer+regex-v0.2"

ORGS: dict[str, tuple[str, ...]] = {
    "고려아연": ("Korea Zinc", "고려아연"),
    "영풍": ("Young Poong", "영풍"),
    "MBK파트너스": ("MBK Partners", "MBK"),
    "국민연금": ("National Pension Service", "NPS", "국민연금"),
    "ISS": ("ISS",),
    "한국ESG기준원": ("Korea ESG Standards Institute", "KCGS"),
    "공정거래위원회": ("Fair Trade Commission", "FTC", "공정위"),
    "TMC": ("The Metals Company", "TMC"),
    "NOAA": ("NOAA",),
    "국제해저기구": ("International Seabed Authority", "ISA"),
    "원아시아파트너스": ("One Asia Partners",),
    "Energy Vault": ("Energy Vault",),
    "Nautilus": ("Nautilus",),
}

_MONEY = [
    (re.compile(r"KRW\s?(\d+(?:\.\d+)?)\s?(billion|trillion)", re.I), "KRW"),
    (re.compile(r"\$\s?(\d+(?:\.\d+)?)\s?(mn|bn|million|billion)", re.I), "USD"),
    (re.compile(r"(\d{1,3}(?:,\d{3})*|\d+)\s?억\s?원"), "KRW"),
]
_PERCENT = re.compile(r"(\d+(?:\.\d+)?)\s?(?:percent|%)", re.I)
_DATE = re.compile(
    r"(20\d{2})년\s?\d{1,2}월\s?\d{1,2}일|(?:January|February|March|April|May|June|July|August|September|"
    r"October|November|December)\s+\d{1,2}(?:,\s+20\d{2})?|20\d{2}\.\d{2}\.\d{2}"
)


def spot(text: str, top: int = 12) -> list[EntityCount]:
    counts: Counter[tuple[str, str]] = Counter()
    for canon, aliases in ORGS.items():
        n = 0
        for alias in aliases:
            if len(alias) <= 4 and alias.isascii():
                n += len(re.findall(rf"\b{re.escape(alias)}\b", text))
            else:
                n += text.count(alias)
        if n:
            counts[("ORG", canon)] = n
    for pattern, cur in _MONEY:
        for m in pattern.finditer(text):
            counts[("MONEY", m.group(0).strip())] += 1
    for m in _PERCENT.finditer(text):
        counts[("PERCENT", m.group(0).strip())] += 1
    for m in _DATE.finditer(text):
        counts[("DATE", m.group(0).strip())] += 1
    ranked = sorted(counts.items(), key=lambda kv: (kv[0][0] != "ORG", -kv[1], kv[0][1]))
    return [EntityCount(kind=k, value=v, count=n) for (k, v), n in ranked[:top]]
