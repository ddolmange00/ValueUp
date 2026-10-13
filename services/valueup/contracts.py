"""Data contracts shared by the pipeline, the engine and the studio UI.

The studio reads JSON produced from these models; ``apps/studio/src/domain/types.ts``
mirrors them. Change both together.
"""

from __future__ import annotations

from enum import Enum

from pydantic import BaseModel, Field


class Grade(str, Enum):
    """Evidence grade attached to every number and document."""

    A = "A"  # primary official: regulatory filings, regulator decisions, audited statements
    B = "B"  # reputable secondary: established media, data vendors, broker research
    C = "C"  # interested source: dispute parties, advocacy groups, short-seller research, unaudited self-reports
    D = "D"  # assumption or estimate made by the team
    SYN = "SYN"  # synthetic demo data, never a real company figure


class PublisherType(str, Enum):
    regulator = "regulator"
    company = "company"
    party = "party"
    media = "media"
    research = "research"
    ngo = "ngo"
    unknown = "unknown"


class DocType(str, Enum):
    filing = "filing"
    ir = "ir"
    sustainability = "sustainability"
    statement = "statement"
    press_release = "press_release"
    news = "news"
    research = "research"
    other = "other"


class StageStatus(str, Enum):
    ok = "ok"
    warn = "warn"
    skipped = "skipped"
    failed = "failed"
    pending = "pending"


class StageResult(BaseModel):
    stage: str
    status: StageStatus
    ms: float
    impl: str = ""
    detail: str = ""


class Disclosure(BaseModel):
    kind: str
    label: str
    evidence: str = Field(description="short span that triggered the rule")
    page: int
    effect: str = Field(description="how the pipeline routes the document because of it")


class EntityCount(BaseModel):
    kind: str
    value: str
    count: int


class DocumentRecord(BaseModel):
    id: str
    sha256: str
    file_name: str
    title: str
    publisher: str
    publisher_type: PublisherType
    doc_type: DocType
    lang: str
    published_at: str | None
    published_at_source: str
    retrieved_at: str | None
    source_url: str | None
    pages: int
    bytes: int
    chars: int
    boilerplate_lines_removed: int
    grade: Grade
    grade_reasons: list[str]
    routing: list[str]
    disclosures: list[Disclosure]
    entities: list[EntityCount]
    chunks: int
    stages: list[StageResult]


class Chunk(BaseModel):
    id: str
    doc_id: str
    page: int
    ordinal: int
    text: str
    chars: int


class ClaimKind(str, Enum):
    fact = "fact"  # checkable statement of fact
    allegation = "allegation"  # accusation of wrongdoing, not established
    interpretation = "interpretation"  # reading of a fact by the speaker
    opinion = "opinion"
    forecast = "forecast"
    demand = "demand"
    position = "position"  # a party's stated position or response


class ClaimStatus(str, Enum):
    unverified = "unverified"  # primary evidence not yet collected
    verifiable = "verifiable"  # an official source exists, collection pending
    confirmed = "confirmed"  # linked to grade A evidence
    conflicting = "conflicting"  # disagrees with another source
    pending_proceeding = "pending_proceeding"  # regulatory or court process not concluded
    reserved = "reserved"  # judgement withheld until facts are established
    not_verifiable = "not_verifiable"  # opinion or forecast


class Claim(BaseModel):
    id: str
    doc_id: str
    page: int
    kind: ClaimKind
    speaker: str
    subject: str
    text_ko: str
    quote: str | None = None
    numbers: list[str] = []
    status: ClaimStatus
    status_note: str
    primary_evidence: str
    topics: list[str]
    hypotheses: list[str] = []
    related: list[str] = []
    annotator: str = "analyst-gold"
