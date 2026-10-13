// Facts store: every citable reference and the values it carries.
// The report and the assistant may only state numbers that appear here.
import { axCatalog, kz, s1 } from './index'
import { extractNumbers, type Fact } from '../engine/verifier'

type Store = Record<string, Fact[]>

function add(store: Store, ref: string, value: number | null | undefined, unit: string, label: string, grade = 'SYN') {
  if (value == null || !Number.isFinite(value)) return
  ;(store[ref] ??= []).push({ ref, value, unit, grade, label })
}

function runFacts(store: Store, runId: string) {
  const r = s1.runs[runId]
  const S = r.summary
  for (const p of ['p10', 'p50', 'p90'] as const) {
    add(store, runId, S.pbr_runrate[p], 'multiple', `PBR ${p}`, 'D')
    add(store, runId, S.d_equity_pv[p], 'krw_eok', `가치 증분 ${p}`, 'D')
    add(store, runId, S.npv[p], 'krw_eok', `NPV ${p}`, 'D')
    add(store, runId, (S.margin_uplift_pp[p] ?? 0) / 100, 'ratio_pp', `마진 개선 ${p}`, 'D')
    add(store, runId, S.roic_runrate[p], 'ratio', `ROIC ${p}`, 'D')
  }
  add(store, runId, 1.0, 'multiple', '확률 기준 PBR', 'D')
  add(store, runId, r.prob.pbr_ge_1, 'ratio', 'P(PBR≥1)', 'D')
  add(store, runId, r.prob.npv_positive, 'ratio', 'P(NPV>0)', 'D')
  add(store, runId, r.prob.roic_gt_wacc, 'ratio', 'P(ROIC>WACC)', 'D')
  add(store, runId, r.plan.pbr, 'multiple', '계획 PBR', 'D')
  add(store, runId, r.plan.roic, 'ratio', '계획 ROIC', 'D')
  add(store, runId, r.plan.op_margin, 'ratio', '계획 영업이익률', 'D')
  add(store, runId, r.plan.equity - r.base.equity, 'krw_eok', '계획 가치 증분(런레이트)', 'D')
  add(store, runId, r.config.margin_shift, 'ratio_pp', '시세 여건', 'D')
  add(store, runId, r.config.nonop_sold, 'krw_eok', '비영업자산 현금화', 'D')
  add(store, runId, r.config.wacc_bp, 'bp', 'WACC 변화', 'D')
  add(store, runId, r.base.pbr, 'multiple', '현재 내재 PBR', 'SYN')
}

export function buildS1Facts(): Store {
  const store: Store = {}
  for (const sc of s1.scenarios) runFacts(store, sc.run_id)
  const H = s1.history
  for (const row of [H[0], H[H.length - 1]]) {
    const ref = `FIN-${row.year}`
    add(store, ref, row.revenue, 'krw_eok', '매출')
    add(store, ref, row.op_margin, 'ratio', '영업이익률')
    add(store, ref, row.roic, 'ratio', 'ROIC')
    add(store, ref, row.wacc, 'ratio', 'WACC')
    add(store, ref, row.roic - row.wacc, 'ratio_pp', 'ROIC−WACC')
    add(store, ref, row.roe, 'ratio', 'ROE')
    add(store, ref, row.coe, 'ratio', 'COE')
    add(store, ref, row.roe - row.coe, 'ratio_pp', 'ROE−COE')
    add(store, ref, row.pbr, 'multiple', 'PBR')
    add(store, ref, row.per, 'multiple', 'PER')
    add(store, ref, row.eva, 'krw_eok', 'EVA')
    add(store, ref, row.payout, 'ratio', '총주주환원율')
    add(store, ref, row.market_cap, 'krw_eok', '시가총액')
    add(store, ref, row.book_equity, 'krw_eok', '장부 자기자본')
    add(store, ref, row.net_debt, 'krw_eok', '순차입금')
  }
  add(store, 'FIN-5Y', H.reduce((a, r) => a + r.capex, 0), 'krw_eok', '5년 설비투자')
  add(store, 'FIN-5Y', H.reduce((a, r) => a + r.nonop_invest, 0), 'krw_eok', '5년 비영업 투자')
  add(store, 'FIN-5Y', H.reduce((a, r) => a + r.dividends + r.buybacks, 0), 'krw_eok', '5년 주주환원')
  add(store, 'FIN-5Y', H.reduce((a, r) => a + r.payout, 0) / H.length, 'ratio', '5년 평균 총주주환원율')
  add(store, 'PEER-REG', s1.peers.fit.implied_pbr, 'multiple', '회귀 적정 PBR')
  add(store, 'PEER-REG', s1.peers.self.pbr, 'multiple', '시장 PBR')
  add(store, 'PEER-REG', s1.peers.self.pbr / s1.peers.fit.implied_pbr - 1, 'ratio', '괴리')
  for (const sg of s1.segments.segments) {
    add(store, 'SEG-2025', sg.ep, 'krw_eok', `${sg.label} 경제적 이익`)
    add(store, 'SEG-2025', sg.roic, 'ratio', `${sg.label} ROIC`)
  }
  add(store, 'REV-DCF', s1.valuation.reverse.implied_roic, 'ratio', '내재 ROIC')
  add(store, 'REV-DCF', s1.valuation.reverse.current_roic, 'ratio', '현재 ROIC')
  for (const m of s1.valuation.methods) add(store, 'VAL-RANGE', m.mid, 'krw_eok', `${m.label} 중앙`)
  add(store, 'VAL-RANGE', s1.valuation.market_cap, 'krw_eok', '시가총액')
  const core = ['AX-01', 'AX-03', 'AX-04', 'AX-06', 'AX-07', 'AX-09']
  add(store, 'AX-CAT', axCatalog.usecases.filter((u) => core.includes(u.id)).reduce((a, u) => a + u.capex[1], 0), 'krw_eok', '우선 과제 투자 합계', 'D')
  add(store, 'AX-CAT', axCatalog.usecases.reduce((a, u) => a + u.capex[1], 0), 'krw_eok', '전체 과제 투자 합계', 'D')
  return store
}

export function buildKzFacts(): Store {
  const store: Store = {}
  for (const c of kz.claims) {
    const grade = kz.documents.find((d) => d.id === c.doc_id)?.grade ?? 'C'
    store[c.id] = []
    for (const n of c.numbers) {
      for (const m of extractNumbers(n.replace(' percent', '%'))) store[c.id].push({ ref: c.id, value: m.value, unit: m.unit, grade, label: n })
    }
    if (!store[c.id].length) store[c.id].push({ ref: c.id, value: Number.NaN, unit: 'none', grade, label: '수치 없음' })
  }
  return store
}
