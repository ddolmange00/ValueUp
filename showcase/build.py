"""Build the showcase pages: inline the company pack into each template (single self-contained files)."""
import json
from pathlib import Path

here = Path(__file__).resolve().parent
pack = json.dumps(json.loads((here.parent / "contracts/kz-agm-pack.json").read_text(encoding="utf-8")), ensure_ascii=False)

for src, dst in (("template.html", "index.html"), ("blueprint.template.html", "blueprint.html")):
    html = (here / src).read_text(encoding="utf-8").replace("__PACK__", pack)
    (here / dst).write_text(html, encoding="utf-8")
    print("wrote", here / dst, len(html), "bytes")
