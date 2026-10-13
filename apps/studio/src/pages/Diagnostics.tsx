import { ArrowUpRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useShell } from '../app/context'
import { s1 } from '../data'
import { ComboChart, EconomicProfit, FootballField, Heatmap, Lines, Scatter } from '../components/charts'
import { DriverTree, type DNode } from '../components/DriverTree'
import { Callout, Chip, Empty, GradeChip, KV, PageHeader, Panel, Stat, Tabs } from '../components/ui'
import { eok, jo, mult, num, pct, pp } from '../lib/format'

type Tab = 'overview' | 'dupont' | 'tree' | 'segments' | 'peers' | 'capital' | 'valuation'

const H = s1.history
const L = H[H.length - 1]
const F = H[0]
const years = H.map((r) => String(r.year))

function Overview() {
  const pbrImplied = (L.roe - s1.base.g) / (L.coe - s1.base.g)
  return (
    <div className="stack">
      <div className="stats">
        <Stat label="시장 PBR" value={mult(L.pbr)} sub={<>PER {mult(L.per, 1)} × ROE {pct(L.roe)}</>} grade="SYN" />
        <Stat label="ROE − COE" value={pp(L.roe - L.coe)} sub={<>ROE {pct(L.roe)} · COE {pct(L.coe)}</>} grade="SYN" />
        <Stat label="PBR 항등식 (정상상태)" value={mult(pbrImplied)} sub="(ROE − g) ÷ (COE − g)" />
        <Stat label="ROIC − WACC" value={pp(L.roic - L.wacc)} sub={<>EVA {eok(L.eva)}</>} grade="SYN" />
        <Stat label="총주주환원율" value={pct(L.payout)} sub={<>배당 {eok(L.dividends)} · 자사주 {eok(L.buybacks)}</>} grade="SYN" />
      </div>
      <div className="grid g2">
        <Panel title="매출과 영업이익률" sub="억원 · %">
          <ComboChart labels={years} bars={H.map((r) => r.revenue)} line={H.map((r) => r.op_margin)} barFormat={(v) => num(v / 10000, 0) + '조'} lineFormat={(v) => pct(v)} barName="매출" lineName="영업이익률" />
        </Panel>
        <Panel title="ROIC와 WACC" sub="스프레드가 음(−)이면 성장이 가치를 깎는다">
          <Lines
            labels={years}
            format={(v) => pct(v)}
            series={[
              { name: 'ROIC', values: H.map((r) => r.roic), color: 'var(--accent)', emphasis: true },
              { name: 'WACC', values: H.map((r) => r.wacc), color: 'var(--warn)', dashed: true },
              { name: 'ROE', values: H.map((r) => r.roe), color: 'var(--series-2)' },
            ]}
          />
        </Panel>
      </div>
      <Panel flush title="PBR 분해" sub="PBR = ROE × PER · 연도별">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>지표</th>
                {years.map((y) => (
                  <th key={y} className="num">
                    {y}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                ['PBR', (r: (typeof H)[number]) => mult(r.pbr)],
                ['ROE', (r: (typeof H)[number]) => pct(r.roe)],
                ['PER', (r: (typeof H)[number]) => mult(r.per, 1)],
                ['ROE × PER', (r: (typeof H)[number]) => mult(r.roe * r.per)],
                ['COE', (r: (typeof H)[number]) => pct(r.coe)],
                ['ROE − COE', (r: (typeof H)[number]) => pp(r.roe - r.coe)],
              ].map(([label, f]) => (
                <tr key={label as string}>
                  <td className="strong">{label as string}</td>
                  {H.map((r) => (
                    <td key={r.year} className="num">
                      {(f as (r: (typeof H)[number]) => string)(r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Callout tone="info">
        <b>해석.</b> ROE가 자기자본비용보다 {pp(L.coe - L.roe).replace('+', '')} 낮아 PBR이 1배를 밑도는 것은 정상상태 항등식과 맞습니다. 항등식 값({mult(pbrImplied)})과 시장 PBR({mult(L.pbr)})의 차이는 성장
        기대나 리스크 프리미엄 가설(H3·H4)로 검증합니다.
      </Callout>
    </div>
  )
}

function DuPont() {
  const factors = [
    { key: 'dupont_tax', label: '세부담 (순이익/세전이익)', fmt: (v: number) => num(v, 2) },
    { key: 'dupont_interest', label: '이자부담 (세전이익/EBIT)', fmt: (v: number) => num(v, 2) },
    { key: 'dupont_margin', label: 'EBIT 마진', fmt: (v: number) => pct(v) },
    { key: 'dupont_turnover', label: '자산회전율', fmt: (v: number) => num(v, 2) + '회' },
    { key: 'dupont_leverage', label: '레버리지 (자산/자본)', fmt: (v: number) => num(v, 2) + '배' },
  ] as const
  const total = Math.log(L.roe / F.roe)
  const contrib = factors.map((f) => ({ ...f, share: Math.log((L[f.key] as number) / (F[f.key] as number)) }))
  return (
    <div className="stack">
      <Panel flush title="DuPont 5요소" sub="ROE = 세부담 × 이자부담 × EBIT 마진 × 자산회전율 × 레버리지">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>요소</th>
                {years.map((y) => (
                  <th key={y} className="num">
                    {y}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {factors.map((f) => (
                <tr key={f.key}>
                  <td>{f.label}</td>
                  {H.map((r) => (
                    <td key={r.year} className="num">
                      {f.fmt(r[f.key] as number)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>ROE</td>
                {H.map((r) => (
                  <td key={r.year} className="num">
                    {pct(r.roe)}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </Panel>
      <Panel title={`ROE 변화 요인 분해 (${F.year} → ${L.year})`} sub="로그 분해: ln(ROE₁/ROE₀) = Σ ln(요소₁/요소₀)">
        <div className="stack">
          {contrib.map((c) => (
            <div key={c.key} className="mini-bar">
              <div style={{ display: 'grid', gridTemplateColumns: '200px minmax(0,1fr)', gap: 10, alignItems: 'center' }}>
                <span className="small">{c.label}</span>
                <div style={{ position: 'relative', height: 12, background: 'var(--surface-3)', borderRadius: 3 }}>
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: c.share >= 0 ? '50%' : `${50 + (c.share / 0.5) * 50}%`,
                      width: `${(Math.abs(c.share) / 0.5) * 50}%`,
                      background: c.share >= 0 ? 'var(--accent)' : 'var(--neg)',
                      borderRadius: 3,
                    }}
                  />
                  <div style={{ position: 'absolute', left: '50%', top: -2, bottom: -2, width: 1, background: 'var(--ink-4)' }} />
                </div>
              </div>
              <span className="mono small" style={{ width: 90, textAlign: 'right' }}>
                {c.share >= 0 ? '+' : '−'}
                {Math.abs(c.share).toFixed(3)} ({Math.round((c.share / total) * 100)}%)
              </span>
            </div>
          ))}
          <div className="divider" />
          <div className="row between small strong">
            <span>합계 ln(ROE 변화)</span>
            <span className="mono">
              {total.toFixed(3)} · ROE {pct(F.roe)} → {pct(L.roe)}
            </span>
          </div>
        </div>
      </Panel>
    </div>
  )
}

function TreeTab() {
  const tree: DNode[] = s1.tree.map((n) => ({
    ...n,
    upIsGood: !(n.id.startsWith('cost_') || n.id === 'wacc' || n.id === 'net_debt' || n.id === 'ic'),
  }))
  return (
    <div className="stack">
      <Panel title="가치 동인 트리 (2025)" sub="내재 PBR에서 비용 라인까지. 노드 위에 마우스를 올리면 산식이 보입니다.">
        <DriverTree nodes={tree} />
      </Panel>
      <div className="grid g3">
        <Callout>
          <b>EV/IC 공식.</b> EV = IC × (ROIC − g) / (WACC − g). 신규 투자 수익률(RONIC)이 ROIC와 같다고 둔 가치 동인 공식이며, ROIC가 WACC보다 낮으면 g가 클수록 가치가 줄어듭니다.
        </Callout>
        <Callout>
          <b>내재 PBR.</b> (EV + 비영업자산 × 인식률 − 순차입금) ÷ 장부 자기자본. 인식률 {pct(s1.base.nonop_recognition, 0)}는 가정(D)입니다.
        </Callout>
        <Callout>
          <b>비용 라인.</b> 공시에는 공정별 원가가 없어서 업계 원가 구조를 가정했습니다. AX 레버는 이 비용 라인에 붙습니다.
        </Callout>
      </div>
    </div>
  )
}

function Segments() {
  const segs = s1.segments.segments
  return (
    <div className="stack">
      <Panel title="부문별 경제적 이익" sub="막대 폭 = 투하자본, 높이 = ROIC − WACC, 아래 숫자 = 경제적 이익">
        <EconomicProfit segments={segs.map((s) => ({ label: s.label, ic: s.ic, spread: s.roic - s1.segments.wacc, ep: s.ep }))} format={(v) => eok(v)} />
      </Panel>
      <Panel flush title="부문 표">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>부문</th>
                <th className="num">매출</th>
                <th className="num">영업이익</th>
                <th className="num">투하자본</th>
                <th className="num">ROIC</th>
                <th className="num">ROIC − WACC</th>
                <th className="num">경제적 이익</th>
                <th className="num">피어 EV/EBITDA</th>
              </tr>
            </thead>
            <tbody>
              {segs.map((s) => (
                <tr key={s.key}>
                  <td className="strong">{s.label}</td>
                  <td className="num">{eok(s.revenue)}</td>
                  <td className={'num' + (s.ebit < 0 ? ' neg' : '')}>{eok(s.ebit)}</td>
                  <td className="num">{eok(s.ic)}</td>
                  <td className="num">{pct(s.roic)}</td>
                  <td className={'num ' + (s.roic >= s1.segments.wacc ? 'pos' : 'neg')}>{pp(s.roic - s1.segments.wacc)}</td>
                  <td className={'num ' + (s.ep >= 0 ? 'pos' : 'neg')}>{eok(s.ep)}</td>
                  <td className="num">{mult(s.ev_ebitda_peer, 1)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>합계 · 본사 조정 {eok(s1.segments.unallocated_ebit)}</td>
                <td className="num">{eok(segs.reduce((a, s) => a + s.revenue, 0))}</td>
                <td className="num">{eok(segs.reduce((a, s) => a + s.ebit, 0) + s1.segments.unallocated_ebit)}</td>
                <td className="num">{eok(segs.reduce((a, s) => a + s.ic, 0))}</td>
                <td className="num">{pct(L.roic)}</td>
                <td className="num neg">{pp(L.roic - L.wacc)}</td>
                <td className="num neg">{eok(segs.reduce((a, s) => a + s.ep, 0))}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </Panel>
    </div>
  )
}

function Peers() {
  const p = s1.peers
  const implied = p.fit.implied_pbr
  return (
    <div className="grid g-8-4">
      <Panel title="PBR–ROE 회귀" sub={`피어 ${p.peers.length}개사 · 회색 띠 = ±1 표준오차`}>
        <Scatter
          points={p.peers.map((x) => ({ x: x.roe, y: x.pbr, label: x.name, group: x.type }))}
          highlight={{ x: p.self.roe, y: p.self.pbr, label: `DEMO-S1 ${mult(p.self.pbr)}` }}
          implied={{ x: p.self.roe, y: implied, label: `회귀 적정 ${mult(implied)}` }}
          fit={{ slope: p.fit.slope, intercept: p.fit.intercept, se: p.fit.se }}
          xFormat={(v) => pct(v, 0)}
          yFormat={(v) => mult(v, 1)}
          xTitle="ROE (2025)"
          yTitle="PBR"
          height={320}
        />
      </Panel>
      <div className="stack">
        <Panel title="회귀 통계">
          <KV
            items={[
              ['기울기', num(p.fit.slope, 2)],
              ['절편', num(p.fit.intercept, 3)],
              ['R²', num(p.fit.r2, 2)],
              ['표준오차', num(p.fit.se, 3)],
              ['DEMO-S1 ROE', pct(p.self.roe)],
              ['회귀 적정 PBR', mult(implied)],
              ['시장 PBR', mult(p.self.pbr)],
              ['괴리', <span className="neg">{pct(p.self.pbr / implied - 1, 0)}</span>],
            ]}
          />
        </Panel>
        <Callout tone="warn">
          괴리가 1 표준오차({mult(p.fit.se)})를 넘으면 ROE만으로 설명되지 않는 할인이 있다는 뜻입니다. 피어 구성이 결과를 좌우하므로 선정 기준을 리포트 부록에 적습니다.
        </Callout>
        <Panel flush title="피어 목록">
          <div className="tbl-wrap">
            <table className="tbl dense">
              <thead>
                <tr>
                  <th>피어</th>
                  <th>유형</th>
                  <th className="num">ROE</th>
                  <th className="num">PBR</th>
                </tr>
              </thead>
              <tbody>
                {p.peers.map((x) => (
                  <tr key={x.name}>
                    <td>{x.name}</td>
                    <td className="small">{x.type}</td>
                    <td className="num">{pct(x.roe)}</td>
                    <td className="num">{mult(x.pbr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  )
}

function Capital() {
  const cf = (r: (typeof H)[number]) => r.ocf - r.capex - r.nonop_invest - r.dividends - r.buybacks
  const nd0 = H[0].net_debt + cf(H[0])
  const sum = (f: (r: (typeof H)[number]) => number) => H.reduce((a, r) => a + f(r), 0)
  const ocf = sum((r) => r.ocf)
  const uses = [
    { label: '설비투자', v: sum((r) => r.capex), tone: 'var(--series-neutral)' },
    { label: '비영업 투자(지분·펀드)', v: sum((r) => r.nonop_invest), tone: 'var(--series-3)' },
    { label: '배당', v: sum((r) => r.dividends), tone: 'var(--accent)' },
    { label: '자사주 매입', v: sum((r) => r.buybacks), tone: 'var(--series-2)' },
  ]
  const debt = L.net_debt - nd0
  const totalUses = uses.reduce((a, u) => a + u.v, 0)
  return (
    <div className="stack">
      <div className="grid g2">
        <Panel title="5년 누적 현금 원천과 사용" sub={`${F.year}–${L.year} · 억원`}>
          <div className="stack">
            <div className="small strong">원천 {eok(ocf + debt)}</div>
            <div style={{ display: 'flex', height: 22, borderRadius: 4, overflow: 'hidden' }}>
              <div style={{ width: `${(ocf / (ocf + debt)) * 100}%`, background: 'var(--accent)' }} title={`영업현금흐름 ${eok(ocf)}`} />
              <div style={{ width: `${(debt / (ocf + debt)) * 100}%`, background: 'var(--warn)' }} title={`순차입 증가 ${eok(debt)}`} />
            </div>
            <div className="chart-legend">
              <span>
                <i style={{ background: 'var(--accent)' }} />
                영업현금흐름 {eok(ocf)}
              </span>
              <span>
                <i style={{ background: 'var(--warn)' }} />
                순차입 증가 {eok(debt)}
              </span>
            </div>
            <div className="divider" />
            <div className="small strong">사용 {eok(totalUses)}</div>
            <div style={{ display: 'flex', height: 22, borderRadius: 4, overflow: 'hidden' }}>
              {uses.map((u) => (
                <div key={u.label} style={{ width: `${(u.v / totalUses) * 100}%`, background: u.tone }} title={`${u.label} ${eok(u.v)}`} />
              ))}
            </div>
            <div className="chart-legend">
              {uses.map((u) => (
                <span key={u.label}>
                  <i style={{ background: u.tone }} />
                  {u.label} {eok(u.v)} ({pct(u.v / totalUses, 0)})
                </span>
              ))}
            </div>
          </div>
        </Panel>
        <Panel title="환원과 투자 추이" sub="억원">
          <Lines
            labels={years}
            format={(v) => num(v / 1000, 1) + '천억'}
            series={[
              { name: '설비투자', values: H.map((r) => r.capex), color: 'var(--series-neutral)' },
              { name: '주주환원(배당+자사주)', values: H.map((r) => r.dividends + r.buybacks), color: 'var(--accent)', emphasis: true },
              { name: '비영업 투자', values: H.map((r) => r.nonop_invest), color: 'var(--series-3)' },
            ]}
          />
        </Panel>
      </div>
      <Panel flush title="자본배분 점검표">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>점검 항목</th>
                <th>관찰</th>
                <th>판단</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['재투자 수익률', `ROIC ${pct(L.roic)} < WACC ${pct(L.wacc)} 상태에서 5년 설비투자 ${eok(uses[0].v)}`, ['warn', '성장 투자가 가치를 줄이는 구간']],
                ['비영업 투자', `5년 ${eok(uses[1].v)}, 비영업자산 ${eok(L.nonop)} (인식률 가정 ${pct(s1.base.nonop_recognition, 0)})`, ['warn', '현금화 시나리오 검토']],
                ['주주환원', `총주주환원율 ${pct(L.payout)} (2025), 5년 평균 ${pct(sum((r) => r.payout) / H.length)}`, ['info', '정책 일관성 공시 필요']],
                ['재무 여력', `순차입금 ${eok(L.net_debt)}, 순차입금/EBITDA ${num(L.net_debt / L.ebitda, 2)}배`, ['pos', '여력 있음']],
              ].map(([k, v, [tone, label]]) => (
                <tr key={k as string}>
                  <td className="strong">{k as string}</td>
                  <td className="small">{v as string}</td>
                  <td>
                    <Chip tone={tone as 'warn'}>{label}</Chip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}

function Valuation() {
  const v = s1.valuation
  const gIdx = v.sensitivity.g
  const center: [number, number] = [Math.floor(v.sensitivity.rows.length / 2), Math.floor(gIdx.length / 2)]
  return (
    <div className="stack">
      <Panel title="가치평가 범위 (자기자본 가치)" sub="방법별 범위와 중앙값 · 세로선은 시가총액과 장부 자기자본">
        <FootballField
          rows={v.methods}
          refs={[
            { value: v.market_cap, label: `시가총액 ${jo(v.market_cap)}`, tone: 'neg' },
            { value: v.book_equity, label: `장부 자기자본 ${jo(v.book_equity)}`, tone: 'ink', dashed: true },
          ]}
          format={(x) => jo(x)}
        />
      </Panel>
      <div className="grid g-7-5">
        <Panel title="민감도 · WACC × 영구성장률" sub="DCF(가치 동인) 자기자본 가치, 조원">
          <Heatmap
            rowLabels={v.sensitivity.rows.map((r) => pct(r.wacc, 2))}
            colLabels={gIdx.map((g) => pct(g, 1))}
            values={v.sensitivity.rows.map((r) => r.values)}
            center={center}
            format={(x) => num(x / 10000, 2)}
            rowTitle="WACC"
            colTitle="g"
          />
        </Panel>
        <Panel title="시장 기대 역산" sub="현재 시가가 내재한 장기 ROIC">
          <KV
            items={[
              ['시장 EV', eok(v.reverse.ev_market)],
              ['EV / IC', mult(v.reverse.ev_ic_market)],
              ['내재 장기 ROIC', <span className="strong">{pct(v.reverse.implied_roic, 2)}</span>],
              ['현재 ROIC', pct(v.reverse.current_roic, 2)],
              ['WACC · g', `${pct(v.reverse.wacc, 2)} · ${pct(v.reverse.g, 1)}`],
            ]}
          />
          <div className="divider" style={{ margin: '10px 0' }} />
          <div className="small ink2">
            시장은 장기 ROIC를 현재보다 {pp(v.reverse.current_roic - v.reverse.implied_roic).replace('+', '')} 낮게 봅니다. ROIC가 WACC보다 낮은 구간에서는 성장률이 오를수록 가치가 줄기 때문에, 성장률 역산
            값은 해석하지 않습니다.
          </div>
        </Panel>
      </div>
    </div>
  )
}

export default function Diagnostics() {
  const { workspace } = useShell()
  const [tab, setTab] = useState<Tab>('overview')
  if (workspace.id === 'kz')
    return (
      <div className="page">
        <PageHeader eyebrow={<span className="mono">{workspace.code}</span>} title="가치 진단" desc="PBR·ROE·ROIC 분해, 부문별 경제적 이익, 피어 회귀, 자본배분, 가치평가 범위를 한 화면에서 봅니다." />
        <Empty
          title="공시 재무 연동 후 생성됩니다"
          actions={
            <Link to="/w/s1/diagnostics" className="btn primary">
              DEMO-S1에서 완성 화면 보기 <ArrowUpRight size={13} />
            </Link>
          }
        >
          <p>숫자를 추정으로 채우지 않습니다. 아래 데이터가 들어오면 각 모듈이 자동으로 계산됩니다.</p>
        </Empty>
        <Panel flush title="모듈별 필요 데이터">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>모듈</th>
                  <th>산출</th>
                  <th>필요 데이터</th>
                  <th>상태</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['PBR·DuPont 분해', 'PBR = ROE × PER, ROE 5요소, 변화 요인', '5개년 재무 · 시가총액', '대기'],
                  ['가치 동인 트리', 'ROIC → EV/IC → 내재 PBR', '재무 + 원가 구조(가정 D)', '대기'],
                  ['부문 경제적 이익', '부문별 ROIC − WACC × IC', '부문 정보(사업보고서)', '대기'],
                  ['피어 회귀', 'PBR–ROE 적정 PBR, 괴리', '피어 패널(선정 기준 합의)', '대기'],
                  ['자본배분', '5년 현금 원천·사용, 점검표', '현금흐름표 · 출자 내역', '대기'],
                  ['가치평가 범위', 'DCF·RIM·멀티플·SOTP, 역산', '재무 · 시세 · 피어 배수', '대기'],
                  ['리스크 프리미엄', '이슈별 자본비용 민감도', '주장 레지스터(진행 중) · 이벤트 스터디', '근거 수집 중'],
                ].map(([a, b, c, d]) => (
                  <tr key={a}>
                    <td className="strong">{a}</td>
                    <td className="small">{b}</td>
                    <td className="small ink2">{c}</td>
                    <td>
                      <Chip tone={d === '대기' ? 'neutral' : 'info'}>{d}</Chip>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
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
        title="가치 진단"
        desc="왜 PBR이 1배를 밑도는지를 수익성, 성장 기대, 자본배분, 자본비용으로 나눠 봅니다. 각 탭의 결과는 이슈·가설 화면의 판정 근거로 연결됩니다."
        meta={
          <>
            <span>기준 {L.year} 결산</span>
            <span>engine-0.4.1</span>
            <span>WACC {pct(L.wacc, 2)} · g {pct(s1.base.g, 1)}</span>
          </>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: '개요' },
          { id: 'dupont', label: 'DuPont' },
          { id: 'tree', label: '가치 동인 트리' },
          { id: 'segments', label: '부문 경제적 이익' },
          { id: 'peers', label: '피어 회귀' },
          { id: 'capital', label: '자본배분' },
          { id: 'valuation', label: '가치평가 범위' },
        ]}
      />
      {tab === 'overview' && <Overview />}
      {tab === 'dupont' && <DuPont />}
      {tab === 'tree' && <TreeTab />}
      {tab === 'segments' && <Segments />}
      {tab === 'peers' && <Peers />}
      {tab === 'capital' && <Capital />}
      {tab === 'valuation' && <Valuation />}
    </div>
  )
}
