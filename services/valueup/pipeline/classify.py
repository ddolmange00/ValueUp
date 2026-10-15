"""Document classification, dating, grading and routing (rules v0).

The rules encode the evidence policy in docs/service-design.md §6:
dispute parties, advocacy groups and short-seller research start at grade C
and may only enter the analysis through the claim register.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from urllib.parse import urlparse

from ..contracts import DocType, Disclosure, Grade, PublisherType

CLASSIFY_IMPL = "rules-classify-v0.3"

_HANGUL = re.compile(r"[가-힣]")
_LATIN = re.compile(r"[A-Za-z]")


def detect_lang(text: str) -> str:
    h, l = len(_HANGUL.findall(text)), len(_LATIN.findall(text))
    if h + l == 0:
        return "unknown"
    return "ko" if h / (h + l) >= 0.3 else "en"


@dataclass(frozen=True)
class DomainRule:
    domain: str
    publisher: str
    publisher_type: PublisherType
    doc_type: DocType


DOMAINS: tuple[DomainRule, ...] = (
    DomainRule("iceberg-research.com", "Iceberg Research", PublisherType.research, DocType.research),
    DomainRule("news.kbs.co.kr", "KBS 뉴스", PublisherType.media, DocType.news),
    DomainRule("cori.re.kr", "CORI (Climate Ocean Research Institute)", PublisherType.ngo, DocType.press_release),
    DomainRule("dart.fss.or.kr", "금융감독원 DART", PublisherType.regulator, DocType.filing),
    DomainRule("kind.krx.co.kr", "한국거래소 KIND", PublisherType.regulator, DocType.filing),
    DomainRule("investors.koreazinc.co.kr", "고려아연 IR", PublisherType.company, DocType.ir),
)

_PARTY_SIGNATURE = re.compile(r"MBK Partners and Young Poong (believe|remain|are)", re.I)


@dataclass
class Classification:
    publisher: str
    publisher_type: PublisherType
    doc_type: DocType
    reasons: list[str]


def classify(text: str, source_url: str | None, title: str) -> Classification:
    if source_url:
        host = urlparse(source_url).netloc.lower()
        for rule in DOMAINS:
            if host.endswith(rule.domain):
                return Classification(rule.publisher, rule.publisher_type, rule.doc_type,
                                      [f"출처 도메인 {rule.domain}"])
    head = text[:400]
    if head.lstrip().startswith("[Statement]") or title.startswith("[Statement]"):
        if _PARTY_SIGNATURE.search(text):
            return Classification("영풍·MBK파트너스", PublisherType.party, DocType.statement,
                                  ["성명서 형식", "본문 서명: 'MBK Partners and Young Poong believe…'"])
        return Classification("발행 주체 미표기", PublisherType.unknown, DocType.statement,
                              ["성명서 형식", "본문에 발행 주체 표기 없음"])
    if "[Press Release]" in head:
        return Classification("발행 주체 미상", PublisherType.unknown, DocType.press_release, ["보도자료 형식"])
    return Classification("발행 주체 미상", PublisherType.unknown, DocType.other, ["규칙 불일치"])


_KO_DATE = re.compile(r"(20\d{2})년\s?(\d{1,2})월\s?(\d{1,2})일")
_KBS_DATE = re.compile(r"입력\s?(20\d{2})\.(\d{2})\.(\d{2})")
_URL_DATE = re.compile(r"/(20\d{2})/(\d{2})/(\d{2})/")


def published_date(text: str, source_url: str | None) -> tuple[str | None, str]:
    for pattern, label in ((_KBS_DATE, "본문 '입력' 일자"), (_KO_DATE, "본문 게시일")):
        m = pattern.search(text)
        if m:
            y, mo, d = (int(x) for x in m.groups())
            return f"{y:04d}-{mo:02d}-{d:02d}", label
    if source_url:
        m = _URL_DATE.search(source_url)
        if m:
            y, mo, d = (int(x) for x in m.groups())
            return f"{y:04d}-{mo:02d}-{d:02d}", "URL 경로 일자"
    return None, "미확인"


@dataclass
class GradeDecision:
    grade: Grade
    reasons: list[str]
    routing: list[str]


def grade_and_route(c: Classification, disclosures: list[Disclosure]) -> GradeDecision:
    kinds = {d.kind for d in disclosures}
    reasons: list[str] = []
    if c.publisher_type is PublisherType.regulator or c.doc_type is DocType.filing:
        grade, routing = Grade.A, ["facts-store", "claims-register"]
        reasons.append("규제기관·공시 원문")
    elif c.publisher_type is PublisherType.media:
        grade, routing = Grade.B, ["claims-register", "context"]
        reasons.append("언론 보도: 2차 출처")
    elif c.publisher_type is PublisherType.company:
        grade, routing = Grade.B, ["facts-store", "claims-register"]
        reasons.append("회사 IR: 감사 전 수치 포함 가능")
    else:
        grade, routing = Grade.C, ["claims-register"]
        reasons.append({
            PublisherType.party: "분쟁 당사자 발행",
            PublisherType.ngo: "옹호 단체 발행: 정책 입장 보유",
            PublisherType.research: "투자 리서치: 발행자 포지션 확인 필요",
            PublisherType.unknown: "발행 주체 미표기",
        }.get(c.publisher_type, "이해관계 출처"))
    if "short_position" in kinds:
        grade = Grade.C
        reasons.append("발행자 공매도 포지션 고지")
    if "opinion_not_fact" in kinds:
        reasons.append("발행자 스스로 의견임을 명시")
    if "ai_training_prohibited" in kinds:
        routing.append("exclude-from-training")
        reasons.append("AI 학습 이용 금지 고지 → 학습 제외")
    if grade is Grade.C:
        reasons.append("수치는 사실로 쓰지 않고 주장으로만 등록")
    return GradeDecision(grade, reasons, routing)
