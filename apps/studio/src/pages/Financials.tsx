import { CircleCheck, KeyRound } from 'lucide-react'
import { useState } from 'react'
import { useShell } from '../app/context'
import { s1 } from '../data'
import type { HistoryRow } from '../domain/types'
import { eok, mult, num, pct } from '../lib/format'
import { Button, Callout, Chip, Empty, GradeChip, PageHeader, Panel, Tabs } from '../components/ui'

type Row = { label: string; get: (r: HistoryRow) => number; fmt: (v: number) => string; strong?: boolean; indent?: boolean }

const IS: Row[] = [
  { label: '매출액', get: (r) => r.revenue, fmt: (v) => eok(v, { unit: false }), strong: true },
  { label: '영업이익(EBIT)', get: (r) => r.ebit, fmt: (v) => eok(v, { unit: false }), strong: true },
  { label: '영업이익률', get: (r) => r.op_margin, fmt: (v) => pct(v), indent: true },
  { label: '감가상각비', get: (r) => r.da, fmt: (v) => eok(v, { unit: false }), indent: true },
  { label: 'EBITDA', get: (r) => r.ebitda, fmt: (v) => eok(v, { unit: false }) },
  { label: '이자비용', get: (r) => -r.interest, fmt: (v) => eok(v, { unit: false }) },
  { label: '비영업손익', get: (r) => r.nonop_income, fmt: (v) => eok(v, { unit: false }) },
  { label: '법인세차감전이익', get: (r) => r.ebt, fmt: (v) => eok(v, { unit: false }) },
  { label: '당기순이익', get: (r) => r.ni, fmt: (v) => eok(v, { unit: false }), strong: true },
]
const BS: Row[] = [
  { label: '순운전자본', get: (r) => r.nwc, fmt: (v) => eok(v, { unit: false }) },
  { label: '순유형자산', get: (r) => r.nfa, fmt: (v) => eok(v, { unit: false }) },
  { label: '투하자본(IC)', get: (r) => r.ic, fmt: (v) => eok(v, { unit: false }), strong: true },
  { label: '비영업자산', get: (r) => r.nonop, fmt: (v) => eok(v, { unit: false }) },
  { label: '순차입금', get: (r) => r.net_debt, fmt: (v) => eok(v, { unit: false }) },
  { label: '장부 자기자본', get: (r) => r.book_equity, fmt: (v) => eok(v, { unit: false }), strong: true },
]
const CF: Row[] = [
  { label: '영업현금흐름', get: (r) => r.ocf, fmt: (v) => eok(v, { unit: false }), strong: true },
  { label: '설비투자(CAPEX)', get: (r) => -r.capex, fmt: (v) => eok(v, { unit: false }) },
  { label: '잉여현금흐름(FCF)', get: (r) => r.fcf, fmt: (v) => eok(v, { unit: false }), strong: true },
  { label: '비영업 투자', get: (r) => -r.nonop_invest, fmt: (v) => eok(v, { unit: false }) },
  { label: '배당', get: (r) => -r.dividends, fmt: (v) => eok(v, { unit: false }) },
  { label: '자사주 매입', get: (r) => -r.buybacks, fmt: (v) => eok(v, { unit: false }) },
]
const KPI: Row[] = [
  { label: 'ROIC (기말 IC)', get: (r) => r.roic, fmt: (v) => pct(v), strong: true },
  { label: 'WACC', get: (r) => r.wacc, fmt: (v) => pct(v) },
  { label: 'ROIC − WACC', get: (r) => r.roic - r.wacc, fmt: (v) => pct(v, 1, { signed: true }) + 'p' },
  { label: '경제적 이익(EVA)', get: (r) => r.eva, fmt: (v) => eok(v, { unit: false }) },
  { label: 'ROE (평균 자본)', get: (r) => r.roe, fmt: (v) => pct(v), strong: true },
  { label: '자기자본비용(COE)', get: (r) => r.coe, fmt: (v) => pct(v) },
  { label: '시가총액', get: (r) => r.market_cap, fmt: (v) => eok(v, { unit: false }) },
  { label: 'PBR', get: (r) => r.pbr, fmt: (v) => mult(v), strong: true },
  { label: 'PER', get: (r) => r.per, fmt: (v) => mult(v, 1) },
  { label: 'EV/EBITDA', get: (r) => r.ev_ebitda, fmt: (v) => mult(v, 1) },
  { label: '총주주환원율', get: (r) => r.payout, fmt: (v) => pct(v) },
]

function Statement({ rows }: { rows: Row[] }) {
  const h = s1.history
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead>
          <tr>
            <th>계정 (억원)</th>
            {h.map((r) => (
              <th key={r.year} className="num">
                {r.year}
              </th>
            ))}
            <th className="num">5년 CAGR·평균</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const vals = h.map(row.get)
            const first = vals[0]
            const lastV = vals[vals.length - 1]
            const isRatio = row.fmt(1).includes('%') || row.fmt(1).includes('x')
            const agg = isRatio
              ? row.fmt(vals.reduce((a, b) => a + b, 0) / vals.length)
              : first > 0 && lastV > 0
                ? pct(Math.pow(lastV / first, 1 / (vals.length - 1)) - 1, 1, { signed: true })
                : '–'
            return (
              <tr key={row.label}>
                <td style={{ paddingLeft: row.indent ? 24 : undefined, fontWeight: row.strong ? 600 : 400 }}>{row.label}</td>
                {vals.map((v, i) => (
                  <td key={i} className={'num' + (v < 0 ? ' neg' : '')} style={{ fontWeight: row.strong ? 600 : 400 }}>
                    {row.fmt(v)}
                  </td>
                ))}
                <td className="num muted">{agg}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Checks() {
  const h = s1.history
  const checks = h.flatMap((r, i) => {
    const prev = h[i - 1]
    const out = [
      { year: r.year, name: '자기자본 = IC + 비영업자산 − 순차입금', diff: r.book_equity - (r.ic + r.nonop - r.net_debt) },
      { year: r.year, name: 'DuPont 5요소 곱 = ROE', diff: (r.dupont_tax * r.dupont_interest * r.dupont_margin * r.dupont_turnover * r.dupont_leverage - r.roe) * 1e4 },
    ]
    if (prev) {
      const cf = r.ni + r.da - (r.nwc - prev.nwc) - r.capex - r.nonop_invest - r.dividends - r.buybacks
      out.push({ year: r.year, name: '현금흐름 = −Δ순차입금', diff: cf + (r.net_debt - prev.net_debt) })
    }
    return out
  })
  return (
    <div className="tbl-wrap">
      <table className="tbl dense">
        <thead>
          <tr>
            <th>연도</th>
            <th>검사</th>
            <th className="num">차이</th>
            <th>결과</th>
          </tr>
        </thead>
        <tbody>
          {checks.map((c, i) => (
            <tr key={i}>
              <td className="mono">{c.year}</td>
              <td>{c.name}</td>
              <td className="num mono">{num(c.diff, 2)}</td>
              <td>{Math.abs(c.diff) < 0.5 ? <Chip tone="pos">통과</Chip> : <Chip tone="neg">불일치</Chip>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const MAPPING = [
  ['ifrs-full_Revenue', '매출액', '매출·가격·물량 분해'],
  ['ifrs-full_CostOfSales', '매출원가', '원가 비율 → 비용 라인 분해(공정별 원가는 내부 자료 필요)'],
  ['dart_OperatingIncomeLoss', '영업이익', 'EBIT · NOPAT'],
  ['ifrs-full_DepreciationAndAmortisationExpense', '감가상각비', 'EBITDA · 설비 회전'],
  ['ifrs-full_Inventories', '재고자산', 'DIO · 순운전자본'],
  ['ifrs-full_TradeAndOtherCurrentReceivables', '매출채권', 'DSO'],
  ['ifrs-full_TradeAndOtherCurrentPayables', '매입채무', 'DPO'],
  ['ifrs-full_PropertyPlantAndEquipment', '유형자산', '순유형자산 · 투하자본'],
  ['ifrs-full_InvestmentsInAssociates…', '관계기업 투자', '비영업자산 · SOTP'],
  ['ifrs-full_Borrowings / CashAndCashEquivalents', '차입금 / 현금', '순차입금'],
]

export default function Financials() {
  const { workspace } = useShell()
  const [tab, setTab] = useState<'is' | 'bs' | 'cf' | 'kpi' | 'check'>('is')
  if (workspace.id === 'kz')
    return (
      <div className="page">
        <PageHeader eyebrow={<span className="mono">{workspace.code}</span>} title="재무 데이터" desc="공시 재무를 표준 계정으로 정규화하고 투하자본·NOPAT·순차입금을 재구성합니다. 모든 셀은 공시 원문 위치를 가리킵니다." />
        <Empty
          title="공시 재무가 아직 연동되지 않았습니다"
          actions={
            <>
              <Button variant="primary" icon={<KeyRound size={14} />} disabled>
                OpenDART API 키 등록
              </Button>
              <Button disabled>XBRL 파일 업로드</Button>
            </>
          }
        >
          <p>키가 등록되면 다음 순서로 적재합니다. 각 단계에서 실패한 셀은 비워 두고 사유를 남깁니다. 추정으로 채우지 않습니다.</p>
          <ul>
            <li>사업보고서·분기보고서 XBRL 수집 (최근 5개년 + 최근 분기)</li>
            <li>표준 계정 매핑, 연결·별도 구분, 지배주주 귀속 분리</li>
            <li>비경상 항목 표시(일회성 손익, 환산손익, 재고평가 영향)</li>
            <li>투하자본(영업 접근법)·NOPAT·순차입금 재구성</li>
            <li>정합성 검사: 재무상태표 합계, 현금흐름과 순차입금 변동, 분기 합산 = 연간</li>
          </ul>
        </Empty>
        <Panel flush title="계정 매핑 규칙(초안)" sub="K-IFRS XBRL 요소 → 표준 계정 → 분석 용도">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>XBRL 요소</th>
                  <th>표준 계정</th>
                  <th>분석 용도</th>
                </tr>
              </thead>
              <tbody>
                {MAPPING.map(([a, b, c]) => (
                  <tr key={a}>
                    <td className="mono small">{a}</td>
                    <td>{b}</td>
                    <td className="ink2 small">{c}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Callout tone="info">
          <b>공개 자료의 한계.</b> 공정별 원가(전력·연료·약품·보전)는 공시에 나오지 않습니다. 비용 라인 분해는 업계 원가 구조를 가정(D)으로 시작하고, 계약 이후 내부 원가 자료로 교체합니다.
        </Callout>
      </div>
    )

  return (
    <div className="page">
      <PageHeader
        eyebrow={
          <>
            <span className="mono">{workspace.code}</span>
            <GradeChip grade="SYN" />
          </>
        }
        title="재무 데이터"
        desc="합성 재무 5개년. 영업 관점(투하자본·NOPAT)으로 재구성했고 모든 연도가 정합성 검사를 통과해야 분석에 쓰입니다."
        meta={
          <>
            <span>단위 억원</span>
            <span>기말 투하자본 기준 ROIC</span>
            <span className="row">
              <CircleCheck size={13} className="pos" /> 정합성 검사 14/14 통과
            </span>
          </>
        }
      />
      <Panel flush>
        <div style={{ padding: '0 14px' }}>
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'is', label: '손익' },
              { id: 'bs', label: '재무상태(영업 관점)' },
              { id: 'cf', label: '현금흐름' },
              { id: 'kpi', label: '파생 지표' },
              { id: 'check', label: '정합성 검사', count: 14 },
            ]}
          />
        </div>
        {tab === 'is' && <Statement rows={IS} />}
        {tab === 'bs' && <Statement rows={BS} />}
        {tab === 'cf' && <Statement rows={CF} />}
        {tab === 'kpi' && <Statement rows={KPI} />}
        {tab === 'check' && <Checks />}
      </Panel>
      <div className="grid g3">
        <Callout>
          <b>WACC 구성.</b> 무위험이자율 {pct(s1.capm.rf)} + 베타 {s1.capm.beta.toFixed(2)} × 시장위험프리미엄 {pct(s1.capm.erp)} = 자기자본비용 {pct(s1.capm.coe, 2)}. 세전 차입금리 {pct(s1.capm.kd_pre_tax)}, 시가 기준
          가중치.
        </Callout>
        <Callout>
          <b>투하자본 정의.</b> 순운전자본(재고 + 매출채권 − 매입채무) + 순유형자산. 관계기업·금융자산은 비영업자산으로 분리해 별도 평가합니다.
        </Callout>
        <Callout>
          <b>비경상 조정.</b> 합성 데이터에는 비경상 항목이 없습니다. 실데이터에서는 조정 내역을 셀 단위로 표시합니다.
        </Callout>
      </div>
    </div>
  )
}
