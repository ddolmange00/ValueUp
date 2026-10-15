import { ArrowUpRight, Play, RotateCcw } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useShell } from '../app/context'
import { axCatalog, s1 } from '../data'
import type { UseCaseDef } from '../domain/types'
import { evaluate, aggregate } from '../engine/value'
import { DEFAULT_MARKET, histogram, percentiles, quickRun, type ScenarioLevers } from '../engine/simulate'
import { FanChart, Histogram, Waterfall, type WaterfallItem } from '../components/charts'
import { DriverTree, type DNode } from '../components/DriverTree'
import { Button, Callout, Chip, Empty, GradeChip, PageHeader, Panel, SectionLabel, Stat, Toggle } from '../components/ui'
import { eok, mult, pct, pp } from '../lib/format'

const UCS = axCatalog.usecases
const CORE = ['AX-01', 'AX-03', 'AX-04', 'AX-06', 'AX-07', 'AX-09']

function leverText(u: UseCaseDef): string {
  return u.levers
    .map((l) => (l.target === 'dio_days' ? `재고일수 −${l.effect[0]}~${l.effect[2]}일` : `${l.note} ${(l.effect[0] * 100).toFixed(1)}~${(l.effect[2] * 100).toFixed(1)}%`))
    .join(' · ')
}

function planTree(on: UseCaseDef[], lev: ScenarioLevers): DNode[] {
  const base = s1.base
  const pairs: [string, number][] = []
  let capex = 0
  let runOpex = 0
  let oneOff = 0
  for (const u of on) {
    for (const l of u.levers) pairs.push([l.target, l.effect[1]])
    capex += u.capex[1]
    runOpex += u.capex[1] * u.run_opex_ratio
    oneOff += u.capex[1] * u.one_off_opex_ratio
  }
  const b = evaluate(base)
  const a = evaluate(base, aggregate(pairs), {
    extra_ic: capex,
    extra_opex: runOpex,
    extra_debt: capex + oneOff,
    margin_shift: lev.margin_shift,
    wacc: base.wacc + lev.wacc_bp / 1e4,
    nonop_sold: lev.nonop_sold,
  })
  const touched = new Set(pairs.map(([t]) => t))
  const nodes: DNode[] = [
    { id: 'pbr', parent: null, label: '내재 PBR', value: a.pbr, unit: 'x', delta: a.pbr - b.pbr },
    { id: 'ev_ic', parent: 'pbr', label: 'EV/IC', value: a.ev_ic, unit: 'x', delta: a.ev_ic - b.ev_ic },
    { id: 'ic', parent: 'pbr', label: '투하자본 IC', value: a.ic, unit: '억원', delta: a.ic - b.ic, upIsGood: false, tag: capex ? 'ax' : undefined },
    { id: 'nd', parent: 'pbr', label: '순차입금', value: a.net_debt, unit: '억원', delta: a.net_debt - b.net_debt, upIsGood: false, tag: lev.nonop_sold ? 'capital' : undefined },
    { id: 'roic', parent: 'ev_ic', label: 'ROIC', value: a.roic, unit: '%', delta: a.roic - b.roic },
    { id: 'g', parent: 'ev_ic', label: '영구성장률 g', value: a.g, unit: '%' },
    { id: 'wacc', parent: 'ev_ic', label: 'WACC', value: a.wacc, unit: '%', delta: a.wacc - b.wacc, upIsGood: false, tag: lev.wacc_bp ? 'capital' : undefined },
    { id: 'margin', parent: 'roic', label: '영업이익률', value: a.op_margin, unit: '%', delta: a.op_margin - b.op_margin, tag: lev.margin_shift ? 'market' : undefined },
    { id: 'turn', parent: 'roic', label: 'IC 회전율', value: a.revenue / a.ic, unit: 'x', delta: a.revenue / a.ic - b.revenue / b.ic, tag: touched.has('dio_days') ? 'ax' : undefined },
    { id: 'rev', parent: 'margin', label: '매출', value: a.revenue, unit: '억원', delta: a.revenue - b.revenue, tag: touched.has('volume') || touched.has('byproduct') || touched.has('price_premium') ? 'ax' : undefined },
  ]
  for (const c of base.cost_lines) {
    nodes.push({
      id: 'c_' + c.key,
      parent: 'margin',
      label: c.label,
      value: a.costs[c.key] / a.revenue,
      unit: '%',
      delta: a.costs[c.key] / a.revenue - b.costs[c.key] / b.revenue,
      upIsGood: false,
      tag: touched.has('cost:' + c.key) ? 'ax' : undefined,
    })
  }
  return nodes
}

export default function Scenarios() {
  const { workspace } = useShell()
  const nav = useNavigate()
  const [on, setOn] = useState<Set<string>>(new Set(CORE))
  const [nonop, setNonop] = useState(0)
  const [waccBp, setWaccBp] = useState(0)
  const [margin, setMargin] = useState(0)
  const [market, setMarket] = useState(false)
  const lev: ScenarioLevers = { nonop_sold: nonop, wacc_bp: waccBp, margin_shift: margin / 1000 }
  const selected = UCS.filter((u) => on.has(u.id))
  const key = useDeferredValue(JSON.stringify([[...on].sort(), nonop, waccBp, margin, market]))

  const result = useMemo(() => {
    const [ids, n0, w0, m0, mk] = JSON.parse(key) as [string[], number, number, number, boolean]
    const l: ScenarioLevers = { nonop_sold: n0, wacc_bp: w0, margin_shift: m0 / 1000 }
    const r = quickRun(s1.base, UCS.filter((u) => ids.includes(u.id)), l, { n: 2000, seed: 42, market: mk ? DEFAULT_MARKET : null })
    const pb = percentiles(r.pbr, [0.1, 0.5, 0.9])
    const dv = percentiles(r.dEquityPv, [0.1, 0.5, 0.9])
    return { r, pb, dv, hist: histogram(r.pbr, 44) }
  }, [key])

  const tree = useMemo(() => planTree(selected, lev), [selected, lev.nonop_sold, lev.wacc_bp, lev.margin_shift])

  const bridge = useMemo(() => {
    const items: WaterfallItem[] = [{ label: '현재', value: evaluate(s1.base).pbr, kind: 'total' }]
    let prev = items[0].value
    const acc: UseCaseDef[] = []
    for (const u of selected) {
      acc.push(u)
      const t = planTree(acc, { nonop_sold: 0, wacc_bp: 0, margin_shift: 0 })
      items.push({ label: u.id.replace('AX-', 'AX'), value: t[0].value - prev, kind: 'delta' })
      prev = t[0].value
    }
    const steps: [string, ScenarioLevers, 'capital' | 'market'][] = [
      ['자산', { nonop_sold: nonop, wacc_bp: 0, margin_shift: 0 }, 'capital'],
      ['WACC', { nonop_sold: nonop, wacc_bp: waccBp, margin_shift: 0 }, 'capital'],
      ['시세', { nonop_sold: nonop, wacc_bp: waccBp, margin_shift: margin / 1000 }, 'market'],
    ]
    for (const [label, l, kind] of steps) {
      const v = planTree(selected, l)[0].value
      if (Math.abs(v - prev) > 1e-6) items.push({ label, value: v - prev, kind })
      prev = v
    }
    items.push({ label: '계획', value: prev, kind: 'total' })
    return items
  }, [selected, nonop, waccBp, margin])

  if (workspace.id === 'kz')
    return (
      <div className="page">
        <PageHeader eyebrow={<span className="mono">{workspace.code}</span>} title="AX 시나리오" desc="AX 과제·자본배분·자본비용 레버를 조합해 가치 분포를 계산합니다." />
        <Empty
          title="재무 기준선이 있어야 시나리오를 돌릴 수 있습니다"
          actions={
            <Link to="/w/s1/scenarios" className="btn primary">
              DEMO-S1에서 시나리오 스튜디오 열기 <ArrowUpRight size={13} />
            </Link>
          }
        >
          <p>공시 재무가 연동되면 비용 구조 가정(D)과 함께 기준선이 만들어지고, AX 카탈로그 11개 과제를 바로 적용할 수 있습니다. 경영권 분쟁 관련 사안은 결과별 시나리오(공정위 결론, 주총 결과)로 따로 분기합니다.</p>
        </Empty>
      </div>
    )

  const { r, pb, dv, hist } = result
  const base0 = evaluate(s1.base)
  const capex = selected.reduce((a, u) => a + u.capex[1], 0)

  return (
    <div className="page">
      <PageHeader
        eyebrow={
          <>
            <span className="mono">{workspace.code}</span>
            <GradeChip grade="SYN" />
            <Chip tone="warn">효과 계수 D</Chip>
          </>
        }
        title="AX 시나리오 스튜디오"
        desc="과제를 켜고 레버를 움직이면 가치 동인 트리와 분포가 바로 다시 계산됩니다. 화면 계산은 브라우저 미리보기(N=2,000)이고, 리포트에 쓰는 값은 서버 엔진의 정식 실행(N=10,000)에서 가져옵니다."
        actions={
          <>
            <Button
              icon={<RotateCcw size={14} />}
              onClick={() => {
                setOn(new Set(CORE))
                setNonop(0)
                setWaccBp(0)
                setMargin(0)
                setMarket(false)
              }}
            >
              초기화
            </Button>
            <Button variant="primary" icon={<Play size={14} />} onClick={() => nav('/w/s1/runs/RUN-261013-0417')}>
              정식 실행 결과 보기
            </Button>
          </>
        }
      />

      <div className="stats">
        <Stat label="내재 PBR · P50" value={mult(pb[1])} sub={<>P10–P90 {mult(pb[0])}–{mult(pb[2])} · 현재 {mult(base0.pbr)}</>} />
        <Stat label="PBR 1.0x 이상 확률" value={pct(r.pbrGe1, 0)} sub={`ROIC > WACC ${pct(r.roicGtWacc, 0)}`} />
        <Stat label="가치 증분 · P50" value={eok(dv[1])} sub={<>P10–P90 {eok(dv[0])}–{eok(dv[2])}</>} />
        <Stat label="영업이익률 개선 · P50" value={pp(r.marginUpliftP50 / 100, 2)} sub={`계획(전부 성공) ${pp(r.plan.marginUplift / 100, 2)}`} />
        <Stat label="AX 투자(최빈)" value={eok(capex)} sub={`과제 ${selected.length}개 · NPV>0 ${pct(r.npvPositive, 0)}`} />
      </div>

      <div className="grid g-side-main">
        <div className="stack">
          <Panel flush title="AX 과제" sub={`${selected.length}/${UCS.length} 선택 · ${axCatalog.version}`} actions={<Button size="sm" variant="ghost" onClick={() => setOn(new Set(on.size === UCS.length ? [] : UCS.map((u) => u.id)))}>{on.size === UCS.length ? '모두 해제' : '모두 선택'}</Button>}>
            <div className="list">
              {UCS.map((u) => (
                <label key={u.id} className="list-item" style={{ gridTemplateColumns: 'auto minmax(0,1fr)', cursor: 'pointer', alignItems: 'start' }}>
                  <Toggle
                    label={u.name}
                    on={on.has(u.id)}
                    onChange={(v) => {
                      const next = new Set(on)
                      if (v) next.add(u.id)
                      else next.delete(u.id)
                      setOn(next)
                    }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div className="row between">
                      <span className="t">
                        <span className="mono muted tiny">{u.id}</span> {u.name}
                      </span>
                      <span className="mono tiny muted">p={u.p_success}</span>
                    </div>
                    <div className="s">{leverText(u)}</div>
                    <div className="s">
                      투자 {u.capex[0]}–{u.capex[2]}억 · 지연 {u.lag_years}년 · 램프업 {u.ramp_years}년
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </Panel>
          <Panel title="자본배분·자본비용·시장 레버">
            <div className="stack">
              <div className="field">
                <label className="row between">
                  <span>비영업자산 현금화</span>
                  <span className="mono">{eok(nonop)}</span>
                </label>
                <input type="range" min={0} max={8000} step={250} value={nonop} onChange={(e) => setNonop(+e.target.value)} />
                <div className="tiny muted">장부가 {eok(s1.base.non_operating_assets)} · 인식률 {pct(s1.base.nonop_recognition, 0)}(D)</div>
              </div>
              <div className="field">
                <label className="row between">
                  <span>자본비용 변화(거버넌스·정보공개)</span>
                  <span className="mono">{waccBp > 0 ? '+' : ''}{waccBp}bp</span>
                </label>
                <input type="range" min={-100} max={50} step={5} value={waccBp} onChange={(e) => setWaccBp(+e.target.value)} />
              </div>
              <div className="field">
                <label className="row between">
                  <span>시세·TC 여건(영업이익률)</span>
                  <span className="mono">{margin > 0 ? '+' : ''}{(margin / 10).toFixed(1)}%p</span>
                </label>
                <input type="range" min={-15} max={10} step={1} value={margin} onChange={(e) => setMargin(+e.target.value)} />
              </div>
              <label className="row between small" style={{ cursor: 'pointer' }}>
                <span>시장 변동(시세·WACC·g) 분포에 포함</span>
                <Toggle label="시장 변동" on={market} onChange={setMarket} />
              </label>
            </div>
          </Panel>
        </div>

        <div className="stack">
          <Panel title="가치 동인 트리 · 계획 기준" sub="모든 과제 성공·최빈값 가정 · 색 띠: AX(청록) · 자본배분(청색) · 시장(황토)">
            <DriverTree nodes={tree} />
          </Panel>
          <div className="grid g2">
            <Panel title="내재 PBR 분포" sub={`N=${r.n.toLocaleString()} · seed 42 · 성공 확률 반영`}>
              <Histogram
                hist={hist}
                threshold={1}
                format={(v) => mult(v, 2)}
                markers={[
                  { value: base0.pbr, label: `현재 ${mult(base0.pbr)}`, tone: 'muted', dashed: true },
                  { value: pb[1], label: `P50 ${mult(pb[1])}`, tone: 'accent' },
                  { value: 1, label: '1.0x', tone: 'ink', dashed: true },
                ]}
              />
            </Panel>
            <Panel title="PBR 브릿지 · 계획 기준" sub="과제별 순차 기여(선택 순서)">
              <Waterfall items={bridge} format={(v) => v.toFixed(2)} height={236} />
            </Panel>
          </div>
          <Panel title="ROIC 경로 (J-curve)" sub="도입 첫해 조정 비용과 생산 차질 → 램프업 · 밴드 P05–P95 / P25–P75">
            <FanChart
              data={r.fan}
              format={(v) => pct(v, 1)}
              refs={[
                { value: s1.base.wacc + waccBp / 1e4, label: `WACC ${pct(s1.base.wacc + waccBp / 1e4, 1)}`, tone: 'warn' },
                { value: base0.roic, label: `현재 ${pct(base0.roic, 1)}`, tone: 'muted' },
              ]}
            />
          </Panel>
          <Callout tone="warn">
            <SectionLabel>읽는 법</SectionLabel>
            과제별 효과 범위는 문헌·일반 사례에서 잡은 가정(D)입니다. 분포의 폭은 정밀도의 한계를 그대로 보여 주며, 사업장 데이터로 보정하면 좁아집니다. 계획(전부 성공)과 P50의 차이는 실현 실패 확률에서 나옵니다.
          </Callout>
        </div>
      </div>

      <Panel flush title="정식 실행" sub="서버 엔진 · N=10,000 · seed 42 · engine-0.4.1">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>시나리오</th>
                <th>구성</th>
                <th className="num">내재 PBR P50</th>
                <th className="num">PBR ≥ 1.0</th>
                <th className="num">AX NPV P50</th>
                <th className="num">가치 증분 P50</th>
                <th>실행</th>
              </tr>
            </thead>
            <tbody>
              {s1.scenarios.map((sc) => (
                <tr key={sc.id} className="clickable" onClick={() => nav(`/w/s1/runs/${sc.run_id}`)}>
                  <td>
                    <div className="strong">
                      <span className="mono muted">{sc.id}</span> {sc.name}
                    </div>
                    <div className="sub">{sc.description}</div>
                  </td>
                  <td className="small">
                    과제 {sc.usecases.length}개{sc.levers.nonop_sold ? ` · 현금화 ${eok(sc.levers.nonop_sold)}` : ''}
                    {sc.levers.wacc_bp ? ` · WACC ${sc.levers.wacc_bp}bp` : ''}
                    {sc.levers.margin_shift ? ` · 시세 ${pp(sc.levers.margin_shift)}` : ''}
                    {sc.market_variance ? ' · 시장 변동' : ''}
                  </td>
                  <td className="num strong">{mult(sc.pbr_p50)}</td>
                  <td className="num">{pct(sc.p_pbr_ge_1, 0)}</td>
                  <td className="num">{eok(sc.npv_p50)}</td>
                  <td className="num">{eok(sc.d_equity_pv_p50)}</td>
                  <td className="mono small">{sc.run_id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}
