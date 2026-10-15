import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { agmData, useAgm } from '../../app/agmStore'
import {
  AGM_TREE,
  CONTROL_LABEL,
  MBK_LABEL,
  SCORE_AXES,
  STATUS_LABEL,
  childrenOf,
  nodeById,
  tier,
  weightedScore,
  type AgmNode,
} from '../../data/agm'
import { sensitivity, type AgmState } from '../../engine/rim'
import { Callout, Chip, KV, Panel, SectionLabel, Segmented } from '../../components/ui'
import { AgmPage, GradeOf, man, tone, wonS } from './shared'

type Filter = 'all' | 'core' | 'new' | 'mbk'

export function guaranteePerShare(): number {
  return -(agmData.GUAR * 1e8 * agmData.FX0) / (agmData.SH * 1e4)
}

export function nodeImpact(n: AgmNode, state: AgmState): { label: string; v: number }[] {
  const out: { label: string; v: number }[] = []
  if (n.set) out.push({ label: n.setLabel ?? '', v: sensitivity(state, n.set, agmData) })
  if (n.set2) out.push({ label: n.set2.label, v: sensitivity(state, n.set2.set, agmData) })
  if (n.tail === 'guarantee') out.push({ label: '보증 전액 이행 시', v: guaranteePerShare() })
  return out
}

function matches(n: AgmNode, f: Filter): boolean {
  if (f === 'all' || n.kind === 'root' || n.kind === 'branch') return true
  if (f === 'core') return tier(n)?.label === '주총 핵심'
  if (f === 'new') return n.status === 'new' || n.status === 'boost' || n.status === 'split'
  return n.mbk === 'raised'
}

function inherit(n: AgmNode, key: 'formula' | 'kpi' | 'q'): string | undefined {
  let p: AgmNode | undefined = n
  while (p) {
    if (p[key]) return p[key]
    p = p.parent ? nodeById(p.parent) : undefined
  }
  return undefined
}

function Node({ n, state, sel, onSel, filter }: { n: AgmNode; state: AgmState; sel: string; onSel: (id: string) => void; filter: Filter }) {
  const kids = childrenOf(n.id)
  const imp = nodeImpact(n, state)[0]
  const t = tier(n)
  return (
    <div className="agm-br">
      <button type="button" className={`agm-node ${n.kind}${matches(n, filter) ? '' : ' dim'}`} aria-pressed={sel === n.id} onClick={() => onSel(n.id)}>
        <span className="t">{n.title}</span>
        <span className="m">{n.sub}</span>
        {imp && (
          <span className={`s ${tone(imp.v)}`}>
            {imp.label} → {man(imp.v)}
          </span>
        )}
        {!imp && n.proposal && <span className="s muted">레버 설계 중</span>}
        {(n.status === 'new' || t) && n.kind !== 'branch' && n.kind !== 'root' && (
          <span className="tags">
            {n.status && n.status !== 'keep' && <Chip tone={n.status === 'new' ? 'info' : 'neutral'}>{STATUS_LABEL[n.status]}</Chip>}
            {t && n.kind !== 'ext' && <Chip tone={t.tone}>{t.label}</Chip>}
          </span>
        )}
      </button>
      {kids.length > 0 && (
        <div className="agm-kids">
          {kids.map((k) => (
            <Node key={k.id} n={k} state={state} sel={sel} onSel={onSel} filter={filter} />
          ))}
        </div>
      )}
    </div>
  )
}

function Detail({ n, state }: { n: AgmNode; state: AgmState }) {
  const imp = nodeImpact(n, state)
  const w = weightedScore(n.score)
  const t = tier(n)
  const items: [React.ReactNode, React.ReactNode][] = [
    ['무엇인가', n.def],
    ['계산식', inherit(n, 'formula') ?? '—'],
    [
      '주당 영향',
      imp.length ? (
        <span className="stack" style={{ gap: 2 }}>
          {imp.map((x) => (
            <span key={x.label} className={`mono ${tone(x.v)}`}>
              {x.label}: {wonS(x.v)}
            </span>
          ))}
        </span>
      ) : n.kind === 'branch' || n.kind === 'root' ? (
        '하위 동인의 합'
      ) : (
        '레버 없음'
      ),
    ],
  ]
  if (n.set) items.push(['엔진 레버', <span className="mono">{Object.keys({ ...n.set, ...n.set2?.set }).join(', ')}</span>])
  if (n.proposal) items.push(['구현 계획', n.proposal])
  items.push(['주총 추적 지표', inherit(n, 'kpi') ?? '—'])
  items.push(['회사에 던질 질문', inherit(n, 'q') ?? '—'])
  if (n.grade) items.push(['출처 등급', <GradeOf g={n.grade} />])
  if (n.claims?.length)
    items.push([
      '주장 레지스터',
      <span className="tag-list">
        {n.claims.map((c) => (
          <Link key={c} to="/w/kz/claims" className="chip mono outline" title="주장·근거 레지스터에서 보기">
            {c}
          </Link>
        ))}
      </span>,
    ])
  if (n.hyps?.length)
    items.push([
      '가설',
      <span className="tag-list">
        {n.hyps.map((h) => (
          <Link key={h} to="/w/kz/hypotheses" className="chip mono outline">
            {h}
          </Link>
        ))}
      </span>,
    ])
  return (
    <Panel
      title={n.title}
      sub={
        <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {(n.kind === 'ctl' || n.kind === 'part' || n.kind === 'ext') && <Chip tone={n.kind === 'ctl' ? 'pos' : n.kind === 'part' ? 'warn' : 'neutral'}>{CONTROL_LABEL[n.kind]}</Chip>}
          {n.status && <Chip tone={n.status === 'new' ? 'info' : 'neutral'}>{STATUS_LABEL[n.status]}</Chip>}
          {t && <Chip tone={t.tone}>{t.label}{w != null ? ` · ${w}점` : ''}</Chip>}
          {n.mbk && <Chip tone={n.mbk === 'raised' ? 'accent' : 'neutral'} outline>{MBK_LABEL[n.mbk]}</Chip>}
          {n.audience?.map((a) => (
            <Chip key={a} outline>
              {a === 'inst' ? '기관' : '일반주주'}
            </Chip>
          ))}
        </span>
      }
    >
      <div className="grid g-7-5">
        <KV items={items} />
        <div className="stack">
          {n.score && (
            <>
              <SectionLabel>선별 점수 (1차 의견)</SectionLabel>
              <table className="tbl">
                <tbody>
                  {SCORE_AXES.map((a, i) => (
                    <tr key={a.key}>
                      <td className="small">
                        {a.key}. {a.label} <span className="muted">×{a.w}</span>
                      </td>
                      <td className="num">{'●'.repeat(n.score![i]) + '○'.repeat(3 - n.score![i])}</td>
                      <td className="num mono">{n.score![i] * a.w}</td>
                    </tr>
                  ))}
                  <tr>
                    <td className="strong">합계</td>
                    <td />
                    <td className="num strong mono">{w} / 30</td>
                  </tr>
                </tbody>
              </table>
            </>
          )}
          {n.pledge && (
            <Callout tone="accent">
              <SectionLabel>공약 카드</SectionLabel>
              {n.pledge.commit}
              <div className="tiny muted" style={{ marginTop: 4 }}>
                {n.pledge.owner} · {n.pledge.by}
              </div>
            </Callout>
          )}
        </div>
      </div>
    </Panel>
  )
}

export default function AgmTree() {
  const { state } = useAgm()
  const [sel, setSel] = useState('root')
  const [filter, setFilter] = useState<Filter>('all')
  const root = AGM_TREE[0]
  const n = nodeById(sel) ?? root

  const scored = useMemo(
    () =>
      AGM_TREE.filter((x) => x.score)
        .map((x) => ({ n: x, w: weightedScore(x.score)!, imp: nodeImpact(x, state)[0] }))
        .sort((a, b) => b.w - a.w),
    [state],
  )
  const bars = useMemo(() => {
    const rows: { n: AgmNode; label: string; v: number }[] = []
    for (const x of AGM_TREE) for (const i of nodeImpact(x, state)) rows.push({ n: x, label: i.label, v: i.v })
    return rows.sort((a, b) => Math.abs(b.v) - Math.abs(a.v))
  }, [state])
  const MAX = 400000

  return (
    <AgmPage
      title="가치 동인 트리 v0.3"
      desc="교수님 리뷰를 반영해 다섯 갈래를 여섯 갈래로 다시 짰습니다. 잘하는 제련 본업은 기준선으로 내리고, 신사업 저수익·영업외 누수·주주 몫 유출 같은 약점 갈래를 앞에 세웠습니다. 주당 영향은 밸류업 엔진의 현재 시나리오 위에서 레버 하나만 바꿔 실시간으로 계산합니다."
    >
      <div className="row between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="agm-legend">
          <span>
            <i style={{ background: 'var(--pos)' }} />
            경영 통제 가능: 공약 대상
          </span>
          <span>
            <i style={{ background: 'var(--warn)' }} />
            부분 통제: 실행·협상에 달림
          </span>
          <span>
            <i style={{ background: 'var(--ink-4)' }} />
            외부 변수: 계획안 평가에서 분리
          </span>
        </div>
        <Segmented<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'all', label: '전체' },
            { id: 'core', label: '주총 핵심' },
            { id: 'new', label: '신규·보강' },
            { id: 'mbk', label: 'MBK 측 제기' },
          ]}
        />
      </div>
      <Panel flush>
        <div className="agm-tree" style={{ padding: 16 }}>
          <Node n={root} state={state} sel={sel} onSel={setSel} filter={filter} />
        </div>
      </Panel>
      <Detail n={n} state={state} />

      <div className="grid g2">
        <Panel flush title="선별 채점표" sub="점수 = 약점×3 + 주당 영향×2 + 통제×2 + 공감도×2 + MBK×1 (30점 만점). 20점 이상 주총 핵심. 팀 1차 의견이며 교수님 리뷰로 확정">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>동인</th>
                  {SCORE_AXES.map((a) => (
                    <th key={a.key} className="num" title={a.label}>
                      {a.key}
                    </th>
                  ))}
                  <th className="num">점수</th>
                  <th>판정</th>
                </tr>
              </thead>
              <tbody>
                {scored.map(({ n: x, w }) => {
                  const t = tier(x)!
                  return (
                    <tr key={x.id} className="clickable" onClick={() => setSel(x.id)}>
                      <td>
                        <div className="strong">{x.title}</div>
                        <div className="sub">
                          {nodeById(x.parent!)?.title} · {x.status ? STATUS_LABEL[x.status] : ''}
                          {x.mbk === 'raised' ? ' · MBK 측 제기' : ''}
                        </div>
                      </td>
                      {x.score!.map((v, i) => (
                        <td key={i} className="num mono">
                          {v}
                        </td>
                      ))}
                      <td className="num strong mono">{w}</td>
                      <td>
                        <Chip tone={t.tone}>{t.label}</Chip>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="어느 동인이 주당가치를 가장 크게 움직이나" sub="현재 시나리오에서 레버 하나만 바꾼 값. 회색이 크다는 것은 계획안이 시세에 묻히기 쉽다는 뜻이라, 주총 비교는 통제 가능한 동인만으로 한다">
          <div className="stack" style={{ gap: 4 }}>
            {bars.map((r, i) => {
              const w = Math.min((Math.abs(r.v) / MAX) * 50, 50)
              const left = r.v < 0 ? 50 - w : 50
              const cls = r.n.kind === 'ctl' || r.n.kind === 'part' ? r.n.kind : 'ext'
              return (
                <div key={i} className="grid" style={{ gridTemplateColumns: 'minmax(120px, 200px) minmax(0,1fr)', gap: 10, alignItems: 'center' }}>
                  <div className="small" style={{ minWidth: 0 }}>
                    {r.n.title}
                    <div className="tiny muted">{r.label}</div>
                  </div>
                  <div className="agm-bar">
                    <div className="mid" />
                    <div className={`b ${cls}`} style={{ left: `${left}%`, width: `${w}%` }} />
                    <span className={`v ${tone(r.v)}`} style={r.v < 0 ? { right: `${50 + w + 1}%` } : { left: `${50 + w + 1}%` }}>
                      {man(r.v)}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </Panel>
      </div>
    </AgmPage>
  )
}
