"""Build the showcase pages as single self-contained files.

index.html     = template.html with the company pack inlined.
report.html    = report.template.html: the shareable written report, same engine and numbers.
blueprint.html = blueprint.template.html with the pack inlined and every page it shows
                 (service mockup, Studio, system map, original prototypes) embedded, so it
                 opens on its own without any sibling file.

The pack in contracts/ keeps the prototype inputs (parity tests depend on them). The showcase
pages use the pack with contracts/kz-agm-latest.json applied on top: the latest public values
(price, trailing four-quarter results), each with its own source, grade and as-of date.

Studio is embedded from apps/studio/dist-preview/index.html; run `npm run build:preview`
in apps/studio first, otherwise its tab shows a build notice.
"""
import json
import re
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parent
pack = json.loads((root / "contracts/kz-agm-pack.json").read_text(encoding="utf-8"))
latest = json.loads((root / "contracts/kz-agm-latest.json").read_text(encoding="utf-8"))
rows = {r["id"]: r for r in pack["data"]}
for v in latest["values"]:  # same semantics as valueup.adapters.stockbot.apply
    print(f"  {v['id']}: {rows[v['id']]['v']} -> {v['v']} ({v['grade']}, {v['asof']})")
    rows[v["id"]].update(v=v["v"], grade=v["grade"], source=v["source"], asof=v["asof"])
pack["latestAsof"] = latest["asof"]
pack = json.dumps(pack, ensure_ascii=False)


def build(src: str) -> str:
    return (here / src).read_text(encoding="utf-8").replace("__PACK__", pack)


index = build("template.html")
(here / "index.html").write_text(index, encoding="utf-8")
print("wrote", here / "index.html", len(index.encode()), "bytes")

# report.html reuses the screens' engine block verbatim so both pages compute the same numbers.
tpl = (here / "template.html").read_text(encoding="utf-8")
start = tpl.index("/* ── engine (port of")
end = tpl.index("window.__engine={value,DEF,impliedRoe};") + len("window.__engine={value,DEF,impliedRoe};")
report = build("report.template.html").replace("/*@@ENGINE@@*/", tpl[start:end])
(here / "report.html").write_text(report, encoding="utf-8")
print("wrote", here / "report.html", len(report.encode()), "bytes")

# Studio inlines ~4 MB of Pretendard subsets; drop them and load the same family from the
# CDN the other pages use (its font stack already falls back to system Korean fonts).
PRETENDARD = '<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">'


def studio_html() -> str | None:
    f = root / "apps/studio/dist-preview/index.html"
    if not f.exists():
        print("WARNING: apps/studio/dist-preview/index.html missing; run `npm run build:preview` in apps/studio")
        return None
    html = re.sub(r"@font-face\{font-family:Pretendard Variable;[^{}]*\}", "", f.read_text(encoding="utf-8"))
    return html.replace("</head>", PRETENDARD + "</head>", 1)


pages = {
    "service": ("showcase/index.html", index),
    "studio": ("apps/studio (build:preview)", studio_html()),
    "map": ("docs/system-map.html", (root / "docs/system-map.html").read_text(encoding="utf-8")),
    "engine": ("prototype/value-up-engine.html", (root / "prototype/value-up-engine.html").read_text(encoding="utf-8")),
    "tree": ("prototype/driver-tree.html", (root / "prototype/driver-tree.html").read_text(encoding="utf-8")),
}


def script_json(key: str, html: str) -> str:
    # JSON inside <script type="application/json">: neutralise "</" and "<!--" so the page
    # text can never close or alter the host script element.
    body = json.dumps(html, ensure_ascii=False).replace("</", "<\\/").replace("<!--", "\\u003c!--")
    return f'<script type="application/json" id="pg-{key}">{body}</script>'


meta = {k: {"path": p, "bytes": len(h.encode()) if h else 0} for k, (p, h) in pages.items()}
tags = "\n".join(script_json(k, h) for k, (_, h) in pages.items() if h)
blueprint = build("blueprint.template.html").replace("__PAGEMETA__", json.dumps(meta, ensure_ascii=False))
blueprint = blueprint.replace("<!--__PAGES__-->", tags)
(here / "blueprint.html").write_text(blueprint, encoding="utf-8")
print("wrote", here / "blueprint.html", len(blueprint.encode()), "bytes;", ", ".join(f"{k} {v['bytes']:,}" for k, v in meta.items()))
