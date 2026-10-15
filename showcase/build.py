"""Build showcase/index.html: inline the company pack into template.html (single self-contained file)."""
import json
from pathlib import Path

here = Path(__file__).resolve().parent
pack = json.loads((here.parent / "contracts/kz-agm-pack.json").read_text(encoding="utf-8"))
html = (here / "template.html").read_text(encoding="utf-8").replace("__PACK__", json.dumps(pack, ensure_ascii=False))
(here / "index.html").write_text(html, encoding="utf-8")
print("wrote", here / "index.html", len(html), "bytes")
