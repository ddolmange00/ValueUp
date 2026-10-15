"""Structure-aware chunking: page boundaries are hard, paragraphs are soft."""

from __future__ import annotations

from ..contracts import Chunk

CHUNK_IMPL = "paragraph-pack-v0.2 (target 700 chars)"


def chunk_pages(doc_id: str, pages: list[str], target: int = 700, hard_max: int = 1200) -> list[Chunk]:
    chunks: list[Chunk] = []
    for page_no, page in enumerate(pages, start=1):
        paras = [p.replace("\n", " ").strip() for p in page.split("\n\n")]
        paras = [p for p in paras if p]
        buf: list[str] = []
        size = 0
        ordinal = 0

        def flush() -> None:
            nonlocal buf, size, ordinal
            if not buf:
                return
            text = " ".join(buf)
            ordinal += 1
            chunks.append(Chunk(id=f"{doc_id}-p{page_no:02d}-{ordinal:02d}", doc_id=doc_id, page=page_no,
                                ordinal=ordinal, text=text, chars=len(text)))
            buf, size = [], 0

        for para in paras:
            while len(para) > hard_max:
                flush()
                cut = para.rfind(". ", 0, hard_max)
                cut = cut + 1 if cut > target // 2 else hard_max
                buf, size = [para[:cut].strip()], cut
                flush()
                para = para[cut:].strip()
            if size + len(para) > target and buf:
                flush()
            buf.append(para)
            size += len(para) + 1
        flush()
    return chunks
