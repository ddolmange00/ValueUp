"""Refresh a company pack from stockbot-v3 collectors and print the diff.

    python scripts/refresh_pack.py --stockbot ../../stockbot-v3 --env ../../stockbot-v3/env/trade.env \
        --symbol 010130 --asof 20261015 [--write]

Without ``--write`` it only prints what would change. After writing, regenerate nothing by hand:
the prototype vectors stay as they are (they pin the prototype inputs), and the app tests that
read the pack keep checking identities, not stored numbers.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "services"))

from valueup.adapters.stockbot import apply, collect_live  # noqa: E402


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--stockbot", required=True)
    ap.add_argument("--env", required=True)
    ap.add_argument("--symbol", default="010130")
    ap.add_argument("--asof", required=True, help="YYYYMMDD point-in-time cut-off")
    ap.add_argument("--pack", default=str(ROOT / "contracts/kz-agm-pack.json"))
    ap.add_argument("--write", action="store_true")
    a = ap.parse_args()
    pack = json.loads(Path(a.pack).read_text(encoding="utf-8"))
    values = collect_live(stockbot_root=a.stockbot, env_file=a.env, symbol=a.symbol, as_of_yyyymmdd=a.asof,
                          cache_dir=ROOT / "data/processed/dart_cache")
    new, diff = apply(pack, values)
    for d in diff:
        print(f"{d['id']:6} {d['old']:>12,} → {d['new']:>12,}  {d['old_grade']}→A  {d['source']}")
    if a.write and diff:
        Path(a.pack).write_text(json.dumps(new, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print("written", a.pack)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
