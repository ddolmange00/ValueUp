import json
from pathlib import Path

import pytest

from valueup.engine.rim import apply_ops, chain, data_of, defaults, implied_roe, load_pack, value

ROOT = Path(__file__).resolve().parents[2]
PACK = load_pack(ROOT / "contracts/kz-agm-pack.json")
VEC = json.loads((ROOT / "contracts/kz-agm-vectors.json").read_text(encoding="utf-8"))
D = data_of(PACK)
DEF = defaults(PACK)


def test_implied_roe():
    assert implied_roe(D) == pytest.approx(VEC["impliedROE"], rel=1e-12)


@pytest.mark.parametrize("vec", VEC["vectors"], ids=[v["name"] for v in VEC["vectors"]])
def test_vectors(vec):
    r = value({**DEF, **vec["set"]}, D)
    assert r["perShare"] == pytest.approx(vec["expected"]["perShare"], abs=1e-4)
    assert r["ROE"] == pytest.approx(vec["expected"]["ROE"], rel=1e-10)


@pytest.mark.parametrize("rv", VEC["risks"], ids=[r["name"] for r in VEC["risks"]])
def test_risks(rv):
    rk = PACK["risks"][rv["index"]]
    assert value(apply_ops(DEF, rk["ops"], D), D)["perShare"] == pytest.approx(rv["apply"], abs=1e-4)
    assert value(apply_ops(DEF, rk["mitOps"], D), D)["perShare"] == pytest.approx(rv["mit"], abs=1e-4)


def test_chain_gov():
    keys = [r["k"] for r in VEC["chain_gov"]["rows"]]
    steps = [s for s in PACK["steps"] if s["k"] in keys]
    c = chain({**DEF, "pfk": 0}, {**DEF, **VEC["chain_gov"]["to"]}, steps, D)
    assert c["final"]["perShare"] == pytest.approx(VEC["chain_gov"]["final"], abs=1e-4)
    for got, exp in zip(c["rows"], VEC["chain_gov"]["rows"]):
        assert got["k"] == exp["k"]
        assert got["dps"] == pytest.approx(exp["dps"], abs=1e-4)


def test_new_levers_default_to_zero_effect():
    base = value(DEF, D)
    assert base["bat"]["dV"] == pytest.approx(0, abs=1e-9)
    assert base["rampV"] == pytest.approx(0, abs=1e-9)


def test_battery_breakeven_and_exit():
    r = value(DEF, D)["r"]
    util0 = D["BATREV"] / D["BATCAP"]
    fixed = D["BATCAP"] * util0 * D["BATM"] / 100 - D["BATOP"]
    b = value({**DEF, "batU": 15}, D)["bat"]
    assert b["fixed"] == pytest.approx(fixed)
    assert b["beUtil"] == pytest.approx(fixed / (D["BATCAP"] * D["BATM"] / 100))
    assert b["opF"] == pytest.approx(D["BATCAP"] * (util0 + 0.15) * D["BATM"] / 100 - fixed)
    ex = value({**DEF, "batExit": 1, "batSalv": 40}, D)["bat"]
    econ, t = D["BATECON"] / 100, D["TAX"] / 100
    assert ex["dV"] == pytest.approx(econ * (D["BATIC"] * 0.4 - D["BATCLOSE"]) - econ * D["BATOP"] * (1 - t) / r)


def test_silver_recovery_matches_hand_calc():
    d_ni = value({**DEF, "axAg": 0.1}, D)["NI"] - value(DEF, D)["NI"]
    pre_tax = 2500 * 0.001 * 32150.7466 * DEF["ag"] * D["FX0"] / 1e8
    assert pre_tax == pytest.approx(74.2, abs=0.1)
    assert d_ni == pytest.approx(pre_tax * (1 - D["TAX"] / 100))


def test_rampup_onsan():
    r = value(DEF, D)["r"]
    got = value({**DEF, "ruOn": 6}, D)["rampV"]
    assert got == pytest.approx(6 * D["RUON"] / 12 * D["RUGAP"] / 100 * (1 - D["TAX"] / 100) / (1 + r))
