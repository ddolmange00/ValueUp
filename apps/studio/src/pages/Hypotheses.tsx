import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useShell } from '../app/context'
import { kz } from '../data'
import { BRANCHES, HYPOTHESES, ROOT_QUESTION, type HypStatus, type Hypothesis } from '../data/hypotheses'
import { CLAIM_STATUS } from '../data/labels'
import { Avatar, Callout, Chip, KV, PageHeader, Panel, SectionLabel } from '../components/ui'

const STATUS_TONE: Record<HypStatus, 'neutral' | 'info' | 'warn' | 'pos' | 'accent' | 'neg'> = {
  '데이터 대기': 'neutral',
  '검증 설계': 'info',
  '근거 수집 중': 'warn',
  '절차 모니터링': 'info',
  채택: 'pos',
  '부분 채택': 'accent',
  기각: 'neg',
}

function Evidence({ h, wid }: { h: Hypothesis; wid: string }) {
  if (!h.evidence.length) return <span className="muted small">아직 없음</span>
  return (
    <div className="tag-list">
      {h.evidence.map((e) => {
        if (e.kind === 'claim') {
          const c = kz.claims.find((x) => x.id === e.ref)
          return (
            <Link key={e.ref} to={`/w/kz/claims?focus=${e.ref}`} className={`chip ${c ? CLAIM_STATUS[c.status].tone : ''} mono`} title={c?.text_ko}>
              {e.ref}
            </Link>
          )
        }
        if (e.kind === 'run')
          return (
            <Link key={e.ref} to={`/w/${wid}/runs/${e.ref}`} className="chip accent mono">
              {e.ref}
            </Link>
          )
        return (
          <Chip key={e.ref} outline>
            {e.label ?? e.ref}
          </Chip>
        )
      })}
    </div>
  )
}

export default function Hypotheses() {
  const { workspace } = useShell()
  const [params] = useSearchParams()
  const list = HYPOTHESES[workspace.id]
  const [sel, setSel] = useState(params.get('focus') ?? list[3]?.id ?? 'H1')
  const h = list.find((x) => x.id === sel) ?? list[0]
  const isKz = workspace.id === 'kz'
  return (
    <div className="page">
      <PageHeader
        eyebrow={<span className="mono">{workspace.code}</span>}
        title="이슈·가설"
        desc="핵심 질문을 겹치지 않는 가지로 나누고, 가지마다 검증 가능한 가설과 반대 가설을 함께 세웁니다. 판정은 데이터가 하고, 반대 가설이 기각되기 전에는 채택하지 않습니다."
        meta={
          <>
            <span>가설 {list.length}</span>
            <span>
              {Object.entries(
                list.reduce<Record<string, number>>((a, x) => {
                  a[x.status] = (a[x.status] ?? 0) + 1
                  return a
                }, {}),
              )
                .map(([k, v]) => `${k} ${v}`)
                .join(' · ')}
            </span>
          </>
        }
      />
      <Panel title="이슈 트리" sub="가설을 누르면 아래에 상세가 열립니다">
        <div className="tbl-wrap">
          <div style={{ display: 'grid', gridTemplateColumns: '220px minmax(0, 1fr)', gap: 0, minWidth: 820 }}>
            <div style={{ display: 'grid', alignItems: 'center', paddingRight: 16 }}>
              <div className="panel" style={{ padding: 12, background: 'var(--ink)', color: 'var(--bg)', borderColor: 'var(--ink)' }}>
                <div className="tiny" style={{ opacity: 0.7 }}>핵심 질문</div>
                <div style={{ fontWeight: 600, lineHeight: 1.45 }}>{ROOT_QUESTION[workspace.id]}</div>
              </div>
            </div>
            <div style={{ borderLeft: '1px solid var(--line-strong)', display: 'grid', gap: 10, padding: '4px 0' }}>
              {BRANCHES.map((b) => {
                const hs = list.filter((x) => x.branch === b.id)
                if (!hs.length) return null
                return (
                  <div key={b.id} style={{ display: 'grid', gridTemplateColumns: '200px minmax(0,1fr)', alignItems: 'center' }}>
                    <div className="row" style={{ gap: 0 }}>
                      <span style={{ width: 16, height: 1, background: 'var(--line-strong)' }} />
                      <div className="panel" style={{ padding: '7px 10px', flex: 1 }}>
                        <div className="row between">
                          <span className="strong small">{b.label}</span>
                          <span className="mono tiny muted">{b.id}</span>
                        </div>
                        <div className="tiny muted">{b.question}</div>
                      </div>
                    </div>
                    <div style={{ display: 'grid', gap: 6, paddingLeft: 16, borderLeft: '1px dashed var(--line)', marginLeft: 12 }}>
                      {hs.map((x) => (
                        <button
                          key={x.id}
                          onClick={() => setSel(x.id)}
                          className="panel"
                          style={{
                            textAlign: 'left',
                            padding: '7px 10px',
                            display: 'grid',
                            gridTemplateColumns: '30px minmax(0,1fr) auto',
                            gap: 8,
                            alignItems: 'center',
                            cursor: 'pointer',
                            borderColor: x.id === sel ? 'var(--accent)' : undefined,
                            boxShadow: x.id === sel ? '0 0 0 1px var(--accent)' : undefined,
                          }}
                        >
                          <span className="mono small muted">{x.id}</span>
                          <span className="small">{x.statement}</span>
                          <Chip tone={STATUS_TONE[x.status]}>{x.status}</Chip>
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </Panel>
      <div className="grid g-7-5">
        <Panel
          title={
            <span>
              <span className="mono muted">{h.id}</span> {h.statement}
            </span>
          }
          sub={BRANCHES.find((b) => b.id === h.branch)?.label}
          actions={<Chip tone={STATUS_TONE[h.status]}>{h.status}</Chip>}
        >
          <div className="stack">
            <KV
              items={[
                ['반대 가설', h.counter],
                ['검증 방법', h.test],
                ['필요 데이터', h.data.join(' · ')],
                ['담당', <span className="row"><Avatar initials={h.owner} /></span>],
              ]}
            />
            {h.result && (
              <Callout tone={h.status === '기각' ? 'neg' : h.status === '채택' ? 'accent' : 'info'}>
                <b>판정 근거.</b> {h.result}
              </Callout>
            )}
            <div>
              <SectionLabel>연결된 근거</SectionLabel>
              <Evidence h={h} wid={workspace.id} />
            </div>
          </div>
        </Panel>
        <Panel title="판정 규칙">
          <div className="stack small">
            <div>
              <span className="strong">채택</span> · 사전에 정한 검정에서 가설 방향으로 유의하고, 반대 가설이 같은 데이터로 기각됨
            </div>
            <div>
              <span className="strong">부분 채택</span> · 방향은 맞지만 크기가 가정(D)에 크게 의존
            </div>
            <div>
              <span className="strong">기각</span> · 데이터가 반대 방향을 가리키거나 효과가 기준 미달
            </div>
            <div className="divider" />
            {isKz ? (
              <Callout tone="warn">
                지배구조 관련 가설(H4·H5·H6·H8)은 당사자 자료가 대부분입니다. 공시·의결권 행사 내역 같은 1차 근거가 연결되기 전에는 '근거 수집 중'에서 넘어가지 않습니다.
              </Callout>
            ) : (
              <Callout>시연 워크스페이스의 판정은 합성 데이터에 대한 것입니다.</Callout>
            )}
          </div>
        </Panel>
      </div>
    </div>
  )
}
