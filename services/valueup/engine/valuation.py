"""Valuation helpers used by the diagnostics module."""

from __future__ import annotations

from dataclasses import dataclass


def pbr_identity(roe: float, coe: float, g: float) -> float:
    """Steady-state P/B = (ROE − g) / (COE − g)."""
    return (roe - g) / (coe - g)


def implied_roic(ev: float, ic: float, wacc: float, g: float) -> float:
    """ROIC the market price implies, from EV = IC (ROIC − g)/(WACC − g)."""
    return g + (ev / ic) * (wacc - g)


def implied_growth(ev: float, nopat: float, ic: float, wacc: float) -> float:
    """Perpetual growth the market price implies at the current ROIC.

    EV = NOPAT (1 − g/ROIC) / (WACC − g), ROIC = NOPAT/IC  ⇒  g = (NOPAT − EV·WACC) / (IC − EV)
    """
    if abs(ic - ev) < 1e-9:
        raise ValueError("EV equals IC: growth is undetermined")
    return (nopat - ev * wacc) / (ic - ev)


def capm(rf: float, beta: float, erp: float, extra: float = 0.0) -> float:
    return rf + beta * erp + extra


def wacc(coe: float, kd_pre_tax: float, tax: float, debt_weight: float) -> float:
    return (1 - debt_weight) * coe + debt_weight * kd_pre_tax * (1 - tax)


@dataclass(frozen=True)
class DuPont5:
    tax_burden: float  # NI / EBT
    interest_burden: float  # EBT / EBIT
    ebit_margin: float  # EBIT / revenue
    asset_turnover: float  # revenue / avg assets
    leverage: float  # avg assets / avg equity

    @property
    def roe(self) -> float:
        return self.tax_burden * self.interest_burden * self.ebit_margin * self.asset_turnover * self.leverage


def dupont5(ni: float, ebt: float, ebit: float, revenue: float, avg_assets: float, avg_equity: float) -> DuPont5:
    return DuPont5(ni / ebt, ebt / ebit, ebit / revenue, revenue / avg_assets, avg_assets / avg_equity)


def rim_value(book0: float, roe: list[float], coe: float, g_terminal: float) -> float:
    """Residual income value with full payout of residual growth beyond the explicit horizon."""
    value = book0
    book = book0
    disc = 1.0
    ri = 0.0
    for r in roe:
        disc /= 1 + coe
        ri = (r - coe) * book
        value += ri * disc
        book *= 1 + g_terminal
    value += ri * (1 + g_terminal) / (coe - g_terminal) * disc
    return value


def dcf_fcff(fcff: list[float], wacc_rate: float, g_terminal: float) -> float:
    pv = 0.0
    for t, cf in enumerate(fcff, start=1):
        pv += cf / (1 + wacc_rate) ** t
    tv = fcff[-1] * (1 + g_terminal) / (wacc_rate - g_terminal)
    return pv + tv / (1 + wacc_rate) ** len(fcff)
