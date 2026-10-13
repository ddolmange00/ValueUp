// TypeScript port of services/valueup/engine/value.py (browser preview only).
// Official runs come from the Python engine; contracts/engine-vectors.json keeps both in step.
import type { BaseCase } from '../domain/types'

export type Levers = Record<string, number>

export interface EvalOptions {
  extra_ic?: number
  extra_opex?: number
  extra_debt?: number
  margin_shift?: number
  wacc?: number
  g?: number
  nonop_sold?: number
}

export interface Snap {
  revenue: number
  costs: Record<string, number>
  ebit: number
  op_margin: number
  nopat: number
  nwc: number
  ic: number
  roic: number
  wacc: number
  g: number
  ev: number
  ev_ic: number
  net_debt: number
  equity: number
  book_equity: number
  pbr: number
  eva: number
}

/** Cost reductions compound multiplicatively; every other target adds up. */
export function aggregate(pairs: [string, number][]): Levers {
  const agg: Levers = {}
  for (const [target, value] of pairs) {
    if (target.startsWith('cost:')) {
      const prev = agg[target] ?? 0
      agg[target] = 1 - (1 - prev) * (1 - value)
    } else {
      agg[target] = (agg[target] ?? 0) + value
    }
  }
  return agg
}

export function evaluate(base: BaseCase, lv: Levers = {}, o: EvalOptions = {}): Snap {
  const rev0 = base.revenue
  const vol = lv['volume'] ?? 0
  const revenue = rev0 * (1 + vol) + rev0 * base.byproduct_share * (lv['byproduct'] ?? 0) + rev0 * (lv['price_premium'] ?? 0)
  const costs: Record<string, number> = {}
  let total = 0
  for (const c of base.cost_lines) {
    const amount = c.ratio * rev0 * (c.variable ? 1 + vol : 1) * (1 - (lv['cost:' + c.key] ?? 0))
    costs[c.key] = amount
    total += amount
  }
  const ebit = revenue - total - (o.extra_opex ?? 0) + (o.margin_shift ?? 0) * revenue
  const nopat = ebit * (1 - base.tax_rate)
  const days = base.dio - (lv['dio_days'] ?? 0) + base.dso - base.dpo
  const nwc = (revenue * days) / 365
  const ic = nwc + base.net_fixed_assets + (o.extra_ic ?? 0)
  const roic = nopat / ic
  const w = o.wacc ?? base.wacc
  const g = o.g ?? base.g
  const ev = (ic * (roic - g)) / (w - g)
  const nonopSold = o.nonop_sold ?? 0
  const nonop = base.non_operating_assets - nonopSold
  const net_debt = base.net_debt - nonopSold + (o.extra_debt ?? 0)
  const equity = ev + nonop * base.nonop_recognition - net_debt
  const book_equity = ic + nonop - net_debt
  return {
    revenue,
    costs,
    ebit,
    op_margin: ebit / revenue,
    nopat,
    nwc,
    ic,
    roic,
    wacc: w,
    g,
    ev,
    ev_ic: ev / ic,
    net_debt,
    equity,
    book_equity,
    pbr: equity / book_equity,
    eva: (roic - w) * ic,
  }
}
