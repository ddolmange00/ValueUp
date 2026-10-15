"""stockbot-v3 → company pack adapter.

stockbot-v3 already collects OpenDART filings and KIS quotes. This module maps its outputs onto
``contracts/*-agm-pack.json`` data rows (value · grade · source · as-of) without copying its code.

The mapping functions are duck-typed on stockbot's dataclasses (``DeepFinancials``,
``DartFinancialReport``, ``PriceSnapshot``) so tests run on fakes and this package never needs
stockbot installed. :func:`collect_live` imports stockbot lazily for real runs; API keys stay in
stockbot's own env file and are never written here.

Amounts from DART are in KRW; the pack uses 억원 (1e8 KRW) and 만주 (1e4 shares).
"""
from __future__ import annotations

import copy
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Iterable, Protocol

EOK = 1e8
OPERATING_INCOME_ID = "dart_OperatingIncomeLoss"  # DART standard code (see stockbot dart_company_fundamentals)


@dataclass(frozen=True)
class PackValue:
    id: str
    v: float
    grade: str
    source: str
    asof: str


class _Account(Protocol):
    account_id: str
    account_detail: str | None
    statement_division: str
    current_amount: float | None
    current_accumulated_amount: float | None


def _receipt_date(receipt_no: str) -> str:
    head = (receipt_no or "")[:8]
    return f"{head[:4]}-{head[4:6]}-{head[6:]}" if len(head) == 8 and head.isdigit() else ""


def from_deep_financials(deep: Any) -> list[PackValue]:
    """Map stockbot ``DeepFinancials`` (TTM income, latest balances) to pack rows.

    Missing values are skipped, never guessed; ``deep.blank_reasons`` explains why upstream.
    """
    src = f"OpenDART 접수번호 {deep.latest_receipt_no} · {deep.latest_period_label} · {deep.statement_scope} · {deep.ttm_method or '잔액'}"
    asof = _receipt_date(deep.latest_receipt_no)
    rows: list[PackValue] = []
    pairs = (
        ("B0", deep.controlling_equity, "지배주주 자기자본(최신 보고서 잔액)"),
        ("NI0", deep.ttm_net_income_controlling, "지배주주 순이익 TTM"),
        ("REV0", deep.ttm_revenue, "매출 TTM"),
    )
    for pid, amount, what in pairs:
        if amount is None:
            continue
        rows.append(PackValue(pid, round(amount / EOK), "A", f"{what} · {src}", asof))
    return rows


def _accumulated(report: Any, account_id: str) -> float | None:
    """Year-to-date amount of one income-statement line (IS or CIS), duplicates must agree."""
    vals = set()
    for a in report.accounts:
        if a.account_id != account_id or a.account_detail not in (None, "-"):
            continue
        if a.statement_division not in ("IS", "CIS"):
            continue
        v = a.current_accumulated_amount if a.current_accumulated_amount is not None else a.current_amount
        if v is not None:
            vals.add(v)
    if len(vals) > 1:
        raise ValueError(f"ambiguous {account_id}: {sorted(vals)}")
    return next(iter(vals), None)


def ttm_operating_income(latest: Any, prior_annual: Any | None, prior_same_period: Any | None) -> PackValue | None:
    """TTM operating income = latest YTD + prior fiscal year − prior same-period YTD.

    When ``latest`` is itself an annual report (code 11011) the YTD is the full year.
    Returns ``None`` instead of estimating when any leg is missing.
    """
    cur = _accumulated(latest, OPERATING_INCOME_ID)
    if cur is None:
        return None
    if latest.report_code == "11011":
        ttm, how = cur, "사업보고서 연간"
    else:
        if prior_annual is None or prior_same_period is None:
            return None
        fy = _accumulated(prior_annual, OPERATING_INCOME_ID)
        ytd = _accumulated(prior_same_period, OPERATING_INCOME_ID)
        if fy is None or ytd is None:
            return None
        ttm, how = cur + fy - ytd, "누적 + 직전 연간 − 전년 동기 누적"
    return PackValue("OP0", round(ttm / EOK), "A", f"영업이익 TTM ({how}) · OpenDART 접수번호 {latest.receipt_no}", _receipt_date(latest.receipt_no))


def from_price(snapshot: Any, listed_shares: float | None = None) -> list[PackValue]:
    """KIS ``PriceSnapshot`` (+ ``lstn_stcn`` listed common shares) → PX, SH."""
    asof = (snapshot.ts_iso or "")[:10]
    rows = [PackValue("PX", round(snapshot.price), "A", f"KIS 현재가 {snapshot.symbol} · {snapshot.ts_iso}", asof)]
    if listed_shares:
        rows.append(PackValue("SH", round(listed_shares / 1e4), "A", "KIS 상장주식수(보통주, lstn_stcn)", asof))
    return rows


def apply(pack: dict[str, Any], values: Iterable[PackValue]) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Return a new pack with rows replaced, plus a diff (old → new) for the audit trail."""
    out = copy.deepcopy(pack)
    by_id = {row["id"]: row for row in out["data"]}
    diff: list[dict[str, Any]] = []
    for pv in values:
        row = by_id.get(pv.id)
        if row is None:
            continue
        diff.append({"id": pv.id, "old": row["v"], "new": pv.v, "old_grade": row["grade"], "source": pv.source, "asof": pv.asof})
        row.update(v=pv.v, grade=pv.grade, source=pv.source, asof=pv.asof)
    return out, diff


def collect_live(*, stockbot_root: str | Path, env_file: str | Path, symbol: str, as_of_yyyymmdd: str,
                 cache_dir: str | Path, call_cap: int = 40) -> list[PackValue]:  # pragma: no cover - network
    """Run stockbot's own DART collector for one symbol and map the result.

    Needs ``DART_API_KEY`` in stockbot's env file. Imports stockbot lazily so this package has no
    hard dependency on it.
    """
    root = str(Path(stockbot_root).resolve())
    if root not in sys.path:
        sys.path.insert(0, root)
    import httpx  # noqa: PLC0415
    from trade.observe.providers.dart_client import load_dart_corp_code_map  # noqa: PLC0415
    from trade.observe.providers.dart_deep_financials import DartDeepFinancialCollector  # noqa: PLC0415
    from trade.shared.utils.env_loader import load_env  # noqa: PLC0415

    api_key = load_env(env_file).require("DART_API_KEY")
    cache = Path(cache_dir)
    cache.mkdir(parents=True, exist_ok=True)
    with httpx.Client(timeout=30) as http:
        def get_bytes(url: str, params: dict[str, str]) -> bytes:
            r = http.get(url, params=params)
            r.raise_for_status()
            return r.content

        def get_json(url: str, params: dict[str, str]) -> dict[str, Any]:
            r = http.get(url, params=params)
            r.raise_for_status()
            return r.json()

        corp_map = load_dart_corp_code_map(get_bytes, api_key, cache / "corp_codes.json", as_of_yyyymmdd)
        corp_code = corp_map[symbol]
        collector = DartDeepFinancialCollector(api_key=api_key, get_json=get_json, cache_dir=cache,
                                               as_of_yyyymmdd=as_of_yyyymmdd, call_cap=call_cap)
        return from_deep_financials(collector.collect(symbol, corp_code))
