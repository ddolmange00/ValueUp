import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { agmActions, agmData, useAgm } from '../../app/agmStore'
import { HUNDRED_DAYS, SEAH } from '../../data/agm'
import { OZ_PER_TONNE, sensitivity } from '../../engine/rim'
import { Button, Callout, Panel, SectionLabel, Stat } from '../../components/ui'
import { eok } from '../../lib/format'
import { AgmPage, tone, wonS } from './shared'

function RampCurve({ months }: { months: number }) {
  // Concept only: utilization over time with and without AI support.
  const W = 520
  const H = 180
  const m = { l: 36, r: 12, t: 12, b: 28 }
  const T = 24
  const x = (t: number) => m.l + (t / T) * (W - m.l - m.r)
  const y = (u: number) => m.t + (1 - u) * (H - m.t - m.b)
  const pts = (len: number) =>
    Array.from({ length: 49 }, (_, i) => {
      const t = (i / 48) * T
      const u = t >= len ? 1 : 0.35 + 0.65 * (1 - Math.pow(1 - t / len, 2))
      return [x(t), y(u)] as const
    })
  const curve = (len: number) => pts(len).map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join(' ')
  const base = 18
  const fast = Math.max(3, base - months)
  const area = [...pts(fast), ...pts(base).reverse()].map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join(' ') + ' Z'
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="램프업 곡선 개념도" style={{ width: '100%', height: 'auto' }}>
      <line x1={m.l} x2={W - m.r} y1={y(1)} y2={y(1)} stroke="var(--line-strong)" strokeDasharray="4 4" />
      <text x={W - m.r} y={y(1) - 4} textAnchor="end" style={{ fontSize: 10, fill: 'var(--ink-3)' }}>
        설계 용량
      </text>
      <path d={area} fill="var(--accent-soft)" />
      <path d={curve(base)} fill="none" stroke="var(--ink-4)" strokeWidth={1.5} />
      <path d={curve(fast)} fill="none" stroke="var(--accent)" strokeWidth={2} />
      <line x1={m.l} x2={W - m.r} y1={y(0)} y2={y(0)} stroke="var(--line)" />
      {[0, 6, 12, 18, 24].map((t) => (
        <text key={t} x={x(t)} y={H - 10} textAnchor="middle" style={{ fontSize: 10, fill: 'var(--ink-3)' }}>
          {t}개월
        </text>
      ))}
      <text x={x(fast) + 4} y={y(0.6)} style={{ fontSize: 10.5, fill: 'var(--accent)' }}>
        AI 지원
      </text>
      <text x={x(base) - 4} y={y(0.45)} textAnchor="end" style={{ fontSize: 10.5, fill: 'var(--ink-3)' }}>
        일반 램프업
      </text>
    </svg>
  )
}

export default function AgmProcess() {
  const { state } = useAgm()
  const nav = useNavigate()
  const [onM, setOnM] = useState(3)
  const [cruM, setCruM] = useState(3)
  const t = agmData.TAX / 100
  const onV = sensitivity(state, { ruOn: onM }, agmData)
  const cruV = sensitivity(state, { ruCru: cruM }, agmData)
  const agRows = [0.05, 0.1, 0.2].map((dr) => {
    const tonnes = (agmData.AGCAP * dr) / 100
    const pre = (tonnes * OZ_PER_TONNE * state.ag * agmData.FX0) / 1e8
    return { dr, tonnes, pre, ps: sensitivity(state, { axAg: dr }, agmData) }
  })

  return (
    <AgmPage
      title="공정 AI 실행안"
      desc="데모 리포트 4장(차별점). 전략 컨설팅은 보고서에서 끝나지만, 첨단소재밸류업AX팀은 세아창원특수강에서 공정 AI 4건을 직접 수행했습니다. 철강과 비철 제련은 원료 투입 → 열·화학 공정 → 정제 → 회수의 구조가 같습니다. 현 운영 수준을 먼저 인정하고, 그 위에 데이터로 더할 수 있는 좁고 정확한 개선만 제시합니다."
    >
      <SectionLabel>출발점 인정 · 이미 높은 수준</SectionLabel>
      <div className="stats">
        <Stat label="아연 회수율" value="98~99%" sub="세계 유일 아연·연·동 통합 공정" grade="B" />
        <Stat label="전력 자가 발전" value="약 75%" sub="LNG 발전 누적 절감 약 2,580억원" grade="B" />
        <Stat label="은 생산능력" value={`${agmData.AGCAP.toLocaleString()}톤/년`} sub="매출의 30% 이상이 은" grade="B" />
        <Stat label="온산 생산" value="아연 63만톤" sub="연(납) 44.5만톤 · 호주 SMC 태양광 25%" grade="B" />
      </div>

      <div className="grid g2">
        <Panel title="신규 설비 램프업 · 가장 좋은 진입점" sub="새 설비가 설계 용량에 닿기까지의 기간. 투자비는 다 들었는데 이익은 덜 나므로 몇 달만 줄여도 회수가 앞당겨진다">
          <RampCurve months={onM} />
          <div className="small muted" style={{ marginTop: 6 }}>
            개념도. 실제 곡선은 회사의 램프업 계획이 있어야 그린다. 칠한 면적이 앞당긴 이익이다.
          </div>
          <div className="stack" style={{ marginTop: 12 }}>
            <div className="agm-lever">
              <label className="row between small" htmlFor="ru-on">
                <span>온산 동 건식제련소 (3.5만톤, 2026년) · 단축</span>
                <span className="mono">{onM}개월</span>
              </label>
              <input id="ru-on" type="range" min={0} max={12} step={1} value={onM} onChange={(e) => setOnM(+e.target.value)} />
              <span className="hint">
                {onM}개월 × 연 설계 이익 {eok(agmData.RUON)}(D) ÷ 12 × 가동률 부족분 {agmData.RUGAP}%(D) × (1 − 세율) → 세후 약 {eok((onM * agmData.RUON * agmData.RUGAP * (1 - t)) / 1200)} · 주당{' '}
                <span className={tone(onV)}>{wonS(onV)}</span>
              </span>
            </div>
            <div className="agm-lever">
              <label className="row between small" htmlFor="ru-cru">
                <span>크루서블 (연 110만톤 원료, 2029년) · 단축</span>
                <span className="mono">{cruM}개월</span>
              </label>
              <input id="ru-cru" type="range" min={0} max={12} step={1} value={cruM} onChange={(e) => setCruM(+e.target.value)} />
              <span className="hint">
                정상 가동 이익(투자 × ROIC {state.croic}%) 기준, 귀속 비율·가동 시점 할인 반영 · 주당 <span className={tone(cruV)}>{wonS(cruV)}</span>
              </span>
            </div>
            <Button
              size="sm"
              onClick={() => {
                agmActions.replace({ ...state, ruOn: onM, ruCru: cruM })
                nav('/w/kz/agm/engine')
              }}
            >
              이 단축 개월을 엔진 시나리오에 적용
            </Button>
          </div>
        </Panel>
        <div className="stack">
          <Panel title="왜 가장 좋은 진입점인가">
            <ul style={{ margin: 0, paddingLeft: 16, display: 'grid', gap: 4 }} className="small">
              <li>정치색이 가장 엷다. 누가 경영하든 회사에 이롭다. 고려아연 자체도 고객이 될 수 있다.</li>
              <li>새 공장은 굳어진 관행이 없어 처음부터 데이터 기반 운영을 심기 쉽다.</li>
              <li>성과가 "설계 용량 도달까지 몇 개월"로 바로 비교된다.</li>
              <li>세아에서 한 공정 최적화·예지보전 경험이 그대로 쓰인다.</li>
            </ul>
          </Panel>
          <Panel title="AI가 돕는 방식">
            <ol style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4 }} className="small">
              <li>온산 수십 년 운전 데이터로 학습한 모델을 새 공장에 옮겨 쓴다(전이학습).</li>
              <li>온산 유사 설비와 비교해 가동 초기 이상 징후를 조기에 잡는다.</li>
              <li>원료 품위가 바뀔 때 숙련자의 조정을 AI가 추천해 현지 인력을 돕는다.</li>
              <li>숙련 기술자의 판단을 운전 규칙과 모델로 남겨 인력이 바뀌어도 지식을 유지한다.</li>
            </ol>
          </Panel>
          <Callout tone="warn">
            <SectionLabel>현실적 범위</SectionLabel>
            크루서블 같은 대형 프로젝트는 설비 공급사와 대형 엔지니어링사가 운영 지원을 맡을 가능성이 높다. 팀은 전체가 아니라 부산물 회수나 전해 공정처럼 특정 공정의 AI 운전 지원으로 들어간다.
          </Callout>
        </div>
      </div>

      <Panel flush title="귀금속·희소금속 부산물 회수율" sub="연간 처리 금속량 × Δ회수율 × 금속 가격. 작은 개선 폭을 정확한 숫자로 보여주는 것이 '원가 30% 절감'보다 신뢰를 얻는다">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>은 회수율 개선</th>
                <th className="num">추가 생산</th>
                <th className="num">세전 이익 (현재 은 ${state.ag}/oz)</th>
                <th className="num">주당가치</th>
              </tr>
            </thead>
            <tbody>
              {agRows.map((r, i) => (
                <tr key={r.dr}>
                  <td>
                    +{r.dr}%p <span className="muted small">{['보수', '기준', '낙관'][i]}</span>
                  </td>
                  <td className="num mono">{r.tonnes.toFixed(2)}톤/년</td>
                  <td className="num mono">{eok(r.pre)}</td>
                  <td className={`num ${tone(r.ps)}`}>{wonS(r.ps)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="panel-body small muted">안티모니·인듐 등 다른 부산물은 생산량·단가를 확인한 뒤 같은 식으로 추가합니다. 은 가격은 밸류업 엔진의 시장 가정을 따릅니다.</div>
      </Panel>

      <div className="grid g-7-5">
        <Panel flush title="세아창원특수강 공정 AI 4건 → 제련 공정 대응" sub="같은 방법론이 어디에 이어지는가">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>세아 과제</th>
                  <th>방법론</th>
                  <th>고려아연 적용처</th>
                </tr>
              </thead>
              <tbody>
                {SEAH.map((x) => (
                  <tr key={x.task}>
                    <td className="strong nowrap">{x.task}</td>
                    <td className="small">{x.method}</td>
                    <td className="small">{x.smelter}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="panel-body small muted">각 과제의 정량 성과(개선 폭)를 넣어 "제련 공정 적용 시 개선 범위"로 환산하는 것이 11~12월 작업입니다.</div>
        </Panel>
        <Panel title="첫 100일 계획" sub="인수 후 모듈 ⑤">
          <div className="timeline">
            {HUNDRED_DAYS.map((h) => (
              <div key={h.k} className="tl-item">
                <span className="dot accent" />
                <div>
                  <div className="t">
                    <span className="mono muted">{h.k}</span> {h.t}
                  </div>
                  <div className="s">{h.s}</div>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </AgmPage>
  )
}
