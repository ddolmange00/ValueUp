// AGM value-up engine: residual income model on per-share value.
// Ported from prototype/value-up-engine.html; services/valueup/engine/rim.py is the Python twin.
// contracts/kz-agm-vectors.json (written from the prototype) keeps all three in step.

export type AgmState = Record<string, number>
export type AgmData = Record<string, number>

export interface AgmLever {
  id: string
  group: string
  label: string
  unit: string
  min: number
  max: number
  step: number
  def: number
  grade: 'A' | 'B' | 'C' | 'D'
  hint: string
}

export interface AgmStep {
  k: string
  name: string
  how: string
  with?: string[]
}

export type RiskOp =
  | { op: 'add' | 'min' | 'max' | 'scale' | 'set'; k: string; v: number }
  | { op: 'issue_for_overrun'; cover: number; disc: number }
  | { op: 'dilutive_issue'; pct: number; disc: number; roic_gap: number }

export interface AgmRisk {
  id: string
  name: string
  how: string
  mitHow: string
  guard: string
  ops: RiskOp[]
  mitOps: RiskOp[]
}

export interface AgmPack {
  version: string
  company: string
  target: string
  asof: string
  note: string
  data: { id: string; label: string; v: number; grade: 'A' | 'B' | 'C' | 'D'; source: string }[]
  groups: { id: string; label: string }[]
  levers: AgmLever[]
  hidden: AgmState
  presets: { id: string; label: string; set: AgmState }[]
  planKeys: { k: string; label: string }[]
  plans: Record<'co' | 'mbk', { label: string; set: AgmState }>
  steps: AgmStep[]
  risks: AgmRisk[]
}

export interface CrucibleResult {
  npv: number
  ni: number
  E: number
  carry: number
  be: number
  feePV: number
}

export interface PortfolioResult {
  dRev: number
  dOP: number
  dNI: number
  I: number
  sh0: number
  sh1: number
  dr: number
  delay: number
}

export interface BatteryResult {
  /** current utilization (fraction) */
  util0: number
  util: number
  margin: number
  fixed: number
  op0: number
  opF: number
  /** utilization at which operating profit is zero, at the scenario margin */
  beUtil: number
  vBase: number
  v: number
  dV: number
}

export interface AgmResult {
  perShare: number
  axOP: number
  ROE: number
  NI: number
  r: number
  V: number
  sh: number
  cr: CrucibleResult
  pf: PortfolioResult
  pfNpv: number
  roeT: number
  bat: BatteryResult
  rampV: number
}

export function dataOf(pack: AgmPack): AgmData {
  return Object.fromEntries(pack.data.map((x) => [x.id, x.v]))
}

export function defaults(pack: AgmPack): AgmState {
  return { ...Object.fromEntries(pack.levers.map((l) => [l.id, l.def])), ...pack.hidden }
}

const v = (s: AgmState, k: string) => s[k] ?? 0

export function crucible(s: AgmState, d: AgmData, r: number): CrucibleResult {
  const t = d.TAX / 100
  const E = d.CI * (1 + v(s, 'cover') / 100) - d.CD - d.CG
  const ni = (d.CI * v(s, 'croic')) / 100 - (d.CD * d.KD) / 100
  const niT = ni * (1 - t)
  const base = Math.max(0, d.CY - 2026) + 1
  const delay = base + v(s, 'cdelay')
  let carry = 0
  for (let y = base; y < delay; y++) carry += (((d.CD * d.KD) / 100) * (1 - t)) / Math.pow(1 + r, y)
  const pv = niT / r / Math.pow(1 + r, delay)
  const fee = ((v(s, 'tcsa') * 1e6 * d.FX0) / 1e8) * (1 - t)
  const Y = s.tcsaY || 15
  const feePV = (fee * (1 - Math.pow(1 + r, -Y))) / r
  const share = v(s, 'cshare') / 100
  const be = (((E + carry + feePV) * r * Math.pow(1 + r, delay)) / share / (1 - t) + (d.CD * d.KD) / 100) / d.CI * 100
  return { npv: share * pv - E - carry - feePV, ni: niT, E, carry, be, feePV }
}

export function portfolio(s: AgmState, d: AgmData): PortfolioResult {
  const t = d.TAX / 100
  const dRev = Math.max(0, v(s, 'pfrev') - d.HV0)
  const dOP = (dRev * v(s, 'pfm')) / 100
  const I = dRev * v(s, 'pfci')
  const hv0op = (d.HV0 * d.HVM) / 100
  const sh0 = hv0op / d.OP0
  const sh1 = (hv0op + dOP) / (d.OP0 + dOP)
  const dr = (v(s, 'pfk') * (((sh1 - sh0) * 100) / 10)) / 10000
  return { dRev, dOP, dNI: dOP * (1 - t), I, sh0, sh1, dr, delay: Math.max(1, d.PFY - 2026) }
}

/** 2차전지 소재: improve, bring in a partner, or wind down. Value relative to losses running on. */
export function battery(s: AgmState, d: AgmData, r: number): BatteryResult {
  const t = d.TAX / 100
  if (!d.BATCAP) return { util0: 0, util: 0, margin: 0, fixed: 0, op0: 0, opF: 0, beUtil: 0, vBase: 0, v: 0, dV: 0 }
  const util0 = d.BATREV / d.BATCAP
  const m0 = d.BATM / 100
  const fixed = d.BATCAP * util0 * m0 - d.BATOP
  const util = util0 + v(s, 'batU') / 100
  const margin = m0 + v(s, 'batM') / 100
  const opF = d.BATCAP * util * margin - fixed
  const econ = d.BATECON / 100
  const dly = Math.max(0, d.BATY - 2026)
  const vBase = (econ * d.BATOP * (1 - t)) / r
  let val: number
  if (v(s, 'batExit') >= 1) {
    val = econ * ((d.BATIC * v(s, 'batSalv')) / 100 - d.BATCLOSE)
  } else {
    const sell = v(s, 'batSell') / 100
    const keep = econ * (1 - sell) * ((d.BATOP * (1 - t)) / r + ((opF - d.BATOP) * (1 - t)) / r / Math.pow(1 + r, dly))
    val = keep + econ * sell * d.BATIC * (s.batPB ?? 1)
  }
  return { util0, util, margin, fixed, op0: d.BATOP, opF, beUtil: fixed / (d.BATCAP * margin), vBase, v: val, dV: val - vBase }
}

/** Shortening ramp-up: months × monthly design profit × utilization shortfall, after tax, at start-up. */
export function rampUp(s: AgmState, d: AgmData, r: number): number {
  const t = d.TAX / 100
  const gap = (d.RUGAP ?? 0) / 100
  const onsan = (((v(s, 'ruOn') * (d.RUON ?? 0)) / 12) * gap * (1 - t)) / (1 + r)
  const start = Math.max(0, d.CY - 2026) + 1 + v(s, 'cdelay')
  const cru =
    ((((v(s, 'ruCru') * ((d.CI * v(s, 'croic')) / 100)) / 12) * gap * (1 - t) * (v(s, 'cshare') / 100) * (v(s, 'cprob') / 100)) / Math.pow(1 + r, start))
  return onsan + cru
}

export const OZ_PER_TONNE = 32150.7466

export function value(s: AgmState, d: AgmData): AgmResult {
  const pf = portfolio(s, d)
  const t = d.TAX / 100
  const r = (d.COE - v(s, 'coe') / 100) / 100 - pf.dr
  const g = d.G / 100
  let B = d.B0
  let sh = d.SH * 1e4
  let NI = d.NI0
  NI += (v(s, 'ag') - d.AG0) * d.AGS * (1 - t)
  NI += (((v(s, 'zn') - d.ZN0) * d.ZNV * (d.FM / 100) * d.FX0) / 1e8) * (1 - t)
  NI += d.OP0 * (d.USD / 100) * (v(s, 'fx') / d.FX0 - 1) * (1 - t)
  NI += d.LEAKX * (v(s, 'leak') / 100) * (1 - t)
  NI += v(s, 'wc') * (d.RATE / 100) * (1 - t)
  NI += (d.PPIC ?? 0) * (v(s, 'pp') / 100) * (1 - t)
  NI += ((((d.AGCAP ?? 0) * v(s, 'axAg')) / 100) * OZ_PER_TONNE * v(s, 'ag') * d.FX0) / 1e8 * (1 - t)
  const axOn = v(s, 'axR') + v(s, 'axC') + v(s, 'axE') + v(s, 'axU') > 0
  const axOP =
    (d.MV * v(s, 'axR')) / 100 + (d.CONS * v(s, 'axC')) / 100 + (d.PWR * v(s, 'axE')) / 100 + (d.SOP * v(s, 'axU')) / 100 - (axOn ? d.AXO : 0)
  NI += axOP * (1 - t)
  if (v(s, 'nc') > 0) {
    const P = v(s, 'nc') * 0.8
    B -= v(s, 'nc')
    sh -= (P * 1e8) / d.PX
  }
  let xfer = 0
  if (v(s, 'iss') > 0) xfer += (((d.SH * 1e4 * v(s, 'iss')) / 100) * d.PX * (v(s, 'disc') / 100)) / 1e8
  if (v(s, 'issX') > 0) xfer += (((d.SH * 1e4 * v(s, 'issX')) / 100) * d.PX * (v(s, 'discX') / 100)) / 1e8
  const ROE = NI / B
  let V = B
  let Bt = B
  for (let y = 1; y <= 10; y++) {
    const ni = ROE * Bt
    V += (ni - r * Bt) / Math.pow(1 + r, y)
    Bt += ni * (1 - v(s, 'pay') / 100)
  }
  V += ((ROE - r) * Bt) / ((r - g) * Math.pow(1 + r, 10))
  V += (v(s, 'inv') * (v(s, 'roic') / 100 - r)) / r
  const cr = crucible(s, d, r)
  V += (v(s, 'cprob') / 100) * cr.npv
  const pfNpv = pf.dNI / r / Math.pow(1 + r, pf.delay) - pf.I / Math.pow(1 + r, pf.delay / 2)
  V += pfNpv
  V -= xfer
  if (axOn) V -= d.AXC
  V += (v(s, 'invX') * (v(s, 'roicX') / 100 - r)) / r
  const bat = battery(s, d, r)
  V += bat.dV
  const rampV = rampUp(s, d, r)
  V += rampV
  return { perShare: (V * 1e8) / sh, axOP, ROE, NI, r, V, sh, cr, pf, pfNpv, roeT: (NI + pf.dNI) / (B + pf.I), bat, rampV }
}

/** ROE the current price implies: P/B = 1 + (ROE − r)/(r − g). */
export function impliedRoe(d: AgmData): number {
  const r = d.COE / 100
  const g = d.G / 100
  const pbr = (d.PX * d.SH * 1e4) / 1e8 / d.B0
  return r + (pbr - 1) * (r - g)
}

export interface ChainRow {
  step: AgmStep
  dps: number
  dni: number
}

/** Apply steps one at a time from `from` to `to`; increments depend on order. */
export function chain(from: AgmState, to: AgmState, steps: AgmStep[], d: AgmData): { base: AgmResult; final: AgmResult; rows: ChainRow[] } {
  let cur = { ...from }
  const base = value(cur, d)
  let prev = base
  const rows: ChainRow[] = []
  for (const st of steps) {
    const nx = { ...cur, [st.k]: to[st.k] }
    for (const w of st.with ?? []) nx[w] = to[w]
    const val = value(nx, d)
    rows.push({ step: st, dps: val.perShare - prev.perShare, dni: val.NI - prev.NI })
    cur = nx
    prev = val
  }
  return { base, final: prev, rows }
}

/** New shares (% of current) needed to fund a Crucible overrun at a discount. */
export function issueForOverrun(d: AgmData, coverPct: number, discPct: number): number {
  const A = (d.CI * coverPct) / 100
  const n = (A * 1e8) / (d.PX * (1 - discPct / 100))
  return (n / (d.SH * 1e4)) * 100
}

export function applyOps(s: AgmState, ops: RiskOp[], d: AgmData): AgmState {
  const o = { ...s }
  for (const op of ops) {
    switch (op.op) {
      case 'add':
        o[op.k] = v(o, op.k) + op.v
        break
      case 'min':
        o[op.k] = Math.min(v(o, op.k), op.v)
        break
      case 'max':
        o[op.k] = Math.max(v(o, op.k), op.v)
        break
      case 'scale':
        o[op.k] = Math.round(v(o, op.k) * op.v)
        break
      case 'set':
        o[op.k] = op.v
        break
      case 'issue_for_overrun':
        o.issX = v(o, 'issX') + issueForOverrun(d, op.cover, op.disc)
        o.discX = op.disc
        break
      case 'dilutive_issue': {
        const proceeds = (d.SH * 1e4 * (op.pct / 100) * d.PX * (1 - op.disc / 100)) / 1e8
        o.iss = v(o, 'iss') + op.pct
        o.disc = op.disc
        o.invX = v(o, 'invX') + proceeds
        o.roicX = d.COE + op.roic_gap
        break
      }
    }
  }
  return o
}

/** Value moved from existing to new shareholders by discounted issuance (원). */
export function transferOf(base: AgmState, sc: AgmState, d: AgmData): number {
  const a = ((d.SH * 1e4 * Math.max(0, v(sc, 'iss') - v(base, 'iss'))) / 100) * d.PX * (v(sc, 'disc') / 100)
  const b = ((d.SH * 1e4 * Math.max(0, v(sc, 'issX') - v(base, 'issX'))) / 100) * d.PX * (v(sc, 'discX') / 100)
  return a + b
}

export function planState(state: AgmState, pack: AgmPack, plan: 'co' | 'mbk', override?: AgmState): AgmState {
  const s = { ...state }
  const p = override ?? pack.plans[plan].set
  for (const { k } of pack.planKeys) s[k] = p[k]
  return s
}

/** Per-share change from setting `set` on top of `state` (one lever group alone). */
export function sensitivity(state: AgmState, set: AgmState, d: AgmData): number {
  return value({ ...state, ...set }, d).perShare - value(state, d).perShare
}
