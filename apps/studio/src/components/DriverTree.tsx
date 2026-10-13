import { useWidth } from './charts/scale'
import { eok, mult, pct } from '../lib/format'

export interface DNode {
  id: string
  parent: string | null
  label: string
  value: number
  unit: string
  formula?: string
  delta?: number
  /** true when a positive delta is good for value (false for cost ratios, debt, WACC) */
  upIsGood?: boolean
  tag?: 'ax' | 'market' | 'capital'
}

function fmt(v: number, unit: string): string {
  if (unit === '%') return pct(v, 1)
  if (unit === 'x') return mult(v, 2)
  if (unit === '억원') return eok(v)
  return String(v)
}

function fmtDelta(v: number, unit: string): string {
  if (unit === '%') return (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(2) + '%p'
  if (unit === 'x') return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + 'x'
  if (unit === '억원') return eok(v, { signed: true })
  return String(v)
}

const TAG_COLOR = { ax: 'var(--accent)', market: 'var(--series-3)', capital: 'var(--series-2)' }

export function DriverTree({ nodes, selected, onSelect }: { nodes: DNode[]; selected?: string; onSelect?: (id: string) => void }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const children: Record<string, DNode[]> = {}
  let root: DNode | undefined
  for (const n of nodes) {
    if (n.parent) (children[n.parent] ??= []).push(n)
    else root = n
  }
  if (!root) return null
  const depth: Record<string, number> = {}
  const y: Record<string, number> = {}
  let leaf = 0
  let maxDepth = 0
  const rowH = 50
  const walk = (n: DNode, d: number) => {
    depth[n.id] = d
    maxDepth = Math.max(maxDepth, d)
    const kids = children[n.id] ?? []
    if (!kids.length) {
      y[n.id] = leaf++ * rowH
      return
    }
    kids.forEach((k) => walk(k, d + 1))
    y[n.id] = (y[kids[0].id] + y[kids[kids.length - 1].id]) / 2
  }
  walk(root, 0)
  const width = Math.max(w, 720)
  const colW = width / (maxDepth + 1)
  const nodeW = Math.min(196, colW - 26)
  const nodeH = 40
  const height = leaf * rowH + 8
  const x = (id: string) => depth[id] * colW + 4
  return (
    <div ref={ref} style={{ overflowX: 'auto' }}>
      {w > 0 && (
        <svg width={width} height={height} className="chart" role="img" aria-label="가치 동인 트리">
          {nodes
            .filter((n) => n.parent)
            .map((n) => {
              const px = x(n.parent!) + nodeW
              const py = y[n.parent!] + nodeH / 2 + 4
              const cx = x(n.id)
              const cy = y[n.id] + nodeH / 2 + 4
              const mx = px + (cx - px) / 2
              return <path key={n.id} d={`M${px} ${py} H${mx} V${cy} H${cx}`} fill="none" stroke="var(--line-strong)" strokeWidth={1} />
            })}
          {nodes.map((n) => {
            const nx = x(n.id)
            const ny = y[n.id] + 4
            const hasDelta = n.delta != null && Math.abs(n.delta) > 1e-9
            const good = hasDelta ? (n.delta! > 0) === (n.upIsGood ?? true) : null
            const isSel = selected === n.id
            return (
              <g key={n.id} onClick={() => onSelect?.(n.id)} style={{ cursor: onSelect ? 'pointer' : undefined }}>
                <rect
                  x={nx}
                  y={ny}
                  width={nodeW}
                  height={nodeH}
                  rx={5}
                  fill={n.parent ? 'var(--surface)' : 'var(--ink)'}
                  stroke={isSel ? 'var(--accent)' : n.tag ? TAG_COLOR[n.tag] : 'var(--line-strong)'}
                  strokeWidth={isSel ? 2 : 1}
                />
                {n.tag && <rect x={nx} y={ny} width={3} height={nodeH} rx={1.5} fill={TAG_COLOR[n.tag]} />}
                <text x={nx + 10} y={ny + 15} style={{ fontSize: 10.5, fill: n.parent ? 'var(--ink-3)' : 'var(--bg)' }}>
                  {n.label}
                </text>
                <text x={nx + 10} y={ny + 32} className="tnum" style={{ fontSize: 13.5, fontWeight: 650, fill: n.parent ? 'var(--ink)' : 'var(--bg)' }}>
                  {fmt(n.value, n.unit)}
                </text>
                {hasDelta && (
                  <text
                    x={nx + nodeW - 8}
                    y={ny + 32}
                    textAnchor="end"
                    className="tnum"
                    style={{ fontSize: 10.5, fontWeight: 600, fill: good ? 'var(--pos)' : 'var(--neg)' }}
                  >
                    {fmtDelta(n.delta!, n.unit)}
                  </text>
                )}
                {n.formula && <title>{n.formula}</title>}
              </g>
            )
          })}
        </svg>
      )}
    </div>
  )
}
