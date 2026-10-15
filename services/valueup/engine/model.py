"""Inputs of the value engine.

Units: money in 억원 (KRW 100 million), rates as fractions, days as days.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass(frozen=True)
class CostLine:
    key: str
    label: str
    ratio: float  # share of base-year revenue
    variable: bool  # scales with volume


@dataclass(frozen=True)
class BaseCase:
    id: str
    name: str
    year: int
    revenue: float
    byproduct_share: float
    cost_lines: tuple[CostLine, ...]
    tax_rate: float
    dio: float
    dso: float
    dpo: float
    net_fixed_assets: float
    net_debt: float
    non_operating_assets: float
    nonop_recognition: float  # share of book value of non-operating assets the valuation credits
    wacc: float
    g: float
    shares_mn: float
    market_cap: float

    @property
    def op_margin(self) -> float:
        return 1.0 - sum(c.ratio for c in self.cost_lines)

    @staticmethod
    def from_dict(d: dict[str, Any]) -> "BaseCase":
        lines = tuple(CostLine(**c) for c in d["cost_lines"])
        rest = {k: v for k, v in d.items() if k != "cost_lines"}
        return BaseCase(cost_lines=lines, **rest)


@dataclass(frozen=True)
class Tri:
    lo: float
    mode: float
    hi: float

    def __post_init__(self) -> None:
        if not (self.lo <= self.mode <= self.hi):
            raise ValueError(f"triangular bounds out of order: {self}")

    @property
    def mean(self) -> float:
        return (self.lo + self.mode + self.hi) / 3.0

    @staticmethod
    def of(v: list[float] | tuple[float, float, float]) -> "Tri":
        return Tri(float(v[0]), float(v[1]), float(v[2]))


# Lever targets understood by value.evaluate
TARGETS = ("volume", "byproduct", "price_premium", "dio_days")  # plus "cost:<key>"


@dataclass(frozen=True)
class Lever:
    target: str
    effect: Tri


@dataclass(frozen=True)
class UseCase:
    id: str
    name: str
    process: str
    levers: tuple[Lever, ...]
    capex: Tri
    one_off_opex_ratio: float = 0.3
    run_opex_ratio: float = 0.08
    lag_years: int = 1
    ramp_years: int = 2
    disruption: float = 0.1
    p_success: float = 0.8
    grade: str = "D"
    extra: dict[str, Any] = field(default_factory=dict, compare=False, hash=False)

    @staticmethod
    def from_dict(d: dict[str, Any]) -> "UseCase":
        levers = tuple(Lever(l["target"], Tri.of(l["effect"])) for l in d["levers"])
        keys = ("one_off_opex_ratio", "run_opex_ratio", "lag_years", "ramp_years", "disruption", "p_success", "grade")
        known = {k: d[k] for k in keys if k in d}
        extra = {k: v for k, v in d.items() if k not in keys and k not in ("id", "name", "process", "levers", "capex")}
        return UseCase(id=d["id"], name=d["name"], process=d["process"], levers=levers,
                       capex=Tri.of(d["capex"]), extra=extra, **known)


@dataclass(frozen=True)
class ScenarioLevers:
    """Non-AX levers: capital allocation and cost of capital."""

    nonop_sold: float = 0.0  # 억원 of non-operating assets converted to cash and used to cut net debt
    wacc_bp: float = 0.0  # change in WACC in basis points (negative = lower risk premium)
    margin_shift: float = 0.0  # market condition held fixed in the scenario (e.g. -0.008 = weak TC / prices)


@dataclass(frozen=True)
class MarketVariance:
    margin_sd: float = 0.006  # sd of metal-price / TC driven margin shift
    wacc_sd: float = 0.004
    g_sd: float = 0.003


@dataclass(frozen=True)
class RunConfig:
    n: int = 10_000
    seed: int = 42
    years: int = 10
    market: MarketVariance | None = None
    hist_bins: int = 48
