from dataclasses import dataclass, field

import pytest

from valueup.adapters.stockbot import apply, from_deep_financials, from_price, ttm_operating_income
from valueup.engine.rim import data_of, load_pack
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


@dataclass
class Deep:  # shape of stockbot DeepFinancials
    latest_receipt_no: str = "20260814000123"
    latest_period_label: str = "2026 반기"
    statement_scope: str = "CFS"
    ttm_method: str = "ytd+fy-prior_ytd"
    controlling_equity: float | None = 11_500_000_000_000
    ttm_net_income_controlling: float | None = 1_020_000_000_000
    ttm_revenue: float | None = None


@dataclass
class Acc:
    account_id: str
    current_accumulated_amount: float | None
    statement_division: str = "IS"
    account_detail: str | None = None
    current_amount: float | None = None


@dataclass
class Rep:
    receipt_no: str
    report_code: str
    accounts: tuple = field(default_factory=tuple)


@dataclass
class Snap:
    symbol: str = "010130"
    ts_iso: str = "2026-10-15T06:00:00Z"
    price: float = 1_050_000


def test_deep_maps_to_eok_and_grade_a_and_skips_missing():
    rows = {r.id: r for r in from_deep_financials(Deep())}
    assert rows["B0"].v == 115000 and rows["B0"].grade == "A"
    assert rows["NI0"].v == 10200
    assert "REV0" not in rows  # missing upstream → not guessed
    assert rows["B0"].asof == "2026-08-14"


def test_ttm_operating_income_half_year():
    op = "dart_OperatingIncomeLoss"
    latest = Rep("20260814000123", "11012", (Acc(op, 900e9),))
    fy = Rep("20260310000001", "11011", (Acc(op, 2000e9),))
    prior = Rep("20250814000001", "11012", (Acc(op, 800e9),))
    pv = ttm_operating_income(latest, fy, prior)
    assert pv.v == 21000
    assert ttm_operating_income(latest, None, prior) is None


def test_ambiguous_duplicate_lines_fail():
    op = "dart_OperatingIncomeLoss"
    rep = Rep("20261231000001", "11011", (Acc(op, 1.0), Acc(op, 2.0, statement_division="CIS")))
    with pytest.raises(ValueError):
        ttm_operating_income(rep, None, None)


def test_apply_replaces_rows_and_reports_diff():
    pack = load_pack(ROOT / "contracts/kz-agm-pack.json")
    new, diff = apply(pack, from_price(Snap(), listed_shares=20_870_000) + from_deep_financials(Deep()))
    d = data_of(new)
    assert d["PX"] == 1_050_000 and d["SH"] == 2087 and d["B0"] == 115000
    assert {x["id"] for x in diff} == {"PX", "SH", "B0", "NI0"}
    assert data_of(pack)["PX"] == 1_033_000  # original untouched
