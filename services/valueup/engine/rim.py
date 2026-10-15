"""AGM value-up engine: residual income model on per-share value.

Python twin of apps/studio/src/engine/rim.ts, both ported from prototype/value-up-engine.html.
contracts/kz-agm-vectors.json (written from the prototype) keeps all three in step.
"""
from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

State = dict[str, float]
Data = dict[str, float]


def load_pack(path: str | Path) -> dict[str, Any]:
    return json.loads(Path(path).read_text(encoding="utf-8"))


def data_of(pack: dict[str, Any]) -> Data:
    return {x["id"]: x["v"] for x in pack["data"]}


def defaults(pack: dict[str, Any]) -> State:
    s = {lv["id"]: lv["def"] for lv in pack["levers"]}
    s.update(pack["hidden"])
    return s


def _v(s: State, k: str) -> float:
    return s.get(k, 0) or 0


def crucible(s: State, d: Data, r: float) -> dict[str, float]:
    t = d["TAX"] / 100
    E = d["CI"] * (1 + _v(s, "cover") / 100) - d["CD"] - d["CG"]
    ni = (d["CI"] * _v(s, "croic") / 100 - d["CD"] * d["KD"] / 100) * (1 - t)
    base = max(0, d["CY"] - 2026) + 1
    delay = base + _v(s, "cdelay")
    carry = 0.0
    y = base
    while y < delay:
        carry += d["CD"] * d["KD"] / 100 * (1 - t) / (1 + r) ** y
        y += 1
    pv = ni / r / (1 + r) ** delay
    fee = _v(s, "tcsa") * 1e6 * d["FX0"] / 1e8 * (1 - t)
    Y = s.get("tcsaY") or 15
    fee_pv = fee * (1 - (1 + r) ** -Y) / r
    share = _v(s, "cshare") / 100
    be = ((E + carry + fee_pv) * r * (1 + r) ** delay / share / (1 - t) + d["CD"] * d["KD"] / 100) / d["CI"] * 100
    return {"npv": share * pv - E - carry - fee_pv, "ni": ni, "E": E, "carry": carry, "be": be, "feePV": fee_pv}


def portfolio(s: State, d: Data) -> dict[str, float]:
    t = d["TAX"] / 100
    d_rev = max(0.0, _v(s, "pfrev") - d["HV0"])
    d_op = d_rev * _v(s, "pfm") / 100
    inv = d_rev * _v(s, "pfci")
    hv0op = d["HV0"] * d["HVM"] / 100
    sh0 = hv0op / d["OP0"]
    sh1 = (hv0op + d_op) / (d["OP0"] + d_op)
    dr = _v(s, "pfk") * ((sh1 - sh0) * 100 / 10) / 10000
    return {"dRev": d_rev, "dOP": d_op, "dNI": d_op * (1 - t), "I": inv, "sh0": sh0, "sh1": sh1, "dr": dr,
            "delay": max(1, d["PFY"] - 2026)}


OZ_PER_TONNE = 32150.7466


def battery(s: State, d: Data, r: float) -> dict[str, float]:
    """2차전지 소재: improve, bring in a partner, or wind down. Value relative to losses running on."""
    t = d["TAX"] / 100
    if not d.get("BATCAP"):
        return {"util0": 0, "util": 0, "margin": 0, "fixed": 0, "op0": 0, "opF": 0, "beUtil": 0, "vBase": 0, "v": 0, "dV": 0}
    util0 = d["BATREV"] / d["BATCAP"]
    m0 = d["BATM"] / 100
    fixed = d["BATCAP"] * util0 * m0 - d["BATOP"]
    util = util0 + _v(s, "batU") / 100
    margin = m0 + _v(s, "batM") / 100
    op_f = d["BATCAP"] * util * margin - fixed
    econ = d["BATECON"] / 100
    dly = max(0, d["BATY"] - 2026)
    v_base = econ * d["BATOP"] * (1 - t) / r
    if _v(s, "batExit") >= 1:
        val = econ * (d["BATIC"] * _v(s, "batSalv") / 100 - d["BATCLOSE"])
    else:
        sell = _v(s, "batSell") / 100
        keep = econ * (1 - sell) * (d["BATOP"] * (1 - t) / r + (op_f - d["BATOP"]) * (1 - t) / r / (1 + r) ** dly)
        pb = s.get("batPB")
        val = keep + econ * sell * d["BATIC"] * (1 if pb is None else pb)
    return {"util0": util0, "util": util, "margin": margin, "fixed": fixed, "op0": d["BATOP"], "opF": op_f,
            "beUtil": fixed / (d["BATCAP"] * margin), "vBase": v_base, "v": val, "dV": val - v_base}


def ramp_up(s: State, d: Data, r: float) -> float:
    """Shortening ramp-up: months x monthly design profit x utilization shortfall, after tax, at start-up."""
    t = d["TAX"] / 100
    gap = d.get("RUGAP", 0) / 100
    onsan = _v(s, "ruOn") * d.get("RUON", 0) / 12 * gap * (1 - t) / (1 + r)
    start = max(0, d["CY"] - 2026) + 1 + _v(s, "cdelay")
    cru = (_v(s, "ruCru") * (d["CI"] * _v(s, "croic") / 100) / 12 * gap * (1 - t)
           * (_v(s, "cshare") / 100) * (_v(s, "cprob") / 100) / (1 + r) ** start)
    return onsan + cru


def value(s: State, d: Data) -> dict[str, Any]:
    pf = portfolio(s, d)
    t = d["TAX"] / 100
    r = (d["COE"] - _v(s, "coe") / 100) / 100 - pf["dr"]
    g = d["G"] / 100
    B = d["B0"]
    sh = d["SH"] * 1e4
    NI = d["NI0"]
    NI += (_v(s, "ag") - d["AG0"]) * d["AGS"] * (1 - t)
    NI += (_v(s, "zn") - d["ZN0"]) * d["ZNV"] * (d["FM"] / 100) * d["FX0"] / 1e8 * (1 - t)
    NI += d["OP0"] * (d["USD"] / 100) * (_v(s, "fx") / d["FX0"] - 1) * (1 - t)
    NI += d["LEAKX"] * (_v(s, "leak") / 100) * (1 - t)
    NI += _v(s, "wc") * (d["RATE"] / 100) * (1 - t)
    NI += d.get("PPIC", 0) * (_v(s, "pp") / 100) * (1 - t)
    NI += d.get("AGCAP", 0) * _v(s, "axAg") / 100 * OZ_PER_TONNE * _v(s, "ag") * d["FX0"] / 1e8 * (1 - t)
    ax_on = _v(s, "axR") + _v(s, "axC") + _v(s, "axE") + _v(s, "axU") > 0
    ax_op = (d["MV"] * _v(s, "axR") / 100 + d["CONS"] * _v(s, "axC") / 100 + d["PWR"] * _v(s, "axE") / 100
             + d["SOP"] * _v(s, "axU") / 100 - (d["AXO"] if ax_on else 0))
    NI += ax_op * (1 - t)
    if _v(s, "nc") > 0:
        P = _v(s, "nc") * 0.8
        B -= _v(s, "nc")
        sh -= P * 1e8 / d["PX"]
    xfer = 0.0
    if _v(s, "iss") > 0:
        xfer += d["SH"] * 1e4 * _v(s, "iss") / 100 * d["PX"] * (_v(s, "disc") / 100) / 1e8
    if _v(s, "issX") > 0:
        xfer += d["SH"] * 1e4 * _v(s, "issX") / 100 * d["PX"] * (_v(s, "discX") / 100) / 1e8
    roe = NI / B
    V = B
    Bt = B
    for y in range(1, 11):
        ni = roe * Bt
        V += (ni - r * Bt) / (1 + r) ** y
        Bt += ni * (1 - _v(s, "pay") / 100)
    V += (roe - r) * Bt / ((r - g) * (1 + r) ** 10)
    V += _v(s, "inv") * (_v(s, "roic") / 100 - r) / r
    cr = crucible(s, d, r)
    V += _v(s, "cprob") / 100 * cr["npv"]
    pf_npv = pf["dNI"] / r / (1 + r) ** pf["delay"] - pf["I"] / (1 + r) ** (pf["delay"] / 2)
    V += pf_npv
    V -= xfer
    if ax_on:
        V -= d["AXC"]
    V += _v(s, "invX") * (_v(s, "roicX") / 100 - r) / r
    bat = battery(s, d, r)
    V += bat["dV"]
    ramp_v = ramp_up(s, d, r)
    V += ramp_v
    return {"bat": bat, "rampV": ramp_v, "perShare": V * 1e8 / sh, "axOP": ax_op, "ROE": roe, "NI": NI, "r": r, "V": V, "sh": sh, "cr": cr,
            "pf": pf, "pfNpv": pf_npv, "roeT": (NI + pf["dNI"]) / (B + pf["I"])}


def implied_roe(d: Data) -> float:
    r, g = d["COE"] / 100, d["G"] / 100
    pbr = d["PX"] * d["SH"] * 1e4 / 1e8 / d["B0"]
    return r + (pbr - 1) * (r - g)


def chain(frm: State, to: State, steps: list[dict[str, Any]], d: Data) -> dict[str, Any]:
    cur = dict(frm)
    base = value(cur, d)
    prev = base
    rows = []
    for st in steps:
        nx = dict(cur)
        nx[st["k"]] = to.get(st["k"], 0)
        for w in st.get("with", []):
            nx[w] = to.get(w, 0)
        val = value(nx, d)
        rows.append({"k": st["k"], "dps": val["perShare"] - prev["perShare"], "dni": val["NI"] - prev["NI"]})
        cur, prev = nx, val
    return {"base": base, "final": prev, "rows": rows}


def issue_for_overrun(d: Data, cover_pct: float, disc_pct: float) -> float:
    a = d["CI"] * cover_pct / 100
    n = a * 1e8 / (d["PX"] * (1 - disc_pct / 100))
    return n / (d["SH"] * 1e4) * 100


def _js_round(x: float) -> float:
    return math.floor(x + 0.5)


def apply_ops(s: State, ops: list[dict[str, Any]], d: Data) -> State:
    o = dict(s)
    for op in ops:
        kind = op["op"]
        if kind == "add":
            o[op["k"]] = _v(o, op["k"]) + op["v"]
        elif kind == "min":
            o[op["k"]] = min(_v(o, op["k"]), op["v"])
        elif kind == "max":
            o[op["k"]] = max(_v(o, op["k"]), op["v"])
        elif kind == "scale":
            o[op["k"]] = _js_round(_v(o, op["k"]) * op["v"])
        elif kind == "set":
            o[op["k"]] = op["v"]
        elif kind == "issue_for_overrun":
            o["issX"] = _v(o, "issX") + issue_for_overrun(d, op["cover"], op["disc"])
            o["discX"] = op["disc"]
        elif kind == "dilutive_issue":
            proceeds = d["SH"] * 1e4 * (op["pct"] / 100) * d["PX"] * (1 - op["disc"] / 100) / 1e8
            o["iss"] = _v(o, "iss") + op["pct"]
            o["disc"] = op["disc"]
            o["invX"] = _v(o, "invX") + proceeds
            o["roicX"] = d["COE"] + op["roic_gap"]
        else:
            raise ValueError(f"unknown op {kind}")
    return o
