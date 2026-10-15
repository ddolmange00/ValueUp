import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { agmData, useAgm } from '../../app/agmStore'
import {
  AGM_TREE,
  CONTROL_LABEL,
  MODULES,
  ROLE,
  SCORE_AXES,
  STATUS_LABEL,
  childrenOf,
  nodeById,
  weightedScore,
  type AgmNode,
  type Role,
} from '../../data/agm'
import { sensitivity, type AgmState } from '../../engine/rim'
import { Callout, Chip, KV, Panel, SectionLabel, Segmented } from '../../components/ui'
import { AgmPage, GradeOf, man, tone, wonS } from './shared'

type Filter = 'all' | Role

export function guaranteePerShare(): number {
  return -(agmData.GUAR * 1e8 * agmData.FX0) / (agmData.SH * 1e4)
}

export interface Impact {
  label: string
  base: number
  lo?: number
  hi?: number
}

/** Per-share effect of a node's lever values on top of the current scenario. */
export function nodeImpact(n: AgmNode, state: AgmState): Impact | null {
  if (n.range)
    return {
      label: n.range.label,
      lo: sensitivity(state, n.range.lo, agmData),
      base: sensitivity(state, n.range.base, agmData),
      hi: sensitivity(state, n.range.hi, agmData),
    }
  if (n.set) return { label: n.setLabel ?? '', base: sensitivity(state, n.set, agmData) }
  if (n.tail === 'guarantee') return { label: '보증 전액 이행 시', base: guaranteePerShare() }
  return null
}

export function rangeText(i: Impact): string {
  return i.lo != null && i.hi != null ? `${man(i.lo)} ~ ${man(i.hi)}` : man(i.base)
}

function roleOf(n: AgmNode): Role | undefined {
  let p: AgmNode | undefined = n
  while (p) {
    if (p.role) return p.role
    p = p.parent ? nodeById(p.parent) : undefined
  }
  return undefined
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
  const imp = nodeImpact(n, state)
  const role = n.role
  const on = filter === 'all' || n.kind === 'root' || roleOf(n) === filter
  return (
    <div className="agm-br">
      <button type="button" className={`agm-node ${n.kind}${on ? '' : ' dim'}`} aria-pressed={sel === n.id} onClick={() => onSel(n.id)}>
        <span className="t">{n.title}</span>
        <span className="m">{n.sub}</span>
        {imp && <span className={`s ${tone(imp.base)}`}>{rangeText(imp)}</span>}
        {!imp && n.proposal && <span className="s muted">레버 설계 중</span>}
        {(role || (n.status && n.status !== 'keep')) && n.kind !== 'root' && (
          <span className="tags">
            {role && <Chip tone={ROLE[role].tone}>{ROLE[role].label}</Chip>}
            {n.status === 'new' && <Chip tone="info">신규</Chip>}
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
  const role = roleOf(n)
  const items: [React.ReactNode, React.ReactNode][] = []
  if (n.credit) items.push(['잘하는 점 (먼저 인정)', <span className="pos">{n.credit}</span>])
  items.push(['무엇인가', n.def], ['계산식', inherit(n, 'formula') ?? '—'])
  items.push([
    '주당 영향',
    imp ? (
      <span className="stack" style={{ gap: 2 }}>
        <span className="small muted">{imp.label}</span>
        {imp.lo != null ? (
          <span className="mono">
            보수 <span className={tone(imp.lo!)}>{wonS(imp.lo!)}</span> · 기준 <span className={tone(imp.base)}>{wonS(imp.base)}</span> · 낙관 <span className={tone(imp.hi!)}>{wonS(imp.hi!)}</span>
          </span>
        ) : (
          <span className={`mono ${tone(imp.base)}`}>{wonS(imp.base)}</span>
        )}
      </span>
    ) : n.kind === 'branch' || n.kind === 'root' ? (
      '하위 동인의 합'
    ) : (
      '레버 없음'
    ),
  ])
  if (n.range) items.push(['엔진 레버', <span className="mono">{Object.keys({ ...n.range.lo, ...n.range.hi }).join(', ')}</span>])
  else if (n.set) items.push(['엔진 레버', <span className="mono">{Object.keys(n.set).join(', ')}</span>])
  if (n.proposal) items.push(['구현 계획', n.proposal])
  items.push(['추적 지표', inherit(n, 'kpi') ?? '—'])
  const q = inherit(n, 'q')
  if (q) items.push(['회사에 확인할 질문', q])
  if (n.grade) items.push(['출처 등급', <GradeOf g={n.grade} />])
  if (n.claims?.length)
    items.push([
      '양측 주장 (주장 레지스터)',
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
          {role && <Chip tone={ROLE[role].tone}>{ROLE[role].label}</Chip>}
          {n.status && n.status !== 'keep' && <Chip outline>{STATUS_LABEL[n.status]}</Chip>}
          {n.module && (
            <Chip outline>
              모듈 {n.module.slice(1)} · {MODULES[n.module].name}
            </Chip>
          )}
        </span>
      }
    >
      <div className="grid g-7-5">
        <KV items={items} />
        <div className="stack">
          {n.score && (
            <>
              <SectionLabel>우선순위 점수 (팀 1차 의견)</SectionLabel>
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
          {n.plan && (
            <Callout tone="accent">
              <SectionLabel>실행 계획</SectionLabel>
              {n.plan.action}
              <div className="tiny muted" style={{ marginTop: 4 }}>
                KPI {n.plan.kpi} · {n.plan.by}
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
  const [sel, setSel] = useState('bat')
  const [filter, setFilter] = useState<Filter>('all')
  const root = AGM_TREE[0]
  const n = nodeById(sel) ?? root

  const scored = useMemo(
    () =>
      AGM_TREE.filter((x) => x.score)
        .map((x) => ({ n: x, w: weightedScore(x.score)!, imp: nodeImpact(x, state) }))
        .sort((a, b) => b.w - a.w),
    [state],
  )
  const bars = useMemo(() => {
    const rows: { n: AgmNode; imp: Impact }[] = []
    for (const x of AGM_TREE) {
      const i = nodeImpact(x, state)
      if (i) rows.push({ n: x, imp: i })
    }
    return rows.sort((a, b) => Math.abs(b.imp.base) - Math.abs(a.imp.base))
  }, [state])
  const MAX = Math.max(1, ...bars.map((b) => Math.max(Math.abs(b.imp.base), Math.abs(b.imp.lo ?? 0), Math.abs(b.imp.hi ?? 0))))

  return (
    <AgmPage
      title="고려아연 가치 구조"
      desc="데모 리포트 2장. 해외 회사는 사업 성격에 맞는 가지 아래에 두었습니다(SMC는 제련 본업, 페달포인트·아크에너지는 신사업). 크루서블만 규모와 희석 효과 때문에 독립 가지로 두고 중립 변수로 표시합니다. 소송·감리 중인 쟁점은 트리에 넣지 않았습니다. 주당 영향은 보수·기준·낙관 세 값을 엔진에서 실시간으로 계산합니다."
    >
      <div className="row between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="agm-legend">
          <span>
            <i style={{ background: 'var(--pos)' }} />
            경영 통제 가능
          </span>
          <span>
            <i style={{ background: 'var(--warn)' }} />
            부분 통제
          </span>
          <span>
            <i style={{ background: 'var(--ink-4)' }} />
            외부 변수 (비교에서 분리)
          </span>
        </div>
        <Segmented<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'all', label: '전체' },
            { id: 'core', label: '데모 본론' },
            { id: 'edge', label: '차별점' },
            { id: 'baseline', label: '인정' },
            { id: 'phase2', label: '2단계' },
            { id: 'neutral', label: '중립' },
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
        <Panel flush title="우선순위 점수" sub="공개 근거×2 + 개선 여지×3 + 주당 영향×2 + 팀 실행 역할×2 + 주주 설득력×1 (30점). 기획서의 '근거 강도·개선 여지·팀 역할·설득력' 표를 점수로 옮긴 것">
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
                  <th>데모 역할</th>
                </tr>
              </thead>
              <tbody>
                {scored.map(({ n: x, w }) => {
                  const r = roleOf(x)
                  return (
                    <tr key={x.id} className="clickable" onClick={() => setSel(x.id)}>
                      <td>
                        <div className="strong">{x.title}</div>
                        <div className="sub">{nodeById(x.parent!)?.title}</div>
                      </td>
                      {x.score!.map((v, i) => (
                        <td key={i} className="num mono">
                          {v}
                        </td>
                      ))}
                      <td className="num strong mono">{w}</td>
                      <td>{r && <Chip tone={ROLE[r].tone}>{ROLE[r].label}</Chip>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="어느 동인이 주당가치를 가장 크게 움직이나" sub="현재 시나리오에서 동인 하나만 바꾼 값. 막대는 기준, 가는 선은 보수~낙관 범위. 회색(외부 변수)이 크다는 것은 운영 개선이 시세에 묻히기 쉽다는 뜻">
          <div className="stack" style={{ gap: 4 }}>
            {bars.map((r) => {
              const pos = (v: number) => 50 + (v / MAX) * 48
              const b = r.imp.base
              const cls = r.n.kind === 'ctl' || r.n.kind === 'part' ? r.n.kind : 'ext'
              return (
                <div key={r.n.id} className="grid" style={{ gridTemplateColumns: 'minmax(120px, 200px) minmax(0,1fr)', gap: 10, alignItems: 'center' }}>
                  <div className="small" style={{ minWidth: 0 }}>
                    {r.n.title}
                    <div className="tiny muted">{r.imp.label}</div>
                  </div>
                  <div className="agm-bar">
                    <div className="mid" />
                    <div className={`b ${cls}`} style={{ left: `${Math.min(50, pos(b))}%`, width: `${Math.abs(pos(b) - 50)}%` }} />
                    {r.imp.lo != null && <div style={{ position: 'absolute', top: 8, height: 2, background: 'var(--ink-3)', left: `${Math.min(pos(r.imp.lo), pos(r.imp.hi!))}%`, width: `${Math.abs(pos(r.imp.hi!) - pos(r.imp.lo))}%` }} />}
                    <span className={`v ${tone(b)}`} style={b < 0 ? { right: `${100 - Math.min(pos(b), pos(r.imp.lo ?? b)) + 1}%` } : { left: `${Math.max(pos(b), pos(r.imp.hi ?? b)) + 1}%` }}>
                      {man(b)}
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
