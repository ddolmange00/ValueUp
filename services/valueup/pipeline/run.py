"""Pipeline orchestration and CLI.

    python -m valueup.pipeline.run --in ../data/raw/kz --out ../data/processed/kz
"""

from __future__ import annotations

import argparse
import json
import time
from datetime import datetime, timezone
from pathlib import Path

from .. import PIPELINE_VERSION
from ..contracts import Chunk, DocumentRecord, StageResult, StageStatus
from . import chunk as chunk_mod
from . import classify as cls
from . import clean as clean_mod
from . import disclosures as disc
from . import entities as ent
from . import ingest, parse

_TITLE_SUFFIXES = (" | KBS 뉴스", " – Iceberg Research", " - CORI")


class _Timer:
    def __init__(self) -> None:
        self.stages: list[StageResult] = []

    def run(self, stage: str, impl: str, fn, detail=None):
        t0 = time.perf_counter()
        try:
            value = fn()
        except Exception as exc:  # recorded, then re-raised so the run is marked failed
            self.stages.append(StageResult(stage=stage, status=StageStatus.failed,
                                           ms=_ms(t0), impl=impl, detail=str(exc)[:200]))
            raise
        d = detail(value) if callable(detail) else (detail or "")
        self.stages.append(StageResult(stage=stage, status=StageStatus.ok, ms=_ms(t0), impl=impl, detail=d))
        return value

    def mark(self, stage: str, status: StageStatus, impl: str, detail: str) -> None:
        self.stages.append(StageResult(stage=stage, status=status, ms=0.0, impl=impl, detail=detail))


def _ms(t0: float) -> float:
    return round((time.perf_counter() - t0) * 1000, 2)


def _title(info: dict[str, str], pages: list[str]) -> str:
    title = info.get("Title", "").strip()
    if title:
        for suffix in _TITLE_SUFFIXES:
            if title.endswith(suffix):
                title = title[: -len(suffix)].strip()
        return title
    lines = [ln.strip() for ln in pages[0].splitlines()] if pages else []
    if lines and lines[0].startswith("["):
        lines = lines[1:]
    head: list[str] = []
    for ln in lines:
        if not ln:
            if head:
                break
            continue
        head.append(ln)
    return " ".join(head)[:200] or "제목 미확인"


def process_file(path: Path) -> tuple[DocumentRecord, list[Chunk]]:
    t = _Timer()
    size = t.run("receive", "fs-stat", lambda: path.stat().st_size, lambda n: f"{n:,} bytes")
    sha = t.run("hash", "sha256", lambda: ingest.sha256_file(path), lambda h: h[:16] + "…")
    doc_id = ingest.doc_id_from_hash(sha)
    info = ingest.pdf_info(path)
    pages = t.run("parse", parse.PARSER_IMPL, lambda: parse.extract_pages(path), lambda p: f"{len(p)} pages")
    cleaned = t.run("clean", clean_mod.CLEAN_IMPL, lambda: clean_mod.clean_pages(pages),
                    lambda r: f"boilerplate {r.removed} lines")
    text = "\n\n".join(cleaned.pages)
    lang = t.run("detect_lang", "hangul-latin-ratio", lambda: cls.detect_lang(text), lambda v: v)
    body_pages = cleaned.pages
    if lang == "en":
        body_pages, fixed = t.run("column_fix", "rules-tail-hangul",
                                  lambda: clean_mod.strip_column_residue(cleaned.pages),
                                  lambda r: f"{r[1]} lines fixed")
        text = "\n\n".join(body_pages)
    else:
        t.mark("column_fix", StageStatus.skipped, "rules-tail-hangul", "한국어 본문")
    title = _title(info, pages)
    c = t.run("classify", cls.CLASSIFY_IMPL, lambda: cls.classify(text, cleaned.source_url, title),
              lambda r: f"{r.doc_type.value} / {r.publisher_type.value}")
    found = t.run("disclosures", disc.DISCLOSURE_IMPL, lambda: disc.detect(cleaned.pages),
                  lambda r: f"{len(r)} found")
    published, published_src = t.run("date", "rules-date-v0.2",
                                     lambda: cls.published_date(text, cleaned.source_url),
                                     lambda r: r[0] or "none")
    created = ingest.parse_pdf_date(info.get("CreationDate"))
    browser = ingest.is_browser_print(info)
    retrieved = created if browser else None
    if published is None and created and not browser:
        published, published_src = created[:10], "파일 메타데이터 작성일(추정)"
    entities = t.run("entities", ent.ENTITY_IMPL, lambda: ent.spot(text), lambda r: f"{len(r)} kinds")
    chunks = t.run("chunk", chunk_mod.CHUNK_IMPL, lambda: chunk_mod.chunk_pages(doc_id, body_pages),
                   lambda r: f"{len(r)} chunks")
    decision = t.run("grade_route", "evidence-policy-v0.3", lambda: cls.grade_and_route(c, found),
                     lambda r: f"grade {r.grade.value}")
    t.mark("embed", StageStatus.pending, "GPU0 · 임베딩 모델(평가 후 확정)", "로컬 GPU 서버에서 실행")
    t.mark("index", StageStatus.pending, "pgvector + BM25", "로컬 GPU 서버에서 실행")

    record = DocumentRecord(
        id=doc_id,
        sha256=sha,
        file_name=path.name,
        title=title,
        publisher=c.publisher,
        publisher_type=c.publisher_type,
        doc_type=c.doc_type,
        lang=lang,
        published_at=published,
        published_at_source=published_src,
        retrieved_at=retrieved,
        source_url=cleaned.source_url,
        pages=int(info.get("Pages", len(pages)) or len(pages)),
        bytes=size,
        chars=len(text),
        boilerplate_lines_removed=cleaned.removed,
        grade=decision.grade,
        grade_reasons=c.reasons + decision.reasons,
        routing=decision.routing,
        disclosures=found,
        entities=entities,
        chunks=len(chunks),
        stages=t.stages,
    )
    return record, chunks


def process_directory(src: Path) -> dict:
    started = datetime.now(timezone.utc)
    docs: list[DocumentRecord] = []
    all_chunks: list[Chunk] = []
    failures: list[dict] = []
    for path in sorted(src.glob("*.pdf")):
        try:
            record, chunks = process_file(path)
        except Exception as exc:
            failures.append({"file": path.name, "error": str(exc)[:200]})
            continue
        docs.append(record)
        all_chunks.extend(chunks)
    finished = datetime.now(timezone.utc)
    return {
        "run": {
            "id": "PIPE-" + started.strftime("%y%m%d-%H%M"),
            "pipeline_version": PIPELINE_VERSION,
            "started_at": started.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "finished_at": finished.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "documents": len(docs),
            "chunks": len(all_chunks),
            "failures": failures,
        },
        "documents": [d.model_dump(mode="json") for d in docs],
        "chunks": [c.model_dump(mode="json") for c in all_chunks],
    }


def main() -> None:
    ap = argparse.ArgumentParser(description="Run the ValueUp document pipeline on a folder of PDFs")
    ap.add_argument("--in", dest="src", required=True, type=Path)
    ap.add_argument("--out", dest="out", required=True, type=Path)
    args = ap.parse_args()
    result = process_directory(args.src)
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / "manifest.json").write_text(
        json.dumps({"run": result["run"], "documents": result["documents"]}, ensure_ascii=False, indent=2),
        encoding="utf-8")
    with (args.out / "chunks.jsonl").open("w", encoding="utf-8") as f:
        for c in result["chunks"]:
            f.write(json.dumps(c, ensure_ascii=False) + "\n")
    print(f"{result['run']['id']}: {result['run']['documents']} documents, {result['run']['chunks']} chunks, "
          f"{len(result['run']['failures'])} failures")


if __name__ == "__main__":
    main()
