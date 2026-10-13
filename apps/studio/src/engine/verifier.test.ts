import { describe, expect, it } from 'vitest'
import { extractNumbers, verifySentence, type Fact } from './verifier'

// Same cases as services/tests/test_verifier.py
const FACTS: Record<string, Fact[]> = {
  'R-0417': [
    { ref: 'R-0417', value: 0.855, unit: 'multiple' },
    { ref: 'R-0417', value: 8630.9, unit: 'krw_eok' },
    { ref: 'R-0417', value: 0.35, unit: 'ratio' },
  ],
  'S-0012': [
    { ref: 'S-0012', value: 0.0629, unit: 'ratio' },
    { ref: 'S-0012', value: 0.078, unit: 'ratio' },
    { ref: 'S-0012', value: 0.0151, unit: 'ratio_pp' },
  ],
  'DOC-974F77': [{ ref: 'DOC-974F77', value: 800, unit: 'krw_eok', grade: 'C' }],
}

describe('verifier port', () => {
  it('extracts units', () => {
    const units = extractNumbers('ROIC 6.3%, 격차 1.5%p, PBR 0.86x, 8,631억원, 1조 2,000억원, KRW 80 billion, $85mn, 40bp').map((m) => [m.unit, m.value])
    expect(units).toContainEqual(['pct', 6.3])
    expect(units).toContainEqual(['pp', 1.5])
    expect(units).toContainEqual(['multiple', 0.86])
    expect(units).toContainEqual(['krw_eok', 8631])
    expect(units).toContainEqual(['krw_eok', 12000])
    expect(units).toContainEqual(['krw_eok', 800])
    expect(units).toContainEqual(['usd_mn', 85])
    expect(units).toContainEqual(['bp', 40])
  })
  it('ignores years and ids', () => {
    expect(extractNumbers('2025년 사업보고서 기준 [RUN-261013-0417] N=10,000')).toEqual([])
  })
  it('passes with rounding', () => {
    expect(verifySentence('현재 ROIC는 6.3%로 WACC 7.8%보다 1.5%p 낮다 [S-0012].', FACTS).code).toBe('PASS')
  })
  it('flags missing citation, mismatch, unknown ref', () => {
    expect(verifySentence('PBR은 0.86x로 오른다.', FACTS).code).toBe('NO_CITATION')
    expect(verifySentence('런레이트 PBR 중앙값은 0.90x다 [R-0417].', FACTS).code).toBe('MISMATCH')
    expect(verifySentence('가치 증분은 8,631억원이다 [R-9999].', FACTS).code).toBe('UNKNOWN_REF')
  })
  it('requires attribution for grade C', () => {
    expect(verifySentence('회사 자금 800억원이 같은 회사들에 투자됐다 [DOC-974F77].', FACTS).code).toBe('ATTRIBUTION')
    expect(verifySentence('성명서는 회사 자금 800억원이 같은 회사들에 투자됐다고 주장한다 [DOC-974F77].', FACTS).ok).toBe(true)
  })
  it('reads Korean dollar notation and compares magnitudes', () => {
    expect(extractNumbers('8,500만 달러, 1.5억 달러').map((m) => [m.unit, m.value])).toEqual([
      ['usd_mn', 85],
      ['usd_mn', 150],
    ])
    expect(verifySentence('격차는 1.5%p다 [F-1].', { 'F-1': [{ ref: 'F-1', value: -0.015, unit: 'ratio_pp' }] }).ok).toBe(true)
  })
  it('accepts more attribution forms', () => {
    expect(verifySentence('성명서는 회사 자금 800억원이 투자됐다고 밝힌다 [DOC-974F77].', FACTS).ok).toBe(true)
  })
})
