import { useState } from 'react'
import { useAgm } from '../../app/agmStore'
import { AGM_TREE, MBK_LABEL, nodeById, tier, type AgmNode } from '../../data/agm'
import { Callout, Chip, Panel, SectionLabel, Segmented } from '../../components/ui'
import { AgmPage, man, tone } from './shared'
import { nodeImpact } from './Tree'

type Aud = 'all' | 'inst' | 'retail'

const MESSAGES = [
  { t: '격차는 시세가 아니라 자본 효율에서 난다', k: 'ROE 8.7% → 15.3%', p: '주가가 전제하는 ROE와 실제 ROE 사이 6.6%p 중 영업외 유출, 재고, 저수익 신사업, 비핵심 자산은 회사가 고칠 수 있다. 은 가격으로 메운 격차는 시세가 꺾이면 사라진다.' },
  { t: '같은 엔진, 같은 가정에서 우리 안이 더 높다', k: '공정 비교 화면', p: '은 가격, 크루서블, 소재 전환 목표를 양쪽 똑같이 두고 통제 가능한 레버만 다르게 했을 때의 차이.' },
  { t: '주주 몫을 지키는 원칙을 문서로 약속한다', k: '보증 55억$ · 워런트 34.5%', p: '신주 할인 발행, 미국 측 워런트, JV 수수료, 지급 보증은 주당 몫을 줄이는 갈래다. 금액 상한, 이사회 승인 요건, 공시 주기를 정관이나 이사회 규정으로 묶는다.' },
]

function Card({ n, state }: { n: AgmNode; state: Record<string, number> }) {
  const p = n.pledge!
  const imp = nodeImpact(n, state)[0]
  const t = tier(n)
  return (
    <article className="agm-card">
      <div className="head">
        <span className="ttl">{n.title}</span>
        {imp ? (
          <span style={{ textAlign: 'right' }}>
            <span className={`eff ${tone(imp.v)}`}>{man(imp.v)}</span>
            <span className="tiny muted" style={{ display: 'block' }}>
              {imp.v < 0 ? '장치가 막을 위험 노출' : '기대 효과'}
            </span>
          </span>
        ) : (
          <span className="tiny muted">수치 효과 없음 · 장치</span>
        )}
      </div>
      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
        <span className="tiny muted">{nodeById(n.parent!)?.title}</span>
        {t && <Chip tone={t.tone}>{t.label}</Chip>}
        {n.mbk === 'raised' && (
          <Chip tone="accent" outline>
            {MBK_LABEL.raised}
          </Chip>
        )}
        {n.audience?.map((a) => (
          <Chip key={a} outline>
            {a === 'inst' ? '기관' : '일반주주'}
          </Chip>
        ))}
      </div>
      <dl>
        <dt>문제</dt>
        <dd>{p.problem}</dd>
        <dt>공약</dt>
        <dd className="strong">{p.commit}</dd>
        <dt>KPI</dt>
        <dd>{p.kpi}</dd>
        <dt>책임</dt>
        <dd>{p.owner}</dd>
        <dt>기한</dt>
        <dd>{p.by}</dd>
        {imp && (
          <>
            <dt>효과</dt>
            <dd className="mono small">
              {imp.label} · 레버 단독, 엔진 현재 시나리오 기준
            </dd>
          </>
        )}
      </dl>
    </article>
  )
}

export default function AgmPledges() {
  const { state } = useAgm()
  const [aud, setAud] = useState<Aud>('all')
  const cards = AGM_TREE.filter((n) => n.pledge && (aud === 'all' || n.audience?.includes(aud)))
  const sum = cards.reduce((a, n) => a + (n.kind === 'ctl' ? Math.max(0, nodeImpact(n, state)[0]?.v ?? 0) : 0), 0)
  return (
    <AgmPage
      title="공약 카드"
      desc="엔진의 마지막 출력은 숫자가 아니라 '이렇게 운영하겠다'는 약속입니다. 주총 핵심 동인마다 문제·공약·KPI·책임·기한을 한 장으로 만들고, 효과는 엔진에서 실시간으로 계산합니다. 효과는 레버 하나씩 따로 계산한 값이라 더하면 실제 합계와 조금 다릅니다."
    >
      <div className="row between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <span className="small muted">
          카드 {cards.length}장 · 경영 통제 가능 카드 기대 효과의 단순 합 <span className={`mono ${tone(sum)}`}>{man(sum)}</span>
        </span>
        <Segmented<Aud>
          value={aud}
          onChange={setAud}
          options={[
            { id: 'all', label: '전체' },
            { id: 'inst', label: '기관투자자용' },
            { id: 'retail', label: '일반주주용' },
          ]}
        />
      </div>
      {aud !== 'all' && (
        <Callout tone="info">
          {aud === 'inst'
            ? '기관투자자·의결권 자문사는 ROE 경로, 자본배치 원칙, 이사회 독립성, 희석 방지 장치, 공시 품질을 봅니다. 근거 없는 자본비용 하락 가정과 시세로 부풀린 목표는 피합니다.'
            : '일반주주는 배당·소각과 "내 몫이 줄지 않는가"를 봅니다. 숫자는 세 개 이내, 전문 용어 없이 한 장으로 씁니다.'}
        </Callout>
      )}
      <div className="agm-cards">
        {cards.map((n) => (
          <Card key={n.id} n={n} state={state} />
        ))}
      </div>
      <Panel title="주총 핵심 메시지 3개" sub="트리를 그대로 보여주기보다 트리에서 나온 주장을 한 장씩 쓴다">
        <div className="grid g3">
          {MESSAGES.map((m, i) => (
            <div key={i} className="stack" style={{ gap: 4 }}>
              <SectionLabel>
                {i + 1}. {m.t}
              </SectionLabel>
              <div className="mono strong">{m.k}</div>
              <div className="small muted">{m.p}</div>
            </div>
          ))}
        </div>
      </Panel>
    </AgmPage>
  )
}
