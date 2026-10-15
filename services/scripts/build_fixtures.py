"""Build the studio's data files.

    cd services && python scripts/build_fixtures.py

Inputs
    ../data/raw/kz/*.pdf                 real documents (local only, not in git)
    annotations/kz_claims.gold.json      analyst gold annotations
    ../contracts/*.json                  shared engine inputs
Outputs
    ../apps/studio/src/data/**           JSON consumed by the UI
    ../contracts/engine-vectors.json     cross-language test vectors

Everything under DEMO-S1 is synthetic. Nothing here is a real company figure.
"""

from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
SERVICES = HERE.parent
ROOT = SERVICES.parent
sys.path.insert(0, str(SERVICES))

from valueup import ENGINE_VERSION, PIPELINE_VERSION  # noqa: E402
from valueup.contracts import Claim  # noqa: E402
from valueup.engine import simulate  # noqa: E402
from valueup.engine.model import BaseCase, MarketVariance, RunConfig, ScenarioLevers, UseCase  # noqa: E402
from valueup.engine.valuation import implied_roic, rim_value  # noqa: E402
from valueup.engine.value import driver_tree, evaluate, to_jsonable  # noqa: E402
from valueup.pipeline.run import process_directory  # noqa: E402

OUT = ROOT / "apps/studio/src/data"
RAW = ROOT / "data/raw/kz"


def write(path: Path, obj) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def r(x: float, nd: int = 4) -> float:
    return float(round(float(x), nd))


# --------------------------------------------------------------------------- KZ: documents and claims

def build_kz() -> None:
    gold = json.loads((SERVICES / "annotations/kz_claims.gold.json").read_text(encoding="utf-8"))
    if not RAW.exists() or not any(RAW.glob("*.pdf")):
        print("skip KZ documents: data/raw/kz is empty (raw files are kept out of git)")
        return
    result = process_directory(RAW)
    docs = result["documents"]
    key_to_id = {}
    for d in docs:
        key = d["file_name"].split("-", 1)[0]
        key_to_id[key] = d["id"]
        ann = gold["documents"].get(key, {})
        d["title_ko"] = ann.get("title_ko")
        d["summary_ko"] = ann.get("summary_ko")
        d["counterpart"] = ann.get("counterpart")
        d["file_name"] = d["file_name"].split("-", 1)[1] if "-" in d["file_name"] else d["file_name"]

    claims = []
    for c in gold["claims"]:
        doc_id = key_to_id[c["doc"]]
        claims.append(Claim(
            id=c["id"], doc_id=doc_id, page=c["page"], kind=c["kind"], speaker=c["speaker"], subject=c["subject"],
            text_ko=c["text_ko"], quote=c.get("quote"), numbers=c.get("numbers", []), status=c["status"],
            status_note=c["status_note"], primary_evidence=c["primary_evidence"], topics=c["topics"],
            hypotheses=c.get("hypotheses", []), related=c.get("related", []), annotator=gold["annotator"],
        ).model_dump(mode="json"))
    for d in docs:
        d["claims"] = sum(1 for c in claims if c["doc_id"] == d["id"])

    stage_stats = {}
    for d in docs:
        for s in d["stages"]:
            st = stage_stats.setdefault(s["stage"], {"stage": s["stage"], "impl": s["impl"], "ms": [], "status": {}})
            st["ms"].append(s["ms"])
            st["status"][s["status"]] = st["status"].get(s["status"], 0) + 1
    stages = []
    for st in stage_stats.values():
        ms = np.array(st.pop("ms"))
        st["mean_ms"] = r(ms.mean(), 2)
        st["p95_ms"] = r(np.percentile(ms, 95), 2)
        st["total_ms"] = r(ms.sum(), 2)
        stages.append(st)

    run = dict(result["run"])
    run["chunk_chars_mean"] = r(np.mean([c["chars"] for c in result["chunks"]]), 1)
    run["stage_stats"] = stages
    run["claims"] = len(claims)
    run["annotation_version"] = gold["version"]
    write(OUT / "kz/documents.json", docs)
    write(OUT / "kz/claims.json", claims)
    write(OUT / "kz/pipeline_run.json", run)
    print(f"KZ: {len(docs)} documents, {len(claims)} claims, run {run['id']}")


# --------------------------------------------------------------------------- DEMO-S1: synthetic history

YEARS = [2021, 2022, 2023, 2024, 2025]
REVENUE = [74200.0, 86900.0, 84100.0, 87600.0, 90000.0]
MARGIN = [0.091, 0.084, 0.069, 0.072, 0.0775]
NWC_DAYS = [52, 54, 56, 53, 50]
CAPEX = [4700.0, 5400.0, 6100.0, 5300.0, None]  # last year is solved so NFA lands on the base case
NONOP_INVEST = [600.0, 1100.0, 1500.0, 300.0, 400.0]
NONOP_YIELD = [0.025, 0.012, -0.012, 0.006, 0.010]
DIVIDENDS = [1090.0, 1180.0, 1180.0, 1270.0, 1360.0]
BUYBACKS = [0.0, 0.0, 600.0, 0.0, 900.0]
MARKET_CAP = [55900.0, 50300.0, 41200.0, 44100.0, 46800.0]
RF, BETA, ERP, KD = 0.028, 1.06, 0.060, 0.046
NFA0, NONOP0 = 58000.0, 4600.0


def synth_history(base: BaseCase) -> dict:
    dep_ratio = next(c.ratio for c in base.cost_lines if c.key == "dep")
    capex = list(CAPEX)
    capex[-1] = base.net_fixed_assets - NFA0 + dep_ratio * sum(REVENUE) - sum(capex[:-1])

    def roll(nd0: float) -> list[dict]:
        rows = []
        nfa, nonop, nd = NFA0, NONOP0, nd0
        nwc_prev = REVENUE[0] * NWC_DAYS[0] / 365 * 0.97
        book = nfa + nwc_prev + nonop - nd
        for i, y in enumerate(YEARS):
            rev = REVENUE[i]
            ebit = rev * MARGIN[i]
            da = dep_ratio * rev
            nwc = rev * NWC_DAYS[i] / 365
            interest = KD * nd
            nonop_inc = NONOP_YIELD[i] * nonop
            ebt = ebit - interest + nonop_inc
            ni = ebt * (1 - base.tax_rate)
            cf = ni + da - (nwc - nwc_prev) - capex[i] - NONOP_INVEST[i] - DIVIDENDS[i] - BUYBACKS[i]
            nfa = nfa + capex[i] - da
            nonop = nonop + NONOP_INVEST[i]
            nd_new = nd - cf
            book_new = book + ni - DIVIDENDS[i] - BUYBACKS[i]
            rows.append(dict(year=y, revenue=rev, ebit=ebit, da=da, ebitda=ebit + da, nwc=nwc, nfa=nfa,
                             ic=nwc + nfa, nonop=nonop, net_debt=nd_new, interest=interest, nonop_income=nonop_inc,
                             ebt=ebt, ni=ni, capex=capex[i], nonop_invest=NONOP_INVEST[i], dividends=DIVIDENDS[i],
                             buybacks=BUYBACKS[i], ocf=ni + da - (nwc - nwc_prev), book_equity=book_new,
                             book_equity_open=book))
            nd, book, nwc_prev = nd_new, book_new, nwc
        return rows

    lo, hi = -40000.0, 40000.0
    for _ in range(80):  # bisection on opening net debt so 2025 lands on the base case
        mid = (lo + hi) / 2
        if roll(mid)[-1]["net_debt"] > base.net_debt:
            hi = mid
        else:
            lo = mid
    rows = roll((lo + hi) / 2)

    for i, row in enumerate(rows):
        mcap = MARKET_CAP[i]
        nopat = row["ebit"] * (1 - base.tax_rate)
        w_d = row["net_debt"] / (row["net_debt"] + mcap)
        coe = RF + BETA * ERP
        wacc = (1 - w_d) * coe + w_d * KD * (1 - base.tax_rate)
        avg_book = (row["book_equity"] + row["book_equity_open"]) / 2
        # operating assets gross of payables, plus a cash buffer: keeps the DuPont product equal to ROE
        assets = row["ic"] + row["nonop"] + row["revenue"] * (base.dpo / 365) + row["revenue"] * 0.06
        row.update(
            nopat=nopat, roic=nopat / row["ic"], wacc=wacc, coe=coe, eva=(nopat / row["ic"] - wacc) * row["ic"],
            roe=row["ni"] / avg_book, market_cap=mcap, pbr=mcap / row["book_equity"], per=mcap / row["ni"],
            ev=mcap + row["net_debt"] - row["nonop"] * base.nonop_recognition,
            ev_ebitda=(mcap + row["net_debt"] - row["nonop"] * base.nonop_recognition) / row["ebitda"],
            payout=(row["dividends"] + row["buybacks"]) / row["ni"], op_margin=row["ebit"] / row["revenue"],
            fcf=row["ocf"] - row["capex"], avg_book=avg_book, total_assets=assets,
            dupont_tax=row["ni"] / row["ebt"], dupont_interest=row["ebt"] / row["ebit"],
            dupont_margin=row["ebit"] / row["revenue"], dupont_turnover=row["revenue"] / assets,
            dupont_leverage=assets / avg_book,
        )
    return {"rows": [{k: (r(v, 6) if isinstance(v, float) else v) for k, v in row.items()} for row in rows],
            "capm": {"rf": RF, "beta": BETA, "erp": ERP, "kd_pre_tax": KD, "coe": RF + BETA * ERP}}


SEGMENTS = [
    ("smelt", "제련(아연·연)", 55800.0, 0.084, 46000.0, 5.6),
    ("precious", "귀금속·부산물", 12600.0, 0.150, 9200.0, 6.5),
    ("copper", "동·기타 비철", 10800.0, 0.045, 9000.0, 4.8),
    ("recycle", "자원순환", 6300.0, 0.035, 9500.0, 7.5),
    ("energy", "신에너지·소재", 4500.0, -0.060, 10628.767, 9.0),
]
PEERS = [
    ("피어 01", "통합형(광산+제련)", 0.118, 1.31), ("피어 02", "통합형(광산+제련)", 0.152, 1.92),
    ("피어 03", "제련 전업", 0.071, 0.93), ("피어 04", "제련 전업", 0.089, 0.86),
    ("피어 05", "소재 다각화", 0.104, 1.38), ("피어 06", "소재 다각화", 0.063, 0.69),
    ("피어 07", "재활용 특화", 0.096, 1.02), ("피어 08", "제련 전업", 0.054, 0.79),
    ("피어 09", "통합형(광산+제련)", 0.133, 1.33), ("피어 10", "재활용 특화", 0.081, 1.16),
]


def build_s1() -> None:
    base_path = ROOT / "contracts/demo-s1-base.json"
    base_dict = json.loads(base_path.read_text(encoding="utf-8"))
    base = BaseCase.from_dict(base_dict)
    hist = synth_history(base)
    last = hist["rows"][-1]
    if abs(last["wacc"] - base.wacc) > 5e-5:  # keep the base case consistent with its own CAPM build-up
        base_dict["wacc"] = r(last["wacc"], 4)
        base_path.write_text(json.dumps(base_dict, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        base = BaseCase.from_dict(base_dict)
        hist = synth_history(base)
        last = hist["rows"][-1]
    snap = evaluate(base)
    write(OUT / "s1/history.json", hist)

    # segments: economic profit view
    segs = []
    unalloc = snap["ebit"] - sum(rev * m for _, _, rev, m, _, _ in SEGMENTS)
    for key, label, rev, m, ic, mult in SEGMENTS:
        ebit = rev * m
        nopat = ebit * (1 - base.tax_rate)
        segs.append({"key": key, "label": label, "revenue": rev, "ebit": r(ebit, 1), "ic": r(ic, 1),
                     "roic": r(nopat / ic, 5), "ep": r((nopat / ic - base.wacc) * ic, 1), "ev_ebitda_peer": mult})
    write(OUT / "s1/segments.json", {"segments": segs, "unallocated_ebit": r(unalloc, 1), "wacc": base.wacc})

    # peers and regression of PBR on ROE
    x = np.array([p[2] for p in PEERS])
    y = np.array([p[3] for p in PEERS])
    slope, intercept = np.polyfit(x, y, 1)
    resid = y - (intercept + slope * x)
    se = float(np.sqrt((resid ** 2).sum() / (len(x) - 2)))
    r2 = 1 - (resid ** 2).sum() / ((y - y.mean()) ** 2).sum()
    implied = intercept + slope * last["roe"]
    write(OUT / "s1/peers.json", {
        "peers": [{"name": n, "type": t, "roe": roe, "pbr": pbr} for n, t, roe, pbr in PEERS],
        "self": {"name": "DEMO-S1", "roe": r(last["roe"], 5), "pbr": r(last["pbr"], 4)},
        "fit": {"slope": r(slope, 4), "intercept": r(intercept, 4), "r2": r(r2, 4), "se": r(se, 4),
                "implied_pbr": r(implied, 4)},
    })

    # valuation range (equity value, 억원)
    rec = base.non_operating_assets * base.nonop_recognition
    dep_ratio = next(c.ratio for c in base.cost_lines if c.key == "dep")
    book = snap["book_equity"]
    eq = lambda w, g: float(evaluate(base, wacc=w, g=g)["equity"])  # noqa: E731
    dcf = [eq(base.wacc + 0.005, base.g - 0.005), eq(base.wacc, base.g), eq(base.wacc - 0.005, base.g + 0.005)]
    roe = last["roe"]
    coe = hist["capm"]["coe"]
    rim = [rim_value(book, [roe * 0.9] * 5, coe, 0.01), rim_value(book, [roe] * 5, coe, 0.015),
           rim_value(book, [roe * 1.1] * 5, coe, 0.02)]
    pbr_reg = [(implied - se) * book, implied * book, (implied + se) * book]
    per = [last["ni"] * m for m in (8.0, 10.0, 12.0)]
    ebitda = last["ebitda"]
    eve = [ebitda * m - base.net_debt + rec for m in (5.0, 5.75, 6.5)]
    sotp_mid = sum(s[2] * (s[3] + dep_ratio) * s[5] for s in SEGMENTS) - base.net_debt + rec
    sotp = [sotp_mid * 0.88, sotp_mid, sotp_mid * 1.12]
    methods = [
        ("DCF (가치동인)", "WACC ±0.5%p, g ±0.5%p", dcf),
        ("잔여이익(RIM)", "ROE ±10%, COE 9.2%", rim),
        ("PBR–ROE 회귀", "피어 10개, ±1 표준오차", pbr_reg),
        ("PER 밴드", "8–12배", per),
        ("EV/EBITDA", "5.0–6.5배", eve),
        ("SOTP", "부문별 피어 배수 ±12%", sotp),
    ]
    sens = []
    for w in np.round(np.arange(base.wacc - 0.008, base.wacc + 0.0081, 0.004), 4):
        row = []
        for g in np.round(np.arange(base.g - 0.008, base.g + 0.0081, 0.004), 4):
            row.append(r(eq(float(w), float(g)), 0))
        sens.append({"wacc": float(w), "values": row})
    ev_mkt = base.market_cap + base.net_debt - rec
    write(OUT / "s1/valuation.json", {
        "methods": [{"label": l, "basis": b, "lo": r(min(v), 0), "mid": r(sorted(v)[1], 0), "hi": r(max(v), 0)}
                    for l, b, v in methods],
        "market_cap": base.market_cap,
        "book_equity": r(book, 1),
        "shares_mn": base.shares_mn,
        "sensitivity": {"g": [r(g, 4) for g in np.arange(base.g - 0.008, base.g + 0.0081, 0.004)], "rows": sens},
        "reverse": {"ev_market": r(ev_mkt, 0), "ev_ic_market": r(ev_mkt / snap["ic"], 4),
                    "implied_roic": r(implied_roic(ev_mkt, float(snap["ic"]), base.wacc, base.g), 5),
                    "current_roic": r(snap["roic"], 5), "wacc": base.wacc, "g": base.g},
    })

    tree = driver_tree(base, snap)
    write(OUT / "s1/base.json", {"base": base_dict, "snapshot": to_jsonable(snap), "tree": tree,
                                 "engine_version": ENGINE_VERSION})

    # scenario runs
    catalog = json.loads((ROOT / "contracts/ax-catalog.json").read_text(encoding="utf-8"))
    ucs = {u["id"]: UseCase.from_dict(u) for u in catalog["usecases"]}
    core = ["AX-01", "AX-03", "AX-04", "AX-06", "AX-07", "AX-09"]
    scenarios = [
        ("SC-01", "RUN-261013-0412", "AX 우선 과제 6개", "효과 근거와 데이터 접근성이 상대적으로 나은 과제", core,
         ScenarioLevers(), None),
        ("SC-02", "RUN-261013-0415", "AX 전체 11개", "카탈로그 전 과제, 성공 확률 반영", list(ucs), ScenarioLevers(), None),
        ("SC-03", "RUN-261013-0417", "밸류업 통합안", "AX 전체 + 비영업자산 4,000억원 현금화 + 자본비용 −40bp, 시장 변동 포함",
         list(ucs), ScenarioLevers(nonop_sold=4000, wacc_bp=-40), MarketVariance()),
        ("SC-04", "RUN-261013-0419", "하방 점검", "통합안 + 시세·TC 약세(영업이익률 −0.8%p 고정)", list(ucs),
         ScenarioLevers(nonop_sold=4000, wacc_bp=-40, margin_shift=-0.008), MarketVariance()),
    ]
    index = []
    for sc_id, run_id, name, desc, ids, lev, mv in scenarios:
        res = simulate.run(base, [ucs[i] for i in ids], RunConfig(n=10_000, seed=42, market=mv), lev, run_id)
        res["scenario"] = {"id": sc_id, "name": name, "description": desc}
        write(OUT / f"s1/runs/{run_id}.json", res)
        index.append({"id": sc_id, "run_id": run_id, "name": name, "description": desc, "usecases": ids,
                      "levers": {"nonop_sold": lev.nonop_sold, "wacc_bp": lev.wacc_bp, "margin_shift": lev.margin_shift},
                      "market_variance": mv is not None,
                      "npv_p50": r(res["summary"]["npv"]["p50"], 0),
                      "d_equity_pv_p50": r(res["summary"]["d_equity_pv"]["p50"], 0),
                      "pbr_p50": r(res["summary"]["pbr_runrate"]["p50"], 4),
                      "p_pbr_ge_1": r(res["prob"]["pbr_ge_1"], 4),
                      "p_npv_pos": r(res["prob"]["npv_positive"], 4)})
    write(OUT / "s1/scenarios.json", index)
    print("S1:", ", ".join(f"{i['id']} PBR p50 {i['pbr_p50']:.3f}" for i in index))

    # cross-language vectors for the TypeScript port of evaluate()
    vectors = []
    cases = [
        ({}, {}),
        ({"cost:power": 0.04}, {}),
        ({"cost:raw": 0.003, "volume": 0.004, "byproduct": 0.015}, {"extra_ic": 900.0, "extra_opex": 70.0}),
        ({"dio_days": 5.0, "price_premium": 0.001}, {"extra_debt": 1200.0, "nonop_sold": 2000.0}),
        ({"cost:maint": 0.08}, {"margin_shift": -0.008, "wacc": base.wacc - 0.004, "g": 0.02}),
    ]
    for levers, kw in cases:
        s = to_jsonable(evaluate(base, levers, **kw))
        s.pop("costs")
        vectors.append({"levers": levers, "kwargs": kw, "expected": s})
    write(ROOT / "contracts/engine-vectors.json", {"base": "demo-s1-base.json", "engine_version": ENGINE_VERSION,
                                                   "vectors": vectors})


def copy_contracts() -> None:
    dst = OUT / "contracts"
    dst.mkdir(parents=True, exist_ok=True)
    for name in ("ax-catalog.json", "demo-s1-base.json", "engine-vectors.json", "kz-agm-pack.json", "kz-agm-vectors.json"):
        shutil.copyfile(ROOT / "contracts" / name, dst / name)


def main() -> None:
    build_kz()
    build_s1()
    copy_contracts()
    write(OUT / "meta.json", {"engine_version": ENGINE_VERSION, "pipeline_version": PIPELINE_VERSION})


if __name__ == "__main__":
    main()
