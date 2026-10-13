// Browser preview of services/valueup/engine/simulate.py.
// Same model; a seeded mulberry32 stream replaces numpy's PCG64, so draws differ while
// distributions agree. Use the Python run for anything that goes into a report.
import type { BaseCase, UseCaseDef } from '../domain/types'
import { aggregate, evaluate } from './value'

export interface ScenarioLevers {
  nonop_sold: number
  wacc_bp: number
  margin_shift: number
}

export interface MarketVariance {
  margin_sd: number
  wacc_sd: number
  g_sd: number
}

export const DEFAULT_MARKET: MarketVariance = { margin_sd: 0.006, wacc_sd: 0.004, g_sd: 0.003 }

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function triangular(u: number, lo: number, mode: number, hi: number): number {
  if (hi <= lo) return mode
  const c = (mode - lo) / (hi - lo)
  return u < c ? lo + Math.sqrt(u * (hi - lo) * (mode - lo)) : hi - Math.sqrt((1 - u) * (hi - lo) * (hi - mode))
}

function normal(rng: () => number): number {
  let u = 0
  let v = 0
  while (u === 0) u = rng()
  while (v === 0) v = rng()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

export function phase(uc: UseCaseDef, t: number): number {
  if (t < uc.lag_years - 1) return 0
  if (t === uc.lag_years - 1) return -uc.disruption
  return Math.min(1, (t - uc.lag_years + 1) / uc.ramp_years)
}

interface Draw {
  succ: number[]
  capex: number[]
  levers: [string, number][][]
  margin: number
  wacc: number
  waccBase: number
  g: number
}

export interface DrawResult {
  pbr: number
  roic: number
  equityRunrate: number
  npv: number
  dEquityPv: number
  marginUplift: number
  roicPath: number[]
  fcf: number[]
}

export function evaluateDraw(base: BaseCase, ucs: UseCaseDef[], d: Draw, lev: ScenarioLevers, years: number): DrawResult {
  const pairs: [string, number][] = []
  let extraIc = 0
  let extraDebt = 0
  let extraOpex = 0
  ucs.forEach((uc, i) => {
    for (const [target, v] of d.levers[i]) pairs.push([target, v * d.succ[i]])
    extraIc += d.capex[i] * d.succ[i]
    extraDebt += d.capex[i] * (1 + uc.one_off_opex_ratio)
    extraOpex += d.capex[i] * uc.run_opex_ratio * d.succ[i]
  })
  const ax = evaluate(base, aggregate(pairs), {
    extra_ic: extraIc,
    extra_opex: extraOpex,
    extra_debt: extraDebt,
    margin_shift: d.margin,
    wacc: d.wacc,
    g: d.g,
    nonop_sold: lev.nonop_sold,
  })
  const b = evaluate(base, {}, { margin_shift: d.margin, wacc: d.waccBase, g: d.g })
  const nonax = evaluate(base, {}, { margin_shift: d.margin, wacc: d.wacc, g: d.g, nonop_sold: lev.nonop_sold })

  const roicPath: number[] = []
  const fcf: number[] = []
  let prevNwc = 0
  let dNopat = 0
  for (let t = 0; t < years; t++) {
    const pt: [string, number][] = []
    let icT = 0
    let opexT = 0
    let spentT = 0
    ucs.forEach((uc, i) => {
      const impl = Math.max(1, uc.lag_years)
      const share = t < uc.lag_years ? 1 / impl : 0
      spentT += d.capex[i] * share
      opexT += d.capex[i] * uc.one_off_opex_ratio * share
      const built = d.capex[i] * Math.min(1, (t + 1) / impl)
      icT += t < uc.lag_years ? built : built * d.succ[i]
      if (t >= uc.lag_years) opexT += d.capex[i] * uc.run_opex_ratio * d.succ[i]
      const f = phase(uc, t)
      if (f !== 0) for (const [target, v] of d.levers[i]) pt.push([target, v * (f > 0 ? d.succ[i] : 1) * f])
    })
    const s = evaluate(base, aggregate(pt), { extra_ic: icT, extra_opex: opexT, margin_shift: d.margin, wacc: d.wacc, g: d.g })
    roicPath.push(s.roic)
    dNopat = s.nopat - b.nopat
    const nwcDiff = s.nwc - b.nwc
    fcf.push(dNopat - spentT - (nwcDiff - prevNwc))
    prevNwc = nwcDiff
  }
  let npv = 0
  fcf.forEach((cf, t) => (npv += cf / Math.pow(1 + d.wacc, t + 1)))
  const ronic = Math.max(ax.roic, d.g + 0.01)
  npv += ((dNopat * (1 + d.g) * (1 - d.g / ronic)) / (d.wacc - d.g)) * Math.pow(1 + d.wacc, -years)

  return {
    pbr: ax.pbr,
    roic: ax.roic,
    equityRunrate: ax.equity - b.equity,
    npv,
    dEquityPv: npv + (nonax.equity - b.equity),
    marginUplift: (ax.op_margin - b.op_margin) * 100,
    roicPath,
    fcf,
  }
}

export function planDraw(base: BaseCase, ucs: UseCaseDef[], lev: ScenarioLevers): Draw {
  return {
    succ: ucs.map(() => 1),
    capex: ucs.map((u) => u.capex[1]),
    levers: ucs.map((u) => u.levers.map((l) => [l.target, l.effect[1]] as [string, number])),
    margin: lev.margin_shift,
    wacc: base.wacc + lev.wacc_bp / 1e4,
    waccBase: base.wacc,
    g: base.g,
  }
}

export interface QuickRun {
  n: number
  plan: DrawResult
  pbr: number[]
  dEquityPv: number[]
  npvPositive: number
  pbrGe1: number
  roicGtWacc: number
  fan: { year: number; p05: number; p25: number; p50: number; p75: number; p95: number }[]
  marginUpliftP50: number
}

function quantile(sorted: number[], p: number): number {
  if (!sorted.length) return NaN
  const idx = (sorted.length - 1) * p
  const lo = Math.floor(idx)
  const hi = Math.ceil(idx)
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo)
}

export function percentiles(values: number[], ps: number[]): number[] {
  const s = [...values].sort((a, b) => a - b)
  return ps.map((p) => quantile(s, p))
}

export function quickRun(
  base: BaseCase,
  ucs: UseCaseDef[],
  lev: ScenarioLevers,
  opts: { n?: number; seed?: number; years?: number; market?: MarketVariance | null } = {},
): QuickRun {
  const n = opts.n ?? 2000
  const years = opts.years ?? 10
  const rng = mulberry32(opts.seed ?? 42)
  const pbr: number[] = []
  const dEq: number[] = []
  const margin: number[] = []
  const paths: number[][] = Array.from({ length: years }, () => [])
  let npvPos = 0
  let pbr1 = 0
  let roicW = 0
  for (let k = 0; k < n; k++) {
    const d: Draw = {
      succ: ucs.map((u) => (rng() < u.p_success ? 1 : 0)),
      capex: ucs.map((u) => triangular(rng(), u.capex[0], u.capex[1], u.capex[2])),
      levers: ucs.map((u) => u.levers.map((l) => [l.target, triangular(rng(), l.effect[0], l.effect[1], l.effect[2])] as [string, number])),
      margin: lev.margin_shift,
      wacc: base.wacc + lev.wacc_bp / 1e4,
      waccBase: base.wacc,
      g: base.g,
    }
    if (opts.market) {
      const shock = normal(rng) * opts.market.wacc_sd
      d.waccBase = base.wacc + shock
      d.wacc = d.waccBase + lev.wacc_bp / 1e4
      d.g = Math.min(base.g + normal(rng) * opts.market.g_sd, Math.min(d.wacc, d.waccBase) - 0.02)
      d.margin = lev.margin_shift + normal(rng) * opts.market.margin_sd
    }
    const r = evaluateDraw(base, ucs, d, lev, years)
    pbr.push(r.pbr)
    dEq.push(r.dEquityPv)
    margin.push(r.marginUplift)
    r.roicPath.forEach((v, t) => paths[t].push(v))
    if (r.npv > 0) npvPos++
    if (r.pbr >= 1) pbr1++
    if (r.roic > d.wacc) roicW++
  }
  const fan = paths.map((col, year) => {
    const [p05, p25, p50, p75, p95] = percentiles(col, [0.05, 0.25, 0.5, 0.75, 0.95])
    return { year, p05, p25, p50, p75, p95 }
  })
  return {
    n,
    plan: evaluateDraw(base, ucs, planDraw(base, ucs, lev), lev, years),
    pbr,
    dEquityPv: dEq,
    npvPositive: npvPos / n,
    pbrGe1: pbr1 / n,
    roicGtWacc: roicW / n,
    fan,
    marginUpliftP50: percentiles(margin, [0.5])[0],
  }
}

export function histogram(values: number[], bins = 40, range?: [number, number]): { edges: number[]; counts: number[] } {
  const s = [...values].sort((a, b) => a - b)
  let lo = range ? range[0] : quantile(s, 0.005)
  let hi = range ? range[1] : quantile(s, 0.995)
  if (!(hi > lo)) {
    lo -= 1
    hi += 1
  }
  const counts = new Array(bins).fill(0)
  const w = (hi - lo) / bins
  for (const v of values) {
    const i = Math.min(bins - 1, Math.max(0, Math.floor((Math.min(hi, Math.max(lo, v)) - lo) / w)))
    counts[i]++
  }
  return { edges: Array.from({ length: bins + 1 }, (_, i) => lo + i * w), counts }
}
