import { ArrowLeft, Download, Quote } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useShell } from '../app/context'
import { axCatalog, s1 } from '../data'
import { ComboChart, Convergence, FanChart, Histogram, SignedBars, Tornado, Waterfall, type WaterfallItem } from '../components/charts'
import { Button, Callout, Chip, Empty, GradeChip, KV, PageHeader, Panel, Stat } from '../components/ui'
import { eok, mult, num, pct, pp } from '../lib/format'

export default function RunDetail() {
  const { runId } = useParams()
  const { workspace } = useShell()
  const nav = useNavigate()
  const run = runId ? s1.runs[runId] : undefined
  if (workspace.id === 'kz' || !run)
    return (
      <div className="page">
        <PageHeader eyebrow={<span className="mono">{workspace.code}</span>} title="시뮬레이션 결과" />
        <Empty title="이 워크스페이스에는 실행 기록이 없습니다" actions={<Link className="btn primary" to="/w/s1/runs/RUN-261013-0417">DEMO-S1 실행 결과 열기</Link>} />
      </div>
    )
  const S = run.summary
  const ucs = axCatalog.usecases.filter((u) => run.config.usecases.includes(u.id))
  const bridge: WaterfallItem[] = [
    { label: '현재', value: run.base.equity, kind: 'total' },
    ...run.bridge.map((b) => ({
      label: b.kind === 'ax' ? b.key.replace('AX-', 'AX') : b.key === 'nonop' ? '자산' : b.key === 'wacc' ? 'WACC' : '시세',
      value: b.delta,
      kind: (b.kind === 'ax' ? 'delta' : b.kind) as WaterfallItem['kind'],
    })),
    { label: '계획', value: run.plan.equity, kind: 'total' },
  ]
  const planDelta = run.plan.equity - run.base.equity
  const conv = run.convergence[run.convergence.length - 1]
  return (
    <div className="page">
      <PageHeader
        eyebrow={
          <>
            <Link to="/w/s1/scenarios" className="row accent" style={{ gap: 4 }}>
              <ArrowLeft size={13} /> 시나리오
            </Link>
            <span className="mono">{run.run_id}</span>
            <Chip tone="pos">완료</Chip>
            <GradeChip grade="SYN" />
          </>
        }
        title={`${run.scenario.id} ${run.scenario.name}`}
        desc={run.scenario.description}
        meta={
          <>
            <span className="mono">N={run.config.n.toLocaleString()}</span>
            <span className="mono">seed {run.config.seed}</span>
            <span className="mono">{run.engine_version}</span>
            <span>기간 {run.config.years}년 + 영구가치</span>
            <span>시장 변동 {run.config.market_variance ? '포함' : '제외'}</span>
            <span>
              몬테카를로 표준오차 {eok(conv.se)} ({pct(conv.se / Math.abs(conv.mean), 2)})
            </span>
          </>
        }
        actions={
          <>
            <div className="seg">
              {s1.scenarios.map((sc) => (
                <button key={sc.run_id} aria-pressed={sc.run_id === run.run_id} onClick={() => nav(`/w/s1/runs/${sc.run_id}`)}>
                  {sc.id}
                </button>
              ))}
            </div>
            <Button icon={<Download size={14} />}>결과 JSON</Button>
            <Button variant="primary" icon={<Quote size={14} />} onClick={() => nav('/w/s1/report')}>
              리포트에서 보기
            </Button>
          </>
        }
      />

      <div className="stats">
        <Stat label="가치 증분 · P50" value={eok(S.d_equity_pv.p50)} sub={<>P10–P90 {eok(S.d_equity_pv.p10)}–{eok(S.d_equity_pv.p90)}</>} />
        <Stat label="AX 프로그램 NPV · P50" value={eok(S.npv.p50)} sub={<>NPV&gt;0 확률 {pct(run.prob.npv_positive, 1)}</>} />
        <Stat label="내재 PBR · P50 (런레이트)" value={mult(S.pbr_runrate.p50)} sub={<>현재 {mult(run.base.pbr)} · P10–P90 {mult(S.pbr_runrate.p10)}–{mult(S.pbr_runrate.p90)}</>} />
        <Stat label="PBR ≥ 1.0 확률" value={pct(run.prob.pbr_ge_1, 0)} sub={`ROIC > WACC ${pct(run.prob.roic_gt_wacc, 0)}`} />
        <Stat label="회수기간 · P50" value={`${num(S.payback_years.p50, 0)}년`} sub={`영업이익률 개선 P50 ${pp((S.margin_uplift_pp.p50 ?? 0) / 100, 2)}`} />
      </div>

      <div className="grid g2">
        <Panel title="가치 증분 분포" sub="AX NPV + 자본배분·자본비용 효과 · 억원">
          <Histogram
            hist={run.hist.d_equity_pv}
            format={(v) => num(v / 10000, 2) + '조'}
            unit=""
            markers={[
              { value: S.d_equity_pv.p10!, label: `P10 ${eok(S.d_equity_pv.p10)}`, tone: 'muted' },
              { value: S.d_equity_pv.p50!, label: `P50 ${eok(S.d_equity_pv.p50)}`, tone: 'accent' },
              { value: S.d_equity_pv.p90!, label: `P90 ${eok(S.d_equity_pv.p90)}`, tone: 'muted' },
            ]}
          />
        </Panel>
        <Panel title="내재 PBR 분포 (런레이트)" sub="1.0x 이상 구간 강조">
          <Histogram
            hist={run.hist.pbr_runrate}
            threshold={1}
            format={(v) => mult(v, 2)}
            markers={[
              { value: run.base.pbr, label: `현재 ${mult(run.base.pbr)}`, tone: 'muted', dashed: true },
              { value: S.pbr_runrate.p50!, label: `P50 ${mult(S.pbr_runrate.p50)}`, tone: 'accent' },
              { value: 1, label: '1.0x', tone: 'ink', dashed: true },
            ]}
          />
        </Panel>
      </div>

      <Panel title="자기자본 가치 브릿지 · 계획 기준" sub={`모든 과제 성공·최빈값 · 현재 ${eok(run.base.equity)} → 계획 ${eok(run.plan.equity)} (${eok(planDelta, { signed: true })})`}>
        <Waterfall items={bridge} format={(v) => num(v / 10000, 2) + '조'} height={270} />
        <div className="chart-legend" style={{ marginTop: 6 }}>
          <span>
            <i style={{ background: 'var(--accent)' }} />
            AX 과제
          </span>
          <span>
            <i style={{ background: 'var(--series-2)' }} />
            자본배분·자본비용
          </span>
          <span>
            <i style={{ background: 'var(--series-3)' }} />
            시장 여건
          </span>
          <span>
            <i style={{ background: 'var(--neg)' }} />
            가치 감소
          </span>
        </div>
      </Panel>

      <div className="grid g2">
        <Panel title="토네이도 · 1변수 민감도" sub="다른 변수는 최빈값 고정, 과제는 효과 하한·상한(투자비는 반대 방향) · 가치 증분 기준">
          <Tornado rows={run.tornado.slice(0, 12)} base={run.plan_d_equity_pv} format={(v) => num(v / 10000, 2) + '조'} />
        </Panel>
        <Panel title="순위 상관 (Spearman)" sub="실현된 입력값과 가치 증분의 순위 상관 · 전역 민감도의 근사">
          <SignedBars rows={run.spearman.slice(0, 12).map((s) => ({ label: s.label, value: s.rho, tone: ['margin', 'wacc', 'g'].includes(s.key) ? 'warn' : undefined }))} format={(v) => num(v, 2)} />
        </Panel>
      </div>

      <div className="grid g-7-5">
        <Panel title="ROIC 경로 (J-curve)" sub="연도별 분포 · 도입 첫해 조정 비용과 생산 차질 반영">
          <FanChart
            data={run.fan_roic}
            format={(v) => pct(v, 1)}
            refs={[
              { value: run.wacc_mean, label: `WACC ${pct(run.wacc_mean, 1)}`, tone: 'warn' },
              { value: run.base.roic, label: `현재 ${pct(run.base.roic, 1)}`, tone: 'muted' },
            ]}
          />
        </Panel>
        <Panel title="계획 기준 연도별 증분 FCF" sub="억원 · 투자 → 회수">
          <ComboChart labels={run.fcf_plan.map((_, i) => (i === 0 ? '도입' : `${i}년`))} bars={run.fcf_plan} barFormat={(v) => num(v, 0)} barName="증분 FCF" barTone="var(--series-2)" height={200} />
        </Panel>
      </div>

      <div className="grid g-7-5">
        <Panel flush title="포함 과제와 가정" sub={`${ucs.length}개 · ${axCatalog.version}`}>
          <div className="tbl-wrap">
            <table className="tbl dense">
              <thead>
                <tr>
                  <th>과제</th>
                  <th className="num">투자(최빈)</th>
                  <th className="num">성공 확률</th>
                  <th className="num">지연·램프업</th>
                  <th>근거</th>
                </tr>
              </thead>
              <tbody>
                {ucs.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <span className="mono muted small">{u.id}</span> {u.name}
                    </td>
                    <td className="num">{eok(u.capex[1])}</td>
                    <td className="num">{pct(u.p_success, 0)}</td>
                    <td className="num">
                      {u.lag_years}년 · {u.ramp_years}년
                    </td>
                    <td>
                      <GradeChip grade={u.grade} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <div className="stack">
          <Panel title="수렴 진단" sub="누적 표본 수별 평균 가치 증분 ±1.96 표준오차">
            <Convergence points={run.convergence} format={(v) => num(v / 10000, 2) + '조'} />
          </Panel>
          <Panel title="실행 메타">
            <KV
              items={[
                ['기준선', `${run.base.roic ? pct(run.base.roic) : ''} ROIC · 내재 PBR ${mult(run.base.pbr)}`],
                ['자본배분 레버', run.config.nonop_sold ? `비영업자산 ${eok(run.config.nonop_sold)} 현금화` : '없음'],
                ['자본비용 레버', run.config.wacc_bp ? `${run.config.wacc_bp}bp` : '없음'],
                ['시장 여건', run.config.margin_shift ? `영업이익률 ${pp(run.config.margin_shift)}` : '기준'],
                ['재현', <span className="mono small">python -m valueup … --seed {run.config.seed}</span>],
              ]}
            />
          </Panel>
        </div>
      </div>
      <Callout tone="warn">
        <b>해석 한계.</b> 과제 효과는 D등급 가정이며 과제 간 상관은 반영하지 않았습니다(독립 추출). 가치 동인 공식은 신규 투자 수익률이 ROIC와 같다고 둡니다. 사업장 데이터로 효과 계수를 보정하기 전에는
        중앙값보다 범위를 인용하십시오.
      </Callout>
    </div>
  )
}
