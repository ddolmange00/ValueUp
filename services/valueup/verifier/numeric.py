"""Numeric claim verifier.

Rules (docs/llm-tuning-plan.md §7):

1. A sentence that states a number must cite at least one reference: ``[R-0417]``, ``[DOC-974F77]``.
2. Every number must match a value recorded under a cited reference, allowing only the
   rounding implied by how the number is written (7.3% matches 7.25–7.35%). Magnitudes are
   compared; signs are expressed in words and are not parsed in v0.
3. A sentence citing only grade C sources must attribute the statement to its speaker
   ("…라고 주장", "…에 따르면"); otherwise it reads as our own finding.

The verifier never edits text. It returns a verdict the composer must act on.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from decimal import Decimal

from .. import VERIFIER_VERSION

_CITE = re.compile(r"\[([A-Z]{1,5}-[0-9A-Z][0-9A-Z\-#.]*)\]")

# Order matters: longer units first.
_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s?조\s?(\d{1,3}(?:,\d{3})*|\d+)\s?억\s?원?"), "krw_jo_eok"),
    (re.compile(r"(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s?조\s?원"), "krw_jo"),
    (re.compile(r"(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s?억\s?원"), "krw_eok"),
    (re.compile(r"KRW\s?(\d+)(?:\.(\d+))?\s?(billion|trillion)", re.I), "krw_en"),
    (re.compile(r"\$\s?(\d+)(?:\.(\d+))?\s?(mn|million|bn|billion)", re.I), "usd"),
    (re.compile(r"(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s?(만|억)\s?달러"), "usd_ko"),
    (re.compile(r"(\d+)(?:\.(\d+))?\s?%\s?p"), "pp"),
    (re.compile(r"(\d+)(?:\.(\d+))?\s?bp\b"), "bp"),
    (re.compile(r"(\d+)(?:\.(\d+))?\s?%"), "pct"),
    (re.compile(r"(\d+)(?:\.(\d+))?\s?(?:x|배)(?![a-z])"), "multiple"),
]

_ATTRIBUTION = re.compile(r"(주장|밝혔|밝힌다|밝히|에 따르면|라고|고 적는다|고 쓴다|측은|성명서는|보도했|보도한다|인용|의견)")


@dataclass(frozen=True)
class NumberMention:
    raw: str
    value: float  # normalised: KRW in 억원, USD in millions, % as percent points, multiples as x
    unit: str  # krw_eok | usd_mn | pct | pp | bp | multiple
    tolerance: float


@dataclass(frozen=True)
class Fact:
    ref: str
    value: float
    unit: str
    grade: str = "A"
    label: str = ""


@dataclass
class Verdict:
    ok: bool
    code: str  # PASS | NO_CITATION | MISMATCH | UNKNOWN_REF | ATTRIBUTION
    mentions: list[NumberMention] = field(default_factory=list)
    cites: list[str] = field(default_factory=list)
    details: list[str] = field(default_factory=list)
    version: str = VERIFIER_VERSION


def _num(int_part: str, frac: str | None) -> tuple[float, int]:
    text = int_part.replace(",", "") + ("." + frac if frac else "")
    decimals = len(frac) if frac else 0
    return float(Decimal(text)), decimals


def extract_numbers(text: str) -> list[NumberMention]:
    body = _CITE.sub(" ", text)
    taken: list[tuple[int, int]] = []
    found: list[NumberMention] = []
    for pattern, kind in _PATTERNS:
        for m in pattern.finditer(body):
            if any(a <= m.start() < b or a < m.end() <= b for a, b in taken):
                continue
            taken.append((m.start(), m.end()))
            if kind == "krw_jo_eok":
                jo, jd = _num(m.group(1), m.group(2))
                eok, _ = _num(m.group(3), None)
                found.append(NumberMention(m.group(0), jo * 10_000 + eok, "krw_eok", 0.5))
            elif kind == "krw_jo":
                v, d = _num(m.group(1), m.group(2))
                found.append(NumberMention(m.group(0), v * 10_000, "krw_eok", 0.5 * 10 ** (-d) * 10_000))
            elif kind == "krw_eok":
                v, d = _num(m.group(1), m.group(2))
                found.append(NumberMention(m.group(0), v, "krw_eok", 0.5 * 10 ** (-d)))
            elif kind == "krw_en":
                v, d = _num(m.group(1), m.group(2))
                scale = 10.0 if m.group(3).lower() == "billion" else 10_000.0
                found.append(NumberMention(m.group(0), v * scale, "krw_eok", 0.5 * 10 ** (-d) * scale))
            elif kind == "usd_ko":
                v, d = _num(m.group(1), m.group(2))
                scale = 0.01 if m.group(3) == "만" else 100.0  # 만 달러 -> $mn, 억 달러 -> $mn
                found.append(NumberMention(m.group(0), v * scale, "usd_mn", 0.5 * 10 ** (-d) * scale))
            elif kind == "usd":
                v, d = _num(m.group(1), m.group(2))
                scale = 1.0 if m.group(3).lower() in ("mn", "million") else 1000.0
                found.append(NumberMention(m.group(0), v * scale, "usd_mn", 0.5 * 10 ** (-d) * scale))
            else:
                v, d = _num(m.group(1), m.group(2))
                found.append(NumberMention(m.group(0), v, kind, 0.5 * 10 ** (-d)))
    found.sort(key=lambda nm: body.find(nm.raw))
    return found


def _matches(mention: NumberMention, fact: Fact) -> bool:
    value = fact.value
    unit = fact.unit
    if unit == "ratio":  # stored as fraction, written as percent
        value, unit = value * 100, "pct"
    if unit == "ratio_pp":
        value, unit = value * 100, "pp"
    if mention.unit != unit:
        return False
    # v0 reads magnitudes only; the sign is carried by words ("낮다", "감소") the rule does not parse
    return abs(mention.value - abs(value)) <= mention.tolerance + 1e-9


def verify_sentence(text: str, facts: dict[str, list[Fact]]) -> Verdict:
    cites = _CITE.findall(text)
    mentions = extract_numbers(text)
    if not mentions:
        grades = {f.grade for ref in cites for f in facts.get(ref.split("#")[0], [])}
        if cites and grades == {"C"} and not _ATTRIBUTION.search(text):
            return Verdict(False, "ATTRIBUTION", [], cites, ["C등급 출처만 인용한 문장은 발화 주체를 밝혀야 함"])
        return Verdict(True, "PASS", [], cites)
    if not cites:
        return Verdict(False, "NO_CITATION", mentions, [], [f"근거 없는 수치: {m.raw}" for m in mentions])
    unknown = [c for c in cites if c.split("#")[0] not in facts]
    if unknown:
        return Verdict(False, "UNKNOWN_REF", mentions, cites, [f"등록되지 않은 참조: {c}" for c in unknown])
    pool = [f for c in cites for f in facts[c.split("#")[0]]]
    details = []
    for m in mentions:
        if not any(_matches(m, f) for f in pool):
            details.append(f"'{m.raw}'와 일치하는 값이 인용 근거에 없음")
    if details:
        return Verdict(False, "MISMATCH", mentions, cites, details)
    if {f.grade for f in pool} == {"C"} and not _ATTRIBUTION.search(text):
        return Verdict(False, "ATTRIBUTION", mentions, cites, ["C등급 출처만 인용한 문장은 발화 주체를 밝혀야 함"])
    return Verdict(True, "PASS", mentions, cites)
