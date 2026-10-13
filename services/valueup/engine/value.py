"""Value driver model.

    revenue   = R0 (1 + volume) + R0 * byproduct_share * byproduct + R0 * price_premium
    cost_i    = ratio_i * R0 * (1 + volume if variable) * (1 - reduction_i)
    EBIT      = revenue - sum(cost_i) - extra_opex + margin_shift * revenue
    NOPAT     = EBIT (1 - t)
    IC        = revenue * (DIO - dio_days + DSO - DPO) / 365 + NFA + extra_ic
    ROIC      = NOPAT / IC
    EV        = IC (ROIC - g) / (WACC - g)          # value driver formula, RONIC = ROIC
    Equity    = EV + nonop * recognition - net_debt
    PBR*      = Equity / (IC + nonop - net_debt)     # intrinsic, model-implied

All inputs may be floats or numpy arrays of the same shape (vectorised Monte Carlo).
"""

from __future__ import annotations

from typing import Any

import numpy as np

from .model import BaseCase


def aggregate(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    """Combine lever values from several use cases.

    Cost reductions compound multiplicatively (two 5% cuts on the same line give 9.75%);
    every other target is additive.
    """
    agg: dict[str, Any] = {}
    for target, value in pairs:
        if target.startswith("cost:"):
            prev = agg.get(target, 0.0)
            agg[target] = 1.0 - (1.0 - prev) * (1.0 - value)
        else:
            agg[target] = agg.get(target, 0.0) + value
    return agg


def evaluate(
    base: BaseCase,
    levers: dict[str, Any] | None = None,
    *,
    extra_ic: Any = 0.0,
    extra_opex: Any = 0.0,
    extra_debt: Any = 0.0,
    margin_shift: Any = 0.0,
    wacc: Any = None,
    g: Any = None,
    nonop_sold: Any = 0.0,
) -> dict[str, Any]:
    lv = levers or {}
    rev0 = base.revenue
    vol = lv.get("volume", 0.0)
    revenue = rev0 * (1 + vol) + rev0 * base.byproduct_share * lv.get("byproduct", 0.0) + rev0 * lv.get(
        "price_premium", 0.0)
    costs: dict[str, Any] = {}
    total = 0.0
    for c in base.cost_lines:
        amount = c.ratio * rev0 * ((1 + vol) if c.variable else 1.0) * (1 - lv.get("cost:" + c.key, 0.0))
        costs[c.key] = amount
        total = total + amount
    ebit = revenue - total - extra_opex + margin_shift * revenue
    nopat = ebit * (1 - base.tax_rate)
    days = base.dio - lv.get("dio_days", 0.0) + base.dso - base.dpo
    nwc = revenue * days / 365.0
    ic = nwc + base.net_fixed_assets + extra_ic
    roic = nopat / ic
    w = base.wacc if wacc is None else wacc
    gg = base.g if g is None else g
    ev = ic * (roic - gg) / (w - gg)
    nonop = base.non_operating_assets - nonop_sold
    net_debt = base.net_debt - nonop_sold + extra_debt
    equity = ev + nonop * base.nonop_recognition - net_debt
    book_equity = ic + nonop - net_debt
    return {
        "revenue": revenue,
        "costs": costs,
        "ebit": ebit,
        "op_margin": ebit / revenue,
        "nopat": nopat,
        "nwc": nwc,
        "ic": ic,
        "roic": roic,
        "wacc": w,
        "g": gg,
        "ev": ev,
        "ev_ic": ev / ic,
        "net_debt": net_debt,
        "equity": equity,
        "book_equity": book_equity,
        "pbr": equity / book_equity,
        "eva": (roic - w) * ic,
    }


def to_jsonable(snap: dict[str, Any]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for k, v in snap.items():
        if isinstance(v, dict):
            out[k] = {kk: float(np.asarray(vv)) for kk, vv in v.items()}
        else:
            out[k] = float(np.asarray(v))
    return out


def driver_tree(base: BaseCase, snap: dict[str, Any]) -> list[dict[str, Any]]:
    """Flat node list (id, parent, label, value, unit, formula) for the UI tree."""
    s = to_jsonable(snap)
    nodes: list[dict[str, Any]] = [
        {"id": "pbr", "parent": None, "label": "내재 PBR", "value": s["pbr"], "unit": "x",
         "formula": "(EV + 비영업자산×인식률 − 순차입금) ÷ 장부 자기자본"},
        {"id": "ev_ic", "parent": "pbr", "label": "EV/IC", "value": s["ev_ic"], "unit": "x",
         "formula": "(ROIC − g) ÷ (WACC − g)"},
        {"id": "ic", "parent": "pbr", "label": "투하자본 IC", "value": s["ic"], "unit": "억원",
         "formula": "순운전자본 + 순유형자산 + AX 투자"},
        {"id": "net_debt", "parent": "pbr", "label": "순차입금", "value": s["net_debt"], "unit": "억원",
         "formula": "차입금 − 현금성자산"},
        {"id": "roic", "parent": "ev_ic", "label": "ROIC", "value": s["roic"], "unit": "%",
         "formula": "NOPAT ÷ IC"},
        {"id": "g", "parent": "ev_ic", "label": "영구성장률 g", "value": s["g"], "unit": "%", "formula": "시장 변수"},
        {"id": "wacc", "parent": "ev_ic", "label": "WACC", "value": s["wacc"], "unit": "%", "formula": "시장 변수"},
        {"id": "op_margin", "parent": "roic", "label": "영업이익률", "value": s["op_margin"], "unit": "%",
         "formula": "1 − Σ 비용 비율"},
        {"id": "tax", "parent": "roic", "label": "1 − 세율", "value": 1 - base.tax_rate, "unit": "%",
         "formula": "유효세율 가정"},
        {"id": "turnover", "parent": "roic", "label": "IC 회전율", "value": s["revenue"] / s["ic"], "unit": "x",
         "formula": "매출 ÷ IC"},
    ]
    for c in base.cost_lines:
        nodes.append({"id": "cost_" + c.key, "parent": "op_margin", "label": c.label,
                      "value": s["costs"][c.key] / s["revenue"], "unit": "%",
                      "formula": "변동비" if c.variable else "고정비"})
    return nodes
