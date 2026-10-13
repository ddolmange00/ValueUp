import { useMemo, useState } from 'react'
import { useShell } from '../app/context'
import { axCatalog } from '../data'
import { useWidth } from '../components/charts/scale'
import { Callout, Chip, GradeChip, KV, PageHeader, Panel, SectionLabel } from '../components/ui'

type Layer = 0 | 1 | 2 | 3 | 4 | 5
interface GNode {
  id: string
  label: string
  layer: Layer
  note?: string
}

const LAYERS = ['사업 영역', '공정·역량', 'AX 과제', '운영 KPI', '재무 항목', '가치 동인']

const AREAS: GNode[] = [
  { id: 'A:smelt', label: '비철금속 제련', layer: 0, note: '아연·연·동·귀금속·희소금속 (공개 사업 영역)' },
  { id: 'A:recycle', label: '자원순환', layer: 0, note: '공개 사업 영역' },
  { id: 'A:battery', label: '이차전지 소재', layer: 0, note: '공개 사업 영역' },
  { id: 'A:energy', label: '신재생·그린수소', layer: 0, note: '공개 사업 영역' },
]

const PROC_TO_AREA: Record<string, string[]> = {
  배소: ['A:smelt'],
  '침출·정액': ['A:smelt'],
  전해: ['A:smelt'],
  '주조·출하': ['A:smelt'],
  '부산물 회수': ['A:smelt', 'A:recycle'],
  원료: ['A:smelt', 'A:recycle'],
  공급망: ['A:smelt', 'A:battery'],
  '설비 전반': ['A:smelt', 'A:battery'],
  에너지: ['A:smelt', 'A:energy'],
  '안전·환경': ['A:smelt', 'A:recycle', 'A:battery'],
  경영지원: ['A:smelt', 'A:recycle', 'A:battery', 'A:energy'],
}

const FIN_TO_DRIVER: Record<string, string[]> = {
  '연료·약품비': ['V:margin'],
  '원료(정광)비': ['V:margin'],
  전력비: ['V:margin'],
  '보전·수선비': ['V:margin'],
  '매출(생산량)': ['V:margin', 'V:turnover'],
  '부산물 매출': ['V:margin'],
  운전자본: ['V:turnover'],
  '매출(판매 프리미엄)': ['V:margin'],
  '기타 경비': ['V:margin'],
  '자본비용(간접)': ['V:wacc'],
  인건비: ['V:margin'],
}

const KPI_SOURCES: Record<string, [string, string, string]> = {
  // [공시·IR, 지속가능경영보고서, 내부 시스템]
  '배소 효율': ['✕', '✕', 'DCS'],
  '연료 원단위': ['✕', '△ 에너지 총량', 'DCS·EMS'],
  '아연 침출률': ['✕', '✕', 'LIMS'],
  '아연 분말 원단위': ['✕', '✕', 'MES'],
  '전력 원단위': ['✕', '△ 전력 총량÷생산량', 'EMS'],
  전류효율: ['✕', '✕', 'DCS'],
  '비계획 정지시간': ['✕', '✕', 'CMMS'],
  MTBF: ['✕', '✕', 'CMMS'],
  '유가금속 회수율': ['△ 부산물 생산량', '✕', 'MES·LIMS'],
  '원료 믹스 마진': ['△ TC 벤치마크', '✕', 'ERP'],
  '불순물 페널티': ['✕', '✕', 'ERP'],
  재고일수: ['✓ 재고자산', '✕', 'ERP'],
  '프리미엄 등급 비율': ['✕', '✕', 'LIMS·ERP'],
  '피크 전력': ['✕', '✕', 'EMS'],
  '평균 전력 단가': ['✕', '△', 'ERP'],
  '중대 사고 건수': ['✕', '✓', 'EHS'],
  '환경 기준 초과': ['✕', '✓', 'EHS'],
  '반복 업무 시간': ['✕', '✕', '표본 조사'],
}

function buildGraph() {
  const nodes: GNode[] = [...AREAS]
  const edges: [string, string][] = []
  const add = (n: GNode) => {
    if (!nodes.find((x) => x.id === n.id)) nodes.push(n)
  }
  for (const uc of axCatalog.usecases) {
    add({ id: 'P:' + uc.process, label: uc.process, layer: 1 })
    add({ id: 'X:' + uc.id, label: `${uc.id} ${uc.name}`, layer: 2, note: uc.mechanism })
    for (const a of PROC_TO_AREA[uc.process] ?? []) edges.push([a, 'P:' + uc.process])
    edges.push(['P:' + uc.process, 'X:' + uc.id])
    for (const k of uc.kpis) {
      add({ id: 'K:' + k.name, label: k.name, layer: 3, note: `${k.unit} · ${k.direction === 'up' ? '높을수록 좋음' : '낮을수록 좋음'}` })
      edges.push(['X:' + uc.id, 'K:' + k.name])
    }
    for (const f of uc.fin_lines) {
      add({ id: 'F:' + f, label: f, layer: 4 })
      for (const k of uc.kpis) edges.push(['K:' + k.name, 'F:' + f])
      for (const v of FIN_TO_DRIVER[f] ?? []) edges.push(['F:' + f, v])
    }
  }
  add({ id: 'V:margin', label: '영업이익률', layer: 5 })
  add({ id: 'V:turnover', label: 'IC 회전율', layer: 5 })
  add({ id: 'V:wacc', label: '자본비용(WACC)', layer: 5 })
  add({ id: 'V:roic', label: 'ROIC → EV/IC → PBR', layer: 5 })
  edges.push(['V:margin', 'V:roic'], ['V:turnover', 'V:roic'], ['V:wacc', 'V:roic'])
  const uniq = Array.from(new Set(edges.map((e) => e.join('|')))).map((s) => s.split('|') as [string, string])
  return { nodes, edges: uniq }
}

function connected(id: string, edges: [string, string][]): Set<string> {
  const out = new Set<string>([id])
  const walk = (cur: string, dir: 'up' | 'down') => {
    for (const [a, b] of edges) {
      const next = dir === 'down' ? (a === cur ? b : null) : b === cur ? a : null
      if (next && !out.has(next)) {
        out.add(next)
        walk(next, dir)
      }
    }
  }
  walk(id, 'down')
  walk(id, 'up')
  return out
}

export default function Ontology() {
  const { workspace } = useShell()
  const { nodes, edges } = useMemo(buildGraph, [])
  const [sel, setSel] = useState<string>('X:AX-03')
  const [ref, w] = useWidth<HTMLDivElement>()
  const width = Math.max(w, 960)
  const byLayer = LAYERS.map((_, i) => nodes.filter((n) => n.layer === i))
  const maxRows = Math.max(...byLayer.map((l) => l.length))
  const rowH = 30
  const height = maxRows * rowH + 40
  const colW = width / LAYERS.length
  const nodeW = colW - 26
  const pos: Record<string, { x: number; y: number }> = {}
  byLayer.forEach((layer, li) => {
    const offset = ((maxRows - layer.length) * rowH) / 2
    layer.forEach((n, i) => (pos[n.id] = { x: li * colW + 8, y: 30 + offset + i * rowH }))
  })
  const hot = connected(sel, edges)
  const selNode = nodes.find((n) => n.id === sel)
  const uc = sel.startsWith('X:') ? axCatalog.usecases.find((u) => 'X:' + u.id === sel) : undefined

  return (
    <div className="page">
      <PageHeader
        eyebrow={<span className="mono">{workspace.code}</span>}
        title="온톨로지"
        desc="사업 영역에서 공정, AX 과제, 운영 KPI, 재무 항목을 거쳐 가치 동인까지 이어지는 연결입니다. 노드를 누르면 위아래로 이어진 경로만 남습니다."
        meta={
          <>
            <span>{axCatalog.version}</span>
            <span>노드 {nodes.length} · 연결 {edges.length}</span>
            <span>공정 모델은 아연 습식 제련의 일반 공정(D)이며 사업장 공정이 아님</span>
          </>
        }
      />
      <div className="grid g-main-side">
        <Panel flush>
          <div ref={ref} style={{ overflowX: 'auto' }}>
            {w > 0 && (
              <svg width={width} height={height} className="chart" role="img" aria-label="온톨로지 그래프">
                {LAYERS.map((l, i) => (
                  <text key={l} x={i * colW + 8} y={18} style={{ fontWeight: 600, fill: 'var(--ink-2)' }}>
                    {l}
                  </text>
                ))}
                {edges.map(([a, b]) => {
                  const p = pos[a]
                  const q = pos[b]
                  if (!p || !q) return null
                  const on = hot.has(a) && hot.has(b)
                  const x1 = p.x + nodeW
                  const y1 = p.y + 11
                  const x2 = q.x
                  const y2 = q.y + 11
                  const mx = (x1 + x2) / 2
                  return (
                    <path
                      key={a + b}
                      d={`M${x1} ${y1} C${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke={on ? 'var(--accent)' : 'var(--line)'}
                      strokeWidth={on ? 1.6 : 1}
                      opacity={on ? 0.95 : 0.7}
                    />
                  )
                })}
                {nodes.map((n) => {
                  const p = pos[n.id]
                  const on = hot.has(n.id)
                  const isSel = n.id === sel
                  return (
                    <g key={n.id} onClick={() => setSel(n.id)} style={{ cursor: 'pointer' }}>
                      <rect
                        x={p.x}
                        y={p.y}
                        width={nodeW}
                        height={22}
                        rx={4}
                        fill={isSel ? 'var(--accent)' : on ? 'var(--accent-soft)' : 'var(--surface)'}
                        stroke={on ? 'var(--accent)' : 'var(--line-strong)'}
                        strokeWidth={isSel ? 0 : 1}
                        opacity={on ? 1 : 0.55}
                      />
                      <text x={p.x + 8} y={p.y + 15} style={{ fill: isSel ? 'var(--on-accent)' : 'var(--ink)', fontSize: 11, fontWeight: isSel ? 600 : 400 }}>
                        {n.label.length > 17 ? n.label.slice(0, 16) + '…' : n.label}
                      </text>
                      <title>{n.label}</title>
                    </g>
                  )
                })}
              </svg>
            )}
          </div>
        </Panel>
        <div className="stack">
          <Panel title={selNode?.label} sub={selNode ? LAYERS[selNode.layer] : undefined}>
            {uc ? (
              <div className="stack">
                <p className="small" style={{ lineHeight: 1.6 }}>
                  {uc.mechanism}
                </p>
                <KV
                  items={[
                    ['공정', uc.process],
                    ['재무 항목', uc.fin_lines.join(', ')],
                    ['효과 범위', uc.levers.map((l) => `${l.note} ${(l.effect[0] * (l.target === 'dio_days' ? 1 : 100)).toFixed(l.target === 'dio_days' ? 0 : 1)}–${(l.effect[2] * (l.target === 'dio_days' ? 1 : 100)).toFixed(l.target === 'dio_days' ? 0 : 1)}${l.target === 'dio_days' ? '일' : '%'}`).join(' / ')],
                    ['투자', `${uc.capex[0]}–${uc.capex[2]}억원`],
                    ['근거', <span className="row" style={{ gap: 6 }}><GradeChip grade={uc.grade} /> {uc.evidence[0]?.label}</span>],
                  ]}
                />
                <div>
                  <SectionLabel>보정에 필요한 내부 데이터</SectionLabel>
                  <div className="tag-list">
                    {uc.data_needed.map((d) => (
                      <Chip key={d} outline>
                        {d}
                      </Chip>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="small ink2">{selNode?.note ?? '노드를 눌러 연결 경로를 확인하세요.'}</div>
            )}
          </Panel>
          <Callout tone="info">
            <b>왜 온톨로지인가.</b> "이 AX 과제가 왜 가치를 올리는가"를 문장이 아니라 연결로 답합니다. 시뮬레이션의 레버, 리포트의 근거 문장, 데이터 요청 목록이 모두 이 연결에서 나옵니다.
          </Callout>
        </div>
      </div>
      <Panel flush title="KPI 데이터 커버리지" sub="공개 자료로 측정 가능한 KPI와 내부 데이터가 필요한 KPI">
        <div className="tbl-wrap">
          <table className="tbl dense">
            <thead>
              <tr>
                <th>운영 KPI</th>
                <th>공시·IR</th>
                <th>지속가능경영보고서</th>
                <th>내부 시스템(계약 이후)</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(KPI_SOURCES).map(([k, [a, b, c]]) => (
                <tr key={k}>
                  <td>{k}</td>
                  <td className={a.startsWith('✓') ? 'cell-yes' : a.startsWith('△') ? 'cell-part' : 'cell-no'}>{a}</td>
                  <td className={b.startsWith('✓') ? 'cell-yes' : b.startsWith('△') ? 'cell-part' : 'cell-no'}>{b}</td>
                  <td className="mono small">{c}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}
