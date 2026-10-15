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
    steps = [s for s in PACK["steps"] if s["k"] != "pp"]
    c = chain({**DEF, "pfk": 0}, {**DEF, **VEC["chain_gov"]["to"]}, steps, D)
    assert c["final"]["perShare"] == pytest.approx(VEC["chain_gov"]["final"], abs=1e-4)
    for got, exp in zip(c["rows"], VEC["chain_gov"]["rows"]):
        assert got["k"] == exp["k"]
        assert got["dps"] == pytest.approx(exp["dps"], abs=1e-4)
