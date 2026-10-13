"""Detect publisher disclosures and usage terms that change how a document may be used."""

from __future__ import annotations

import re
from dataclasses import dataclass

from ..contracts import Disclosure

DISCLOSURE_IMPL = "rules-disclosure-v0.2"


@dataclass(frozen=True)
class Rule:
    kind: str
    label: str
    pattern: re.Pattern[str]
    effect: str


RULES: tuple[Rule, ...] = (
    Rule(
        "short_position",
        "발행자 공매도 포지션 보유 고지",
        re.compile(r"(has|have|hold[s]?)\s+a\s+short\s+position", re.I),
        "등급 C 고정. 투자 판단 문장은 '의견'으로만 분류",
    ),
    Rule(
        "ai_training_prohibited",
        "AI 학습 이용 금지 고지",
        re.compile(r"AI\s*학습\s*포함\)?\s*금지"),
        "학습 데이터셋 제외. 검색 인용만 허용(법무 확인 대기)",
    ),
    Rule(
        "republication_prohibited",
        "무단 전재·재배포 금지",
        re.compile(r"무단\s*전재|All rights reserved", re.I),
        "원문 재배포 금지. 요지와 짧은 인용만 사용",
    ),
    Rule(
        "not_advice",
        "투자 조언 아님 고지",
        re.compile(r"not\s+\(and may not be construed to be\)\s+legal,\s+tax,\s+investment", re.I),
        "권고 문장은 근거로 사용하지 않음",
    ),
    Rule(
        "forward_looking",
        "예측 진술 포함 고지",
        re.compile(r"forward-looking statements", re.I),
        "예측 문장은 '예측'으로 분류해 검증 대상에서 분리",
    ),
    Rule(
        "opinion_not_fact",
        "의견이며 사실 진술이 아님을 명시",
        re.compile(r"are the\s+opinion of .{0,40}and are not statements of fact", re.I),
        "모든 문장을 '의견' 기본값으로 분류",
    ),
)


def detect(pages: list[str]) -> list[Disclosure]:
    found: list[Disclosure] = []
    seen: set[str] = set()
    for idx, page in enumerate(pages, start=1):
        flat = " ".join(page.split())
        for rule in RULES:
            if rule.kind in seen:
                continue
            m = rule.pattern.search(flat)
            if m:
                lo, hi = max(0, m.start() - 40), min(len(flat), m.end() + 40)
                found.append(
                    Disclosure(
                        kind=rule.kind,
                        label=rule.label,
                        evidence=("…" if lo else "") + flat[lo:hi].strip() + ("…" if hi < len(flat) else ""),
                        page=idx,
                        effect=rule.effect,
                    )
                )
                seen.add(rule.kind)
    return found
