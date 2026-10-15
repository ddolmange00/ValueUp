import { useState } from 'react'
import { useAgm } from '../../app/agmStore'
import { AGM_TREE, MODULES, ROLE, nodeById, type AgmNode } from '../../data/agm'
import { Callout, Chip, Panel, SectionLabel, Segmented } from '../../components/ui'
import { AgmPage, man, tone } from './shared'
import { nodeImpact } from './Tree'

type F = 'all' | 'core' | 'edge'

function Card({ n, state }: { n: AgmNode; state: Record<string, number> }) {
  const p = n.plan!
  const imp = nodeImpact(n, state)
  return (
    <article className="agm-card">
      <div className="head">
        <span className="ttl">{n.title}</span>
        {imp && (
          <span style={{ textAlign: 'right' }}>
            <span className={`eff ${tone(imp.base)}`}>{man(imp.base)}</span>
            <span className="tiny muted" style={{ display: 'block' }}>
              기준 · 범위 {imp.lo != null ? `${man(imp.lo)} ~ ${man(imp.hi!)}` : '—'}
            </span>
          </span>
        )}
      </div>
      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
        <span className="tiny muted">{nodeById(n.parent!)?.title}</span>
        {n.role && <Chip tone={ROLE[n.role].tone}>{ROLE[n.role].label}</Chip>}
        {n.module && <Chip outline>모듈 {n.module.slice(1)} · {MODULES[n.module].name}</Chip>}
      </div>
      <dl>
        <dt>문제</dt>
        <dd>{p.problem}</dd>
        <dt>실행</dt>
        <dd className="strong">{p.action}</dd>
        <dt>KPI</dt>
        <dd>{p.kpi}</dd>
        <dt>검증</dt>
        <dd>{p.verify}</dd>
        <dt>기간</dt>
        <dd>{p.by}</dd>
        {imp && (
          <>
            <dt>가정</dt>
            <dd className="small muted">{imp.label} · 동인 하나만 바꾼 값</dd>
          </>
        )}
      </dl>
    </article>
  )
}

export default function AgmPlan() {
  const { state } = useAgm()
  const [f, setF] = useState<F>('all')
  const cards = AGM_TREE.filter((n) => n.plan && (f === 'all' || n.role === f))
  const kpis = AGM_TREE.filter((n) => n.kind === 'branch' && n.kpi)
  return (
    <AgmPage
      title="KPI · 실행 계획"
      desc="운영 개선 항목마다 문제 · 실행 · KPI · 검증 방법 · 기간을 한 장으로 정리합니다. 인수 전에는 '실행 계획이 구체적이다'를 보여주는 증거로 쓰고, 인수 후에는 모듈 ④ KPI 대시보드와 ⑤ 실행 모니터링의 출발점이 됩니다. 효과는 엔진에서 실시간으로 계산한 보수·기준·낙관 범위입니다."
    >
      <div className="row between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <span className="small muted">카드 {cards.length}장 · 효과는 하나씩 따로 계산한 값이라 더하면 실제 합계와 조금 다릅니다</span>
        <Segmented<F>
          value={f}
          onChange={setF}
          options={[
            { id: 'all', label: '전체' },
            { id: 'core', label: '데모 본론' },
            { id: 'edge', label: '공정 AI 차별점' },
          ]}
        />
      </div>
      <div className="agm-cards">
        {cards.map((n) => (
          <Card key={n.id} n={n} state={state} />
        ))}
      </div>
      <Panel flush title="KPI 대시보드 초안 (모듈 ④)" sub="주주 공개용 분기 KPI 후보. 인수 후 공장·자회사 운영 데이터로 채운다">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>영역</th>
                <th>KPI</th>
                <th>공개 주기</th>
              </tr>
            </thead>
            <tbody>
              {kpis.map((n) => (
                <tr key={n.id}>
                  <td className="strong nowrap">{n.title}</td>
                  <td className="small">{n.kpi}</td>
                  <td className="small">분기</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Callout>
        <SectionLabel>톤</SectionLabel>
        현 경영진의 운영 성과를 인정하면서 "그 위에 데이터로 더할 수 있는 것"을 제시한다. 공정 원가 영역은 주총 전 설득 무기보다 인수 후 실행 계획이 구체적이라는 증거로 쓴다.
      </Callout>
    </AgmPage>
  )
}
