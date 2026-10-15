"""Boilerplate removal for web captures and office documents."""

from __future__ import annotations

import re
from collections import Counter
from dataclasses import dataclass

CLEAN_IMPL = "rules-clean-v0.3"

# "26. 10. 8. 오후 7:53 [Press Release] ..." — header printed by the browser on every page
_BROWSER_HEADER = re.compile(r"^\d{2}\. \d{1,2}\. \d{1,2}\. (오전|오후) \d{1,2}:\d{2}\b")
# "https://cori.re.kr/en/?p=371 1/4" — footer printed by the browser
_BROWSER_FOOTER = re.compile(r"^(https?://\S+)\s+\d+/\d+$")
_NAV_TOKENS = re.compile(
    r"^(About|ABOUT|Search|SUBMIT AN IDEA|CONTACT US|CAREERS|Contact Us|KOR|공유|인쇄|기본|다크|모드|재난포털|"
    r"■ 제보하기|이 기사가 좋으셨다면|좋아요 응원해요 후속 원해요)\b"
)
# trailing tokens that each contain Hangul and no Latin letters (sidebar fragments)
_TAIL_HANGUL = re.compile(r"(?:\s+(?=\S*[가-힣])[^\sA-Za-z]{1,8}){1,3}$")
_LATIN = re.compile(r"[A-Za-z]")


@dataclass
class CleanResult:
    pages: list[str]
    removed: int
    source_url: str | None


def clean_pages(pages: list[str]) -> CleanResult:
    source_url: str | None = None
    removed = 0

    norm_counts: Counter[str] = Counter()
    if len(pages) > 1:
        for page in pages:
            for ln in set(l.strip() for l in page.splitlines() if l.strip()):
                if len(ln) < 140:
                    norm_counts[ln] += 1
    repeated = {ln for ln, n in norm_counts.items() if n >= 2}

    out_pages: list[str] = []
    for page in pages:
        kept: list[str] = []
        for raw in page.splitlines():
            ln = raw.strip()
            if not ln:
                kept.append("")
                continue
            if _BROWSER_HEADER.match(ln):
                removed += 1
                continue
            m = _BROWSER_FOOTER.match(ln)
            if m:
                source_url = source_url or m.group(1)
                removed += 1
                continue
            if ln in repeated or _NAV_TOKENS.match(ln) or len(ln) <= 2:
                removed += 1
                continue
            kept.append(ln)
        out_pages.append(_squeeze_blank("\n".join(kept)))
    return CleanResult(out_pages, removed, source_url)


def strip_column_residue(pages: list[str]) -> tuple[list[str], int]:
    """Web captures of English articles pick up Korean sidebar fragments at line ends."""
    fixed = 0
    out: list[str] = []
    for page in pages:
        lines = []
        for ln in page.splitlines():
            if len(_LATIN.findall(ln)) >= 20 and "Copyright" not in ln and "rights reserved" not in ln.lower():
                new = _TAIL_HANGUL.sub("", ln)
                if new != ln:
                    fixed += 1
                    ln = new
            lines.append(ln)
        out.append("\n".join(lines))
    return out, fixed


def _squeeze_blank(text: str) -> str:
    return re.sub(r"\n{3,}", "\n\n", text).strip()
