import { describe, expect, it } from 'vitest'
import packJson from '../data/contracts/kz-agm-pack.json'
import vectors from '../data/contracts/kz-agm-vectors.json'
import { applyOps, chain, dataOf, defaults, impliedRoe, value, type AgmPack, type AgmState } from './rim'

// Reference numbers come from the prototype HTML itself (prototype/extract-vectors.mjs).
const pack = packJson as unknown as AgmPack
const d = dataOf(pack)
const def = defaults(pack)
const st = (set: AgmState) => ({ ...def, ...set })

describe('rim engine matches the prototype', () => {
  it('implied ROE', () => expect(impliedRoe(d)).toBeCloseTo(vectors.impliedROE, 10))
  for (const v of vectors.vectors) {
    it(v.name, () => {
      const r = value(st(v.set as AgmState), d)
      expect(r.perShare).toBeCloseTo(v.expected.perShare, 4)
      expect(r.ROE).toBeCloseTo(v.expected.ROE, 10)
      expect(r.r).toBeCloseTo(v.expected.r, 10)
    })
  }
  for (const rv of vectors.risks) {
    it(`risk ${rv.name}`, () => {
      const rk = pack.risks[rv.index]
      expect(value(applyOps(def, rk.ops, d), d).perShare).toBeCloseTo(rv.apply, 4)
      expect(value(applyOps(def, rk.mitOps, d), d).perShare).toBeCloseTo(rv.mit, 4)
    })
  }
  it('chain (governance preset) keeps per-step increments', () => {
    const keys = vectors.chain_gov.rows.map((r) => r.k)
    const steps = pack.steps.filter((s) => keys.includes(s.k))
    const c = chain(st({ pfk: 0 }), st(vectors.chain_gov.to as AgmState), steps, d)
    expect(c.final.perShare).toBeCloseTo(vectors.chain_gov.final, 4)
    vectors.chain_gov.rows.forEach((row, i) => {
      expect(c.rows[i].step.k).toBe(row.k)
      expect(c.rows[i].dps).toBeCloseTo(row.dps, 4)
    })
  })
})

describe('levers added after the prototype', () => {
  it('Pedalpoint ROIC +7.4%p adds IC × ΔROIC × (1 − t) to earnings', () => {
    const r0 = value(def, d)
    const r1 = value(st({ pp: 7.4 }), d)
    expect(r1.NI - r0.NI).toBeCloseTo(d.PPIC * 0.074 * (1 - d.TAX / 100), 6)
    expect(r1.perShare).toBeGreaterThan(r0.perShare)
  })
})

describe('2차전지 · 공정 AI levers (kz-agm-0.2)', () => {
  it('default levers leave value unchanged', () => {
    const r = value(def, d)
    expect(r.bat.dV).toBeCloseTo(0, 9)
    expect(r.rampV).toBeCloseTo(0, 9)
  })
  it('silver recovery +0.1%p ≈ 74억 pre-tax', () => {
    const dNI = value(st({ axAg: 0.1 }), d).NI - value(def, d).NI
    expect(dNI / (1 - d.TAX / 100)).toBeCloseTo(74.2, 0)
  })
  it('battery break-even utilization from fixed cost', () => {
    const b = value(st({ batU: 15 }), d).bat
    const util0 = d.BATREV / d.BATCAP
    const fixed = d.BATCAP * util0 * (d.BATM / 100) - d.BATOP
    expect(b.beUtil).toBeCloseTo(fixed / (d.BATCAP * (d.BATM / 100)), 10)
    expect(b.dV).toBeGreaterThan(0)
  })
  it('ramp-up value scales with months', () => {
    const a = value(st({ ruOn: 3 }), d).rampV
    const b = value(st({ ruOn: 6 }), d).rampV
    expect(b).toBeCloseTo(2 * a, 8)
  })
})
