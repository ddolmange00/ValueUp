import json
import math
from pathlib import Path

import numpy as np
import pytest

from valueup.engine import simulate
from valueup.engine.model import BaseCase, MarketVariance, RunConfig, ScenarioLevers, Tri, UseCase
from valueup.engine.valuation import implied_growth, implied_roic, pbr_identity, rim_value
from valueup.engine.value import aggregate, evaluate

ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture(scope="module")
def base() -> BaseCase:
    return BaseCase.from_dict(json.loads((ROOT / "contracts/demo-s1-base.json").read_text()))


@pytest.fixture(scope="module")
def catalog() -> list[UseCase]:
    data = json.loads((ROOT / "contracts/ax-catalog.json").read_text())
    return [UseCase.from_dict(u) for u in data["usecases"]]


def test_base_identities(base):
    s = evaluate(base)
    assert s["op_margin"] == pytest.approx(base.op_margin)
    assert s["ic"] == pytest.approx(base.revenue * 50 / 365 + base.net_fixed_assets)
    assert s["roic"] == pytest.approx(s["nopat"] / s["ic"])
    assert s["ev"] == pytest.approx(s["ic"] * (s["roic"] - base.g) / (base.wacc - base.g))
    # value-driver formula equals NOPAT (1 - g/ROIC)/(WACC - g)
    assert s["ev"] == pytest.approx(s["nopat"] * (1 - base.g / s["roic"]) / (base.wacc - base.g))
    assert s["pbr"] == pytest.approx(s["equity"] / s["book_equity"])


def test_cost_reduction_moves_margin_by_ratio(base):
    s0 = evaluate(base)
    s1 = evaluate(base, {"cost:power": 0.04})
    assert (s1["op_margin"] - s0["op_margin"]) == pytest.approx(0.075 * 0.04)


def test_aggregate_compounds_costs_and_adds_others():
    agg = aggregate([("cost:power", 0.05), ("cost:power", 0.05), ("volume", 0.01), ("volume", 0.02)])
    assert agg["cost:power"] == pytest.approx(0.0975)
    assert agg["volume"] == pytest.approx(0.03)


def test_nonop_sale_only_removes_holding_discount(base):
    s0 = evaluate(base)
    s1 = evaluate(base, nonop_sold=1000)
    assert s1["equity"] - s0["equity"] == pytest.approx(1000 * (1 - base.nonop_recognition))
    assert s1["book_equity"] == pytest.approx(s0["book_equity"])


def test_vectorised_matches_scalar(base):
    vals = np.array([0.0, 0.02, 0.05])
    sv = evaluate(base, {"cost:power": vals})
    for i, v in enumerate(vals):
        assert sv["ev"][i] == pytest.approx(evaluate(base, {"cost:power": float(v)})["ev"])


def test_phase_shape():
    uc = UseCase(id="X", name="x", process="p", levers=(), capex=Tri(1, 1, 1), lag_years=1, ramp_years=2,
                 disruption=0.1)
    assert [simulate.phase(uc, t) for t in range(4)] == [-0.1, 0.5, 1.0, 1.0]
    uc2 = UseCase(id="Y", name="y", process="p", levers=(), capex=Tri(1, 1, 1), lag_years=2, ramp_years=2,
                  disruption=0.1)
    assert [simulate.phase(uc2, t) for t in range(5)] == [0.0, -0.1, 0.5, 1.0, 1.0]


def test_run_is_reproducible(base, catalog):
    cfg = RunConfig(n=2000, seed=7)
    a = simulate.run(base, catalog, cfg)
    b = simulate.run(base, catalog, cfg)
    assert a["summary"]["npv"]["p50"] == b["summary"]["npv"]["p50"]
    c = simulate.run(base, catalog, RunConfig(n=2000, seed=8))
    assert c["summary"]["npv"]["p50"] != a["summary"]["npv"]["p50"]


def test_mean_margin_uplift_matches_expectation(base, catalog):
    # one cost lever per use case, small effects: uplift ≈ Σ p_success × ratio × E[reduction] − run opex
    ucs = [u for u in catalog if u.id in ("AX-01", "AX-03", "AX-09")]
    r = simulate.run(base, ucs, RunConfig(n=40_000, seed=1))
    ratio = {"fuel_chem": 0.035, "power": 0.075}
    expected = 0.0
    run_opex = 0.0
    for u in ucs:
        for lv in u.levers:
            expected += u.p_success * ratio[lv.target.split(":")[1]] * lv.effect.mean
        run_opex += u.p_success * u.run_opex_ratio * u.capex.mean
    expected_pp = (expected - run_opex / base.revenue) * 100
    # AX-03 and AX-09 compound on the same line, so allow a small interaction term
    assert r["summary"]["margin_uplift_pp"]["mean"] == pytest.approx(expected_pp, abs=0.01)


def test_capex_without_benefit_has_negative_npv(base):
    dud = UseCase(id="Z", name="z", process="p", levers=(), capex=Tri(100, 100, 100))
    r = simulate.run(base, [dud], RunConfig(n=200, seed=3))
    assert r["summary"]["npv"]["p50"] < 0
    assert r["prob"]["npv_positive"] == 0.0


def test_market_variance_is_separate(base, catalog):
    plain = simulate.run(base, catalog, RunConfig(n=3000, seed=42))
    market = simulate.run(base, catalog, RunConfig(n=3000, seed=42, market=MarketVariance()))
    # AX draws come first, so the operational uplift is identical; only valuation spread widens
    assert plain["summary"]["margin_uplift_pp"]["p50"] == pytest.approx(
        market["summary"]["margin_uplift_pp"]["p50"], rel=1e-12)
    assert market["summary"]["pbr_runrate"]["sd"] > plain["summary"]["pbr_runrate"]["sd"]


def test_bridge_sums_to_plan(base, catalog):
    lev = ScenarioLevers(nonop_sold=2000, wacc_bp=-25, margin_shift=-0.004)
    r = simulate.run(base, catalog, RunConfig(n=500, seed=2), lev)
    total = sum(row["delta"] for row in r["bridge"])
    assert r["base"]["equity"] + total == pytest.approx(r["plan"]["equity"], rel=1e-9)


def test_valuation_helpers():
    assert pbr_identity(0.10, 0.09, 0.02) == pytest.approx(8 / 7)
    ev, ic, nopat, wacc = 80.0, 100.0, 6.0, 0.08
    roic = implied_roic(ev, ic, wacc, 0.02)
    assert ic * (roic - 0.02) / (wacc - 0.02) == pytest.approx(ev)
    g = implied_growth(ev, nopat, ic, wacc)
    assert nopat * (1 - g / (nopat / ic)) / (wacc - g) == pytest.approx(ev)
    # ROE equal to COE leaves value at book
    assert rim_value(100.0, [0.09] * 5, 0.09, 0.02) == pytest.approx(100.0)
    assert not math.isnan(rim_value(100.0, [0.12] * 5, 0.09, 0.02))
