"""Receive and fingerprint source files."""

from __future__ import annotations

import hashlib
import re
import subprocess
from datetime import datetime, timezone
from pathlib import Path


def sha256_file(path: Path, block: int = 1 << 20) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(block), b""):
            h.update(chunk)
    return h.hexdigest()


def doc_id_from_hash(sha: str) -> str:
    return "DOC-" + sha[:6].upper()


def pdf_info(path: Path) -> dict[str, str]:
    """Return poppler ``pdfinfo`` fields as a dict. Empty dict if unavailable."""
    try:
        out = subprocess.run(["pdfinfo", str(path)], capture_output=True, check=True, timeout=30)
    except (OSError, subprocess.SubprocessError):
        return {}
    info: dict[str, str] = {}
    for line in out.stdout.decode("utf-8", "replace").splitlines():
        if ":" in line:
            key, _, value = line.partition(":")
            info[key.strip()] = value.strip()
    return info


_PDF_DATE = re.compile(r"^\w{3}\s+(\w{3})\s+(\d{1,2})\s+(\d{2}):(\d{2}):(\d{2})\s+(\d{4})")
_MONTHS = {m: i for i, m in enumerate(
    ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], start=1)}


def parse_pdf_date(value: str | None) -> str | None:
    """'Thu Oct  8 10:32:38 2026 UTC' -> '2026-10-08T10:32:38Z'."""
    if not value:
        return None
    m = _PDF_DATE.match(value.strip())
    if not m:
        return None
    mon, day, hh, mm, ss, year = m.groups()
    if mon not in _MONTHS:
        return None
    dt = datetime(int(year), _MONTHS[mon], int(day), int(hh), int(mm), int(ss), tzinfo=timezone.utc)
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")


def is_browser_print(info: dict[str, str]) -> bool:
    """Web pages saved as PDF carry a browser engine as producer; their creation date is the capture date."""
    producer = info.get("Producer", "") + " " + info.get("Creator", "")
    return "Skia/PDF" in producer or "Mozilla/" in producer
