"""Text extraction.

v0 uses poppler ``pdftotext -layout`` because it is available everywhere.
The local GPU server swaps in a layout-aware parser (tables, reading order)
behind the same function signature.
"""

from __future__ import annotations

import re
import subprocess
from pathlib import Path

PARSER_IMPL = "poppler-pdftotext-layout"

_MULTISPACE = re.compile(r"[ \t]{2,}")


def extract_pages(path: Path) -> list[str]:
    out = subprocess.run(
        ["pdftotext", "-layout", str(path), "-"], capture_output=True, check=True, timeout=120
    ).stdout.decode("utf-8", "replace")
    pages = out.split("\f")
    if pages and not pages[-1].strip():
        pages = pages[:-1]
    return [normalize_layout(p) for p in pages]


def normalize_layout(page: str) -> str:
    """Collapse layout padding inside lines; keep line breaks so paragraphs survive."""
    lines = [_MULTISPACE.sub(" ", ln).strip() for ln in page.splitlines()]
    return "\n".join(lines)
