"""Monte Carlo over an AX programme.

Each draw samples, per use case, whether it succeeds (Bernoulli p_success), its
capex (triangular) and every lever effect (triangular). Market variables are
optional and kept separate so the report can show AX and market effects apart.

Two views of value come out of one run:

* run-rate   all initiatives at full effect, valued with the value driver formula
* programme  a 10-year cash-flow path with implementation lag, ramp-up and
             disruption (the J-curve), discounted at WACC with a terminal value
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np

from .. import ENGINE_VERSION
from .model import BaseCase, MarketVariance, RunConfig, ScenarioLevers, Tri, UseCase
from .value import aggregate, evaluate, to_jsonable

PCTS = (5, 10, 25, 50, 75, 90, 95)


@dataclass
class Draws:
    usecases: list[UseCase]
    succ: list[np.ndarray]
    capex: list[np.ndarray]
    levers: list[list[tuple[str, np.ndarray]]]
    margin_shift: Any
    wacc: Any  # scenario WACC (includes wacc_bp lever)
    wacc_base: Any  # same market state without the lever
    g: Any


def _tri(rng: np.random.Generator, t: Tri, n: int) -> np.ndarray:
    if t.hi <= t.lo:
        return np.full(n, t.mode)
    return rng.triangular(t.lo, t.mode, t.hi, size=n)


def phase(uc: UseCase, t: int) -> float:
    """Share of full benefit realised in year t (negative = disruption while implementing)."""
    if t < uc.lag_years - 1:
        return 0.0
    if t == uc.lag_years - 1:
        return -uc.disruption
    return min(1.0, (t - uc.lag_years + 1) / uc.ramp_years)


def sample(base: BaseCase, usecases: list[UseCase], cfg: RunConfig, scenario: ScenarioLevers) -> Draws:
    rng = np.random.default_rng(cfg.seed)
    n = cfg.n
    succ, capex, levers = [], [], []
    for uc in usecases:
        succ.append((rng.random(n) < uc.p_success).astype(float))
        capex.append(_tri(rng, uc.capex, n))
        levers.append([(lv.target, _tri(rng, lv.effect, n)) for lv in uc.levers])
    dw = scenario.wacc_bp / 1e4
    if cfg.market:
        m: MarketVariance = cfg.market
        shock_w = rng.normal(0.0, m.wacc_sd, n)
        g = base.g + rng.normal(0.0, m.g_sd, n)
        wacc_base = base.wacc + shock_w
        wacc = wacc_base + dw
        g = np.minimum(g, np.minimum(wacc, wacc_base) - 0.02)
        margin_shift: Any = scenario.margin_shift + rng.normal(0.0, m.margin_sd, n)
    else:
        wacc_base, wacc, g, margin_shift = base.wacc, base.wacc + dw, base.g, scenario.margin_shift
    return Draws(list(usecases), succ, capex, levers, margin_shift, wacc, wacc_base, g)


def point_draws(base: BaseCase, usecases: list[UseCase], scenario: ScenarioLevers,
                pick: dict[str, str] | None = None, market: dict[str, float] | None = None) -> Draws:
    """Single deterministic draw: every lever at its mode and every initiative succeeding.

    ``pick`` overrides one use case to its 'lo' or 'hi' case (levers and capex move against each other).
    """
    pick = pick or {}
    succ, capex, levers = [], [], []
    for uc in usecases:
        side = pick.get(uc.id)
        succ.append(np.ones(1))
        cap = {"lo": uc.capex.hi, "hi": uc.capex.lo}.get(side, uc.capex.mode) if side else uc.capex.mode
        capex.append(np.array([cap]))
        vals = []
        for lv in uc.levers:
            v = {"lo": lv.effect.lo, "hi": lv.effect.hi}.get(side, lv.effect.mode) if side else lv.effect.mode
            vals.append((lv.target, np.array([v])))
        levers.append(vals)
    mk = market or {}
    wacc_base = base.wacc + mk.get("wacc", 0.0)
    g = base.g + mk.get("g", 0.0)
    return Draws(list(usecases), succ, capex, levers, scenario.margin_shift + mk.get("margin", 0.0),
                 wacc_base + scenario.wacc_bp / 1e4, wacc_base, g)


def evaluate_draws(base: BaseCase, d: Draws, scenario: ScenarioLevers, years: int) -> dict[str, Any]:
    pairs: list[tuple[str, Any]] = []
    extra_ic: Any = 0.0
    extra_debt: Any = 0.0
    extra_opex: Any = 0.0
    for uc, succ, capex, levers in zip(d.usecases, d.succ, d.capex, d.levers):
        for target, vals in levers:
            pairs.append((target, vals * succ))
        extra_ic = extra_ic + capex * succ
        extra_debt = extra_debt + capex * (1 + uc.one_off_opex_ratio)
        extra_opex = extra_opex + capex * uc.run_opex_ratio * succ
    ax = evaluate(base, aggregate(pairs), extra_ic=extra_ic, extra_opex=extra_opex, extra_debt=extra_debt,
                  margin_shift=d.margin_shift, wacc=d.wacc, g=d.g, nonop_sold=scenario.nonop_sold)
    b = evaluate(base, None, margin_shift=d.margin_shift, wacc=d.wacc_base, g=d.g)
    nonax = evaluate(base, None, margin_shift=d.margin_shift, wacc=d.wacc, g=d.g, nonop_sold=scenario.nonop_sold)

    n = max([int(np.size(a)) for a in (*d.succ, d.margin_shift, d.wacc, d.g)] + [1])
    roic_path = np.zeros((years, n))
    margin_path = np.zeros((years, n))
    fcf = np.zeros((years, n))
    prev_nwc = 0.0
    d_nopat_t: Any = 0.0
    for t in range(years):
        pairs_t: list[tuple[str, Any]] = []
        ic_t: Any = 0.0
        opex_t: Any = 0.0
        spent_t: Any = 0.0
        for uc, succ, capex, levers in zip(d.usecases, d.succ, d.capex, d.levers):
            impl = max(1, uc.lag_years)
            share = 1.0 / impl if t < uc.lag_years else 0.0
            spent_t = spent_t + capex * share
            opex_t = opex_t + capex * uc.one_off_opex_ratio * share
            built = capex * min(1.0, (t + 1) / impl)
            ic_t = ic_t + (built if t < uc.lag_years else built * succ)
            if t >= uc.lag_years:
                opex_t = opex_t + capex * uc.run_opex_ratio * succ
            f = phase(uc, t)
            if f:
                for target, vals in levers:
                    pairs_t.append((target, vals * (succ if f > 0 else 1.0) * f))
        s = evaluate(base, aggregate(pairs_t), extra_ic=ic_t, extra_opex=opex_t,
                     margin_shift=d.margin_shift, wacc=d.wacc, g=d.g)
        roic_path[t] = s["roic"]
        margin_path[t] = s["op_margin"]
        d_nopat_t = s["nopat"] - b["nopat"]
        nwc_diff = s["nwc"] - b["nwc"]
        fcf[t] = d_nopat_t - spent_t - (nwc_diff - prev_nwc)
        prev_nwc = nwc_diff

    w = np.asarray(d.wacc, dtype=float)
    g = np.asarray(d.g, dtype=float)
    disc = (1.0 + w) ** -np.arange(1, years + 1)[:, None]
    ronic = np.maximum(ax["roic"], g + 0.01)
    tv = d_nopat_t * (1 + g) * (1 - g / ronic) / (w - g) * (1.0 + w) ** -years
    npv = (fcf * disc).sum(axis=0) + tv
    cum = np.cumsum(fcf, axis=0)
    paid = cum >= 0
    payback = np.where(paid.any(axis=0), paid.argmax(axis=0).astype(float), np.nan)

    d_nonax = nonax["equity"] - b["equity"]
    return {
        "ax": ax,
        "base": b,
        "npv": npv,
        "d_equity_pv": npv + d_nonax,
        "d_equity_runrate": ax["equity"] - b["equity"],
        "d_nonax": d_nonax,
        "margin_uplift_pp": (ax["op_margin"] - b["op_margin"]) * 100,
        "roic_path": roic_path,
        "margin_path": margin_path,
        "fcf": fcf,
        "payback": payback,
    }


def _summ(x: np.ndarray) -> dict[str, float | None]:
    x = np.asarray(x, dtype=float)
    finite = x[np.isfinite(x)]
    out: dict[str, float | None] = {f"p{p:02d}": (float(np.percentile(finite, p)) if finite.size else None)
                                    for p in PCTS}
    out["mean"] = float(finite.mean()) if finite.size else None
    out["sd"] = float(finite.std(ddof=1)) if finite.size > 1 else None
    out["finite_share"] = float(finite.size / x.size)
    return out


def _hist(x: np.ndarray, bins: int) -> dict[str, Any]:
    lo, hi = np.percentile(x, [0.5, 99.5])
    if hi <= lo:
        lo, hi = lo - 1, hi + 1
    counts, edges = np.histogram(np.clip(x, lo, hi), bins=bins, range=(lo, hi))
    return {"edges": [float(e) for e in edges], "counts": [int(c) for c in counts]}


def _rank(a: np.ndarray) -> np.ndarray:
    order = np.argsort(a, kind="mergesort")
    r = np.empty_like(order, dtype=float)
    r[order] = np.arange(a.size, dtype=float)
    return r


def _spearman(x: np.ndarray, y: np.ndarray) -> float:
    if np.ptp(x) == 0 or np.ptp(y) == 0:
        return 0.0
    return float(np.corrcoef(_rank(x), _rank(y))[0, 1])


def run(base: BaseCase, usecases: list[UseCase], cfg: RunConfig,
        scenario: ScenarioLevers = ScenarioLevers(), run_id: str = "RUN-LOCAL") -> dict[str, Any]:
    draws = sample(base, usecases, cfg, scenario)
    r = evaluate_draws(base, draws, scenario, cfg.years)
    y = r["d_equity_pv"]

    point = evaluate_draws(base, point_draws(base, usecases, scenario), scenario, cfg.years)
    zero = ScenarioLevers()

    # One-way sensitivity on the programme value (NPV + non-AX levers), others at mode
    tornado = []
    for uc in usecases:
        lo = evaluate_draws(base, point_draws(base, usecases, scenario, {uc.id: "lo"}), scenario, cfg.years)
        hi = evaluate_draws(base, point_draws(base, usecases, scenario, {uc.id: "hi"}), scenario, cfg.years)
        tornado.append({"key": uc.id, "label": uc.name, "kind": "ax",
                        "lo": float(lo["d_equity_pv"][0]), "hi": float(hi["d_equity_pv"][0])})
    mv = cfg.market or MarketVariance()
    for key, label, delta in (("margin", "시세·TC 마진 (±1σ)", mv.margin_sd), ("wacc", "WACC (±1σ)", mv.wacc_sd),
                              ("g", "영구성장률 (±1σ)", mv.g_sd)):
        lo = evaluate_draws(base, point_draws(base, usecases, scenario, market={key: -delta}), scenario, cfg.years)
        hi = evaluate_draws(base, point_draws(base, usecases, scenario, market={key: +delta}), scenario, cfg.years)
        tornado.append({"key": key, "label": label, "kind": "market",
                        "lo": float(lo["d_equity_pv"][0]), "hi": float(hi["d_equity_pv"][0])})
    tornado.sort(key=lambda row: -abs(row["hi"] - row["lo"]))

    # Rank correlation of realised inputs with the output (global sensitivity proxy)
    spearman = []
    for uc, succ, levers in zip(draws.usecases, draws.succ, draws.levers):
        idx = np.zeros(cfg.n)
        for lv, (_, vals) in zip(uc.levers, levers):
            span = lv.effect.hi - lv.effect.lo
            idx += (vals - lv.effect.lo) / span if span else 0.0
        spearman.append({"key": uc.id, "label": uc.name, "rho": _spearman(idx * succ, y)})
    if cfg.market:
        spearman.append({"key": "margin", "label": "시세·TC 마진", "rho": _spearman(np.asarray(draws.margin_shift), y)})
        spearman.append({"key": "wacc", "label": "WACC", "rho": _spearman(np.asarray(draws.wacc), y)})
        spearman.append({"key": "g", "label": "영구성장률", "rho": _spearman(np.asarray(draws.g), y)})
    spearman.sort(key=lambda row: -abs(row["rho"]))

    # Sequential bridge at mode (every initiative succeeding), run-rate equity
    bridge = []
    b0 = evaluate(base, None)
    prev = float(b0["equity"])
    for k in range(1, len(usecases) + 1):
        part = evaluate_draws(base, point_draws(base, usecases[:k], zero), zero, 1)
        eq = float(part["ax"]["equity"][0]) if np.ndim(part["ax"]["equity"]) else float(part["ax"]["equity"])
        bridge.append({"key": usecases[k - 1].id, "label": usecases[k - 1].name, "kind": "ax", "delta": eq - prev})
        prev = eq
    steps = (
        ("nonop", "비영업자산 현금화", "capital", ScenarioLevers(nonop_sold=scenario.nonop_sold)),
        ("wacc", "자본비용 변화", "capital", ScenarioLevers(nonop_sold=scenario.nonop_sold, wacc_bp=scenario.wacc_bp)),
        ("market", "시세·TC 여건", "market", scenario),
    )
    for key, label, kind, lever in steps:
        part = evaluate_draws(base, point_draws(base, usecases, lever), lever, 1)
        eq = float(np.asarray(part["ax"]["equity"]).ravel()[0])
        if abs(eq - prev) > 1e-6:
            bridge.append({"key": key, "label": label, "kind": kind, "delta": eq - prev})
        prev = eq

    checkpoints = [c for c in (100, 200, 500, 1000, 2000, 5000, 10000, 20000) if c <= cfg.n]
    convergence = []
    for c in checkpoints:
        sub = y[:c]
        convergence.append({"n": c, "mean": float(sub.mean()), "se": float(sub.std(ddof=1) / np.sqrt(c))})

    roic = r["roic_path"]
    fan = [{"year": t, **{f"p{p:02d}": float(np.percentile(roic[t], p)) for p in (5, 25, 50, 75, 95)}}
           for t in range(cfg.years)]

    ax_rr = r["ax"]
    wacc_arr = np.broadcast_to(np.asarray(draws.wacc, dtype=float), (cfg.n,))
    return {
        "run_id": run_id,
        "engine_version": ENGINE_VERSION,
        "config": {"n": cfg.n, "seed": cfg.seed, "years": cfg.years, "market_variance": cfg.market is not None,
                   "nonop_sold": scenario.nonop_sold, "wacc_bp": scenario.wacc_bp,
                   "margin_shift": scenario.margin_shift,
                   "usecases": [u.id for u in usecases]},
        "base": to_jsonable(evaluate(base, None)),
        "plan": {k: (float(np.asarray(v).ravel()[0]) if not isinstance(v, dict) else
                     {kk: float(np.asarray(vv).ravel()[0]) for kk, vv in v.items()})
                 for k, v in point["ax"].items()},
        "plan_npv": float(point["npv"][0]),
        "plan_d_equity_pv": float(point["d_equity_pv"][0]),
        "summary": {
            "d_equity_pv": _summ(y),
            "npv": _summ(r["npv"]),
            "d_equity_runrate": _summ(r["d_equity_runrate"]),
            "pbr_runrate": _summ(ax_rr["pbr"]),
            "roic_runrate": _summ(ax_rr["roic"]),
            "margin_uplift_pp": _summ(r["margin_uplift_pp"]),
            "payback_years": _summ(r["payback"]),
        },
        "prob": {
            "npv_positive": float((r["npv"] > 0).mean()),
            "pbr_ge_1": float((ax_rr["pbr"] >= 1.0).mean()),
            "roic_gt_wacc": float((ax_rr["roic"] > wacc_arr).mean()),
        },
        "hist": {"d_equity_pv": _hist(y, cfg.hist_bins), "pbr_runrate": _hist(np.asarray(ax_rr["pbr"]), cfg.hist_bins)},
        "fan_roic": fan,
        "wacc_mean": float(wacc_arr.mean()),
        "tornado": tornado,
        "spearman": spearman,
        "bridge": bridge,
        "convergence": convergence,
        "fcf_plan": [float(v) for v in point["fcf"][:, 0]],
    }
