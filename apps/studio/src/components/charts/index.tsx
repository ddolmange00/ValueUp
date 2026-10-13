import { useState, type ReactNode } from 'react'
import { linear, niceDomain, spreadLabels, ticks, useWidth } from './scale'

type Fmt = (v: number) => string
type Tone = 'accent' | 'ink' | 'muted' | 'pos' | 'neg' | 'warn' | 'info' | 'series2' | 'series3'

const TONE: Record<Tone, string> = {
  accent: 'var(--accent)',
  ink: 'var(--ink-2)',
  muted: 'var(--ink-4)',
  pos: 'var(--pos)',
  neg: 'var(--neg)',
  warn: 'var(--warn)',
  info: 'var(--info)',
  series2: 'var(--series-2)',
  series3: 'var(--series-3)',
}

interface TipState {
  x: number
  y: number
  content: ReactNode
}

function Frame({
  height,
  minWidth = 300,
  children,
  label,
}: {
  height: number
  minWidth?: number
  children: (w: number, setTip: (t: TipState | null) => void) => ReactNode
  label?: string
}) {
  const [ref, measured] = useWidth<HTMLDivElement>()
  const [tip, setTip] = useState<TipState | null>(null)
  const w = Math.max(measured, minWidth)
  return (
    <div ref={ref} className="chart-wrap" style={{ height, overflowX: measured && measured < minWidth ? 'auto' : undefined }}>
      {measured > 0 && (
        <svg className="chart" width={w} height={height} role="img" aria-label={label} onMouseLeave={() => setTip(null)}>
          {children(w, setTip)}
        </svg>
      )}
      {tip && (
        <div className="chart-tip" style={{ left: Math.min(tip.x + 12, w - 160), top: Math.max(0, tip.y - 36) }}>
          {tip.content}
        </div>
      )}
    </div>
  )
}

function XAxis({ x, values, y, fmt, w0, w1 }: { x: (v: number) => number; values: number[]; y: number; fmt: Fmt; w0: number; w1: number }) {
  return (
    <g>
      <line className="axis" x1={w0} x2={w1} y1={y} y2={y} />
      {values.map((v) => (
        <g key={v}>
          <line className="axis" x1={x(v)} x2={x(v)} y1={y} y2={y + 4} />
          <text className="tnum" x={x(v)} y={y + 16} textAnchor="middle">
            {fmt(v)}
          </text>
        </g>
      ))}
    </g>
  )
}

function YGrid({ y, values, x0, x1, fmt, right }: { y: (v: number) => number; values: number[]; x0: number; x1: number; fmt: Fmt; right?: boolean }) {
  return (
    <g>
      {values.map((v) => (
        <g key={v}>
          <line className="gridline" x1={x0} x2={x1} y1={y(v)} y2={y(v)} />
          <text className="tnum" x={right ? x1 + 6 : x0 - 6} y={y(v) + 3.5} textAnchor={right ? 'start' : 'end'}>
            {fmt(v)}
          </text>
        </g>
      ))}
    </g>
  )
}

/* ------------------------------------------------------------------ Histogram */

export interface Marker {
  value: number
  label: string
  tone?: Tone
  dashed?: boolean
}

export function Histogram({
  hist,
  markers = [],
  threshold,
  format,
  height = 210,
  unit,
}: {
  hist: { edges: number[]; counts: number[] }
  markers?: Marker[]
  threshold?: number
  format: Fmt
  height?: number
  unit?: string
}) {
  const total = hist.counts.reduce((a, b) => a + b, 0) || 1
  return (
    <Frame height={height} label="분포 히스토그램">
      {(w, setTip) => {
        const m = { l: 10, r: 10, t: 40, b: 30 }
        const lo = hist.edges[0]
        const hi = hist.edges[hist.edges.length - 1]
        const x = linear([lo, hi], [m.l, w - m.r])
        const maxC = Math.max(...hist.counts, 1)
        const y = linear([0, maxC], [height - m.b, m.t])
        const tv = ticks(lo, hi, Math.max(3, Math.floor(w / 95))).filter((v) => v >= lo && v <= hi)
        const inRange = markers.filter((mk) => mk.value >= lo && mk.value <= hi)
        const lx = spreadLabels(inRange.map((mk) => x(mk.value)), 78, m.l + 30, w - m.r - 30)
        return (
          <g>
            {hist.counts.map((c, i) => {
              const x0 = x(hist.edges[i]) + 0.5
              const x1 = x(hist.edges[i + 1]) - 0.5
              const mid = (hist.edges[i] + hist.edges[i + 1]) / 2
              const on = threshold == null || mid >= threshold
              return (
                <rect
                  key={i}
                  x={x0}
                  width={Math.max(0.5, x1 - x0)}
                  y={y(c)}
                  height={height - m.b - y(c)}
                  fill={on ? 'var(--accent)' : 'var(--series-neutral)'}
                  opacity={on ? 0.85 : 0.7}
                  onMouseMove={(e) =>
                    setTip({
                      x: (e.nativeEvent as MouseEvent).offsetX,
                      y: (e.nativeEvent as MouseEvent).offsetY,
                      content: (
                        <span className="tnum">
                          {format(hist.edges[i])} – {format(hist.edges[i + 1])}
                          {unit ? ` ${unit}` : ''} · {((c / total) * 100).toFixed(1)}%
                        </span>
                      ),
                    })
                  }
                />
              )
            })}
            <XAxis x={x} values={tv} y={height - m.b} fmt={format} w0={m.l} w1={w - m.r} />
            {inRange.map((mk, i) => {
              const color = TONE[mk.tone ?? 'ink']
              return (
                <g key={mk.label}>
                  <line x1={x(mk.value)} x2={x(mk.value)} y1={m.t - 8} y2={height - m.b} stroke={color} strokeWidth={1.3} strokeDasharray={mk.dashed ? '4 3' : undefined} />
                  <line x1={x(mk.value)} x2={lx[i]} y1={m.t - 8} y2={m.t - 14} stroke={color} strokeWidth={1} />
                  <text x={lx[i]} y={m.t - 18} textAnchor="middle" className="tnum" style={{ fill: color, fontWeight: 600 }}>
                    {mk.label}
                  </text>
                </g>
              )
            })}
          </g>
        )
      }}
    </Frame>
  )
}

/* ------------------------------------------------------------------ Waterfall */

export interface WaterfallItem {
  label: string
  value: number
  kind: 'total' | 'delta' | 'market' | 'capital'
  sub?: string
}

export function Waterfall({ items, format, height = 250, floor }: { items: WaterfallItem[]; format: Fmt; height?: number; floor?: number }) {
  let level = 0
  const bars = items.map((it) => {
    if (it.kind === 'total') {
      level = it.value
      return { ...it, a: 0, b: it.value, level }
    }
    const a = level
    level += it.value
    return { ...it, a, b: level, level }
  })
  const levels = bars.flatMap((b) => (b.kind === 'total' ? [b.b] : [b.a, b.b]))
  const minL = Math.min(...levels)
  const maxL = Math.max(...levels)
  const autoFloor = minL > 0 && minL > maxL * 0.4 ? niceDomain(minL - (maxL - minL) * 0.35, maxL)[0] : Math.min(0, minL)
  const base = floor ?? autoFloor
  return (
    <Frame height={height} minWidth={Math.max(300, items.length * 44)} label="가치 브릿지">
      {(w) => {
        const m = { l: 56, r: 8, t: 22, b: 40 }
        const top = niceDomain(base, maxL + (maxL - base) * 0.08)[1]
        const y = linear([base, top], [height - m.b, m.t])
        const band = (w - m.l - m.r) / items.length
        const bw = Math.min(46, band * 0.62)
        const tv = ticks(base, top, 4)
        return (
          <g>
            <YGrid y={y} values={tv} x0={m.l} x1={w - m.r} fmt={format} />
            {base > 0 && (
              <path
                d={`M${m.l - 6} ${height - m.b - 3} l4 -4 l4 4 l4 -4`}
                fill="none"
                stroke="var(--ink-4)"
                strokeWidth={1}
              >
                <title>축 생략: {format(base)} 아래 구간</title>
              </path>
            )}
            {bars.map((b, i) => {
              const cx = m.l + band * i + band / 2
              const lo = b.kind === 'total' ? base : Math.min(b.a, b.b)
              const hi = b.kind === 'total' ? b.b : Math.max(b.a, b.b)
              const fill =
                b.kind === 'total'
                  ? i === 0
                    ? 'var(--series-neutral)'
                    : 'var(--ink-2)'
                  : b.kind === 'market'
                    ? 'var(--series-3)'
                    : b.kind === 'capital'
                      ? 'var(--series-2)'
                      : b.value >= 0
                        ? 'var(--accent)'
                        : 'var(--neg)'
              const next = bars[i + 1]
              return (
                <g key={i}>
                  <rect x={cx - bw / 2} width={bw} y={y(hi)} height={Math.max(1, y(lo) - y(hi))} fill={fill} rx={2}>
                    <title>
                      {b.label}: {b.kind === 'total' ? format(b.value) : (b.value >= 0 ? '+' : '') + format(b.value)}
                    </title>
                  </rect>
                  {next && (
                    <line
                      x1={cx + bw / 2}
                      x2={cx + band - bw / 2}
                      y1={y(b.level)}
                      y2={y(b.level)}
                      stroke="var(--line-strong)"
                      strokeDasharray="2 2"
                    />
                  )}
                  <text x={cx} y={y(hi) - 5} textAnchor="middle" className="val" style={{ fontSize: 10.5 }}>
                    {b.kind === 'total' ? format(b.value) : (b.value >= 0 ? '+' : '−') + format(Math.abs(b.value))}
                  </text>
                  <text x={cx} y={height - m.b + 14} textAnchor="middle" style={{ fontSize: 10.5 }}>
                    {b.label}
                  </text>
                  {b.sub && (
                    <text x={cx} y={height - m.b + 27} textAnchor="middle" style={{ fontSize: 10, fill: 'var(--ink-4)' }}>
                      {b.sub}
                    </text>
                  )}
                </g>
              )
            })}
          </g>
        )
      }}
    </Frame>
  )
}

/* ------------------------------------------------------------------ Tornado */

export function Tornado({
  rows,
  base,
  format,
}: {
  rows: { label: string; lo: number; hi: number; kind?: string }[]
  base: number
  format: Fmt
}) {
  const rowH = 24
  const height = rows.length * rowH + 44
  const all = rows.flatMap((r) => [r.lo, r.hi]).concat(base)
  const [d0, d1] = niceDomain(Math.min(...all), Math.max(...all), 5)
  return (
    <Frame height={height} minWidth={420} label="토네이도 민감도">
      {(w) => {
        const m = { l: Math.min(190, w * 0.34), r: 64, t: 10, b: 28 }
        const x = linear([d0, d1], [m.l, w - m.r])
        const tv = ticks(d0, d1, Math.max(3, Math.floor((w - m.l) / 110)))
        return (
          <g>
            {tv.map((v) => (
              <line key={v} className="gridline" x1={x(v)} x2={x(v)} y1={m.t} y2={height - m.b} />
            ))}
            <XAxis x={x} values={tv} y={height - m.b} fmt={format} w0={m.l} w1={w - m.r} />
            {rows.map((r, i) => {
              const cy = m.t + i * rowH + rowH / 2
              const lo = Math.min(r.lo, r.hi)
              const hi = Math.max(r.lo, r.hi)
              return (
                <g key={r.label}>
                  <text x={m.l - 8} y={cy + 3.5} textAnchor="end" style={{ fill: r.kind === 'market' ? 'var(--warn)' : 'var(--ink-2)' }}>
                    {r.label}
                  </text>
                  {lo < base && <rect x={x(lo)} width={x(Math.min(hi, base)) - x(lo)} y={cy - 7} height={14} fill="var(--neg)" opacity={0.75} rx={2} />}
                  {hi > base && <rect x={x(Math.max(lo, base))} width={x(hi) - x(Math.max(lo, base))} y={cy - 7} height={14} fill="var(--accent)" opacity={0.85} rx={2} />}
                  <text x={x(hi) + 6} y={cy + 3.5} className="tnum" style={{ fontSize: 10.5 }}>
                    {format(hi - lo)}
                  </text>
                  <title>
                    {r.label}: {format(r.lo)} ~ {format(r.hi)}
                  </title>
                </g>
              )
            })}
            <line className="zero" x1={x(base)} x2={x(base)} y1={m.t - 4} y2={height - m.b} />
          </g>
        )
      }}
    </Frame>
  )
}

/* ------------------------------------------------------------------ Fan chart */

export function FanChart({
  data,
  refs = [],
  format,
  height = 230,
  xLabel = (t: number) => (t === 0 ? '도입' : `${t}년`),
}: {
  data: { year: number; p05: number; p25: number; p50: number; p75: number; p95: number }[]
  refs?: Marker[]
  format: Fmt
  height?: number
  xLabel?: (t: number) => string
}) {
  const vals = data.flatMap((d) => [d.p05, d.p95]).concat(refs.map((r) => r.value))
  const [d0, d1] = niceDomain(Math.min(...vals), Math.max(...vals), 4)
  return (
    <Frame height={height} label="연차별 분포">
      {(w, setTip) => {
        const m = { l: 46, r: 92, t: 12, b: 28 }
        const x = linear([0, Math.max(1, data.length - 1)], [m.l, w - m.r])
        const y = linear([d0, d1], [height - m.b, m.t])
        const area = (a: 'p05' | 'p25', b: 'p95' | 'p75') =>
          `M${data.map((d, i) => `${x(i)} ${y(d[b])}`).join(' L')} L${[...data].reverse().map((d, i) => `${x(data.length - 1 - i)} ${y(d[a])}`).join(' L')} Z`
        const tv = ticks(d0, d1, 4)
        return (
          <g>
            <YGrid y={y} values={tv} x0={m.l} x1={w - m.r} fmt={format} />
            {data.map((d, i) => (
              <text key={i} x={x(i)} y={height - m.b + 16} textAnchor="middle" style={{ fontSize: 10.5 }}>
                {xLabel(d.year)}
              </text>
            ))}
            <path d={area('p05', 'p95')} fill="var(--band)" />
            <path d={area('p25', 'p75')} fill="var(--band-2)" />
            <path d={`M${data.map((d, i) => `${x(i)} ${y(d.p50)}`).join(' L')}`} fill="none" stroke="var(--accent)" strokeWidth={2} />
            {data.map((d, i) => (
              <circle
                key={i}
                cx={x(i)}
                cy={y(d.p50)}
                r={3}
                fill="var(--surface)"
                stroke="var(--accent)"
                strokeWidth={1.6}
                onMouseMove={(e) =>
                  setTip({
                    x: (e.nativeEvent as MouseEvent).offsetX,
                    y: (e.nativeEvent as MouseEvent).offsetY,
                    content: (
                      <span className="tnum">
                        {xLabel(d.year)} · P50 {format(d.p50)} · P05–P95 {format(d.p05)}–{format(d.p95)}
                      </span>
                    ),
                  })
                }
              />
            ))}
            {refs.map((r) => (
              <g key={r.label}>
                <line x1={m.l} x2={w - m.r} y1={y(r.value)} y2={y(r.value)} stroke={TONE[r.tone ?? 'ink']} strokeWidth={1.2} strokeDasharray={r.dashed === false ? undefined : '5 4'} />
                <text x={w - m.r + 6} y={y(r.value) + 3.5} style={{ fill: TONE[r.tone ?? 'ink'], fontWeight: 600, fontSize: 10.5 }}>
                  {r.label}
                </text>
              </g>
            ))}
          </g>
        )
      }}
    </Frame>
  )
}

/* ------------------------------------------------------------------ Scatter with fit */

export function Scatter({
  points,
  highlight,
  implied,
  fit,
  xFormat,
  yFormat,
  xTitle,
  yTitle,
  height = 280,
}: {
  points: { x: number; y: number; label: string; group?: string }[]
  highlight?: { x: number; y: number; label: string }
  implied?: { x: number; y: number; label: string }
  fit?: { slope: number; intercept: number; se?: number }
  xFormat: Fmt
  yFormat: Fmt
  xTitle: string
  yTitle: string
  height?: number
}) {
  const xs = points.map((p) => p.x).concat(highlight ? [highlight.x] : [])
  const ys = points.map((p) => p.y).concat(highlight ? [highlight.y] : [], implied ? [implied.y] : [])
  const [x0, x1] = niceDomain(Math.min(...xs) * 0.9, Math.max(...xs) * 1.04, 5)
  const [y0, y1] = niceDomain(Math.min(...ys) * 0.85, Math.max(...ys) * 1.05, 5)
  const groups = Array.from(new Set(points.map((p) => p.group ?? '')))
  const groupTone = ['var(--series-2)', 'var(--series-3)', 'var(--series-4)', 'var(--series-neutral)']
  return (
    <Frame height={height} label="산점도">
      {(w, setTip) => {
        const m = { l: 48, r: 18, t: 14, b: 40 }
        const x = linear([x0, x1], [m.l, w - m.r])
        const y = linear([y0, y1], [height - m.b, m.t])
        const tx = ticks(x0, x1, 5)
        const ty = ticks(y0, y1, 5)
        return (
          <g>
            <YGrid y={y} values={ty} x0={m.l} x1={w - m.r} fmt={yFormat} />
            <XAxis x={x} values={tx} y={height - m.b} fmt={xFormat} w0={m.l} w1={w - m.r} />
            <text x={(m.l + w - m.r) / 2} y={height - 4} textAnchor="middle" style={{ fontSize: 10.5 }}>
              {xTitle}
            </text>
            <text x={12} y={m.t + 2} style={{ fontSize: 10.5 }}>
              {yTitle}
            </text>
            {fit && (
              <g>
                {fit.se != null && (
                  <path
                    d={`M${x(x0)} ${y(fit.intercept + fit.slope * x0 + fit.se)} L${x(x1)} ${y(fit.intercept + fit.slope * x1 + fit.se)} L${x(x1)} ${y(fit.intercept + fit.slope * x1 - fit.se)} L${x(x0)} ${y(fit.intercept + fit.slope * x0 - fit.se)} Z`}
                    fill="var(--surface-3)"
                    opacity={0.8}
                  />
                )}
                <line x1={x(x0)} x2={x(x1)} y1={y(fit.intercept + fit.slope * x0)} y2={y(fit.intercept + fit.slope * x1)} stroke="var(--ink-3)" strokeWidth={1.2} strokeDasharray="5 4" />
              </g>
            )}
            {points.map((p) => (
              <g
                key={p.label}
                onMouseMove={(e) =>
                  setTip({
                    x: (e.nativeEvent as MouseEvent).offsetX,
                    y: (e.nativeEvent as MouseEvent).offsetY,
                    content: (
                      <span className="tnum">
                        {p.label} {p.group ? `· ${p.group}` : ''} · {xTitle.split(' ')[0]} {xFormat(p.x)} · {yFormat(p.y)}
                      </span>
                    ),
                  })
                }
              >
                <circle cx={x(p.x)} cy={y(p.y)} r={5} fill={groupTone[groups.indexOf(p.group ?? '') % groupTone.length]} opacity={0.9} />
                <text x={x(p.x) + 8} y={y(p.y) + 3.5} style={{ fontSize: 10 }}>
                  {p.label.replace('피어 ', 'P')}
                </text>
              </g>
            ))}
            {implied && highlight && (
              <g>
                <line x1={x(highlight.x)} x2={x(highlight.x)} y1={y(highlight.y)} y2={y(implied.y)} stroke="var(--accent)" strokeWidth={1.4} strokeDasharray="3 3" />
                <circle cx={x(implied.x)} cy={y(implied.y)} r={4.5} fill="var(--surface)" stroke="var(--accent)" strokeWidth={1.6} />
                <text x={x(implied.x) + 9} y={y(implied.y) + 3.5} style={{ fill: 'var(--accent)', fontWeight: 600 }}>
                  {implied.label}
                </text>
              </g>
            )}
            {highlight && (
              <g>
                <circle cx={x(highlight.x)} cy={y(highlight.y)} r={6.5} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
                <text x={x(highlight.x) + 10} y={y(highlight.y) + 4} className="lbl-strong">
                  {highlight.label}
                </text>
              </g>
            )}
          </g>
        )
      }}
    </Frame>
  )
}

/* ------------------------------------------------------------------ Football field */

export function FootballField({
  rows,
  refs = [],
  format,
}: {
  rows: { label: string; basis: string; lo: number; mid: number; hi: number }[]
  refs?: Marker[]
  format: Fmt
}) {
  const rowH = 34
  const height = rows.length * rowH + 50
  const all = rows.flatMap((r) => [r.lo, r.hi]).concat(refs.map((r) => r.value))
  const [d0, d1] = niceDomain(Math.min(...all) * 0.95, Math.max(...all) * 1.03, 5)
  return (
    <Frame height={height} minWidth={480} label="가치평가 범위">
      {(w) => {
        const m = { l: Math.min(200, w * 0.3), r: 20, t: 22, b: 28 }
        const x = linear([d0, d1], [m.l, w - m.r])
        const tv = ticks(d0, d1, Math.max(3, Math.floor((w - m.l) / 100)))
        const lx = spreadLabels(refs.map((r) => x(r.value)), 96, m.l + 40, w - m.r - 40)
        return (
          <g>
            {tv.map((v) => (
              <line key={v} className="gridline" x1={x(v)} x2={x(v)} y1={m.t} y2={height - m.b} />
            ))}
            <XAxis x={x} values={tv} y={height - m.b} fmt={format} w0={m.l} w1={w - m.r} />
            {rows.map((r, i) => {
              const cy = m.t + i * rowH + rowH / 2
              return (
                <g key={r.label}>
                  <text x={m.l - 10} y={cy - 1} textAnchor="end" style={{ fill: 'var(--ink)', fontWeight: 500 }}>
                    {r.label}
                  </text>
                  <text x={m.l - 10} y={cy + 12} textAnchor="end" style={{ fontSize: 10, fill: 'var(--ink-4)' }}>
                    {r.basis}
                  </text>
                  <rect x={x(r.lo)} width={Math.max(2, x(r.hi) - x(r.lo))} y={cy - 8} height={16} fill="var(--accent)" opacity={0.22} rx={2} />
                  <rect x={x(r.lo)} width={Math.max(2, x(r.hi) - x(r.lo))} y={cy - 8} height={16} fill="none" stroke="var(--accent)" strokeWidth={1} rx={2} />
                  <line x1={x(r.mid)} x2={x(r.mid)} y1={cy - 8} y2={cy + 8} stroke="var(--accent)" strokeWidth={2} />
                  <title>
                    {r.label}: {format(r.lo)} ~ {format(r.hi)} (중앙 {format(r.mid)})
                  </title>
                </g>
              )
            })}
            {refs.map((r, i) => (
              <g key={r.label}>
                <line x1={x(r.value)} x2={x(r.value)} y1={m.t - 4} y2={height - m.b} stroke={TONE[r.tone ?? 'ink']} strokeWidth={1.4} strokeDasharray={r.dashed ? '4 3' : undefined} />
                <text x={lx[i]} y={m.t - 8} textAnchor="middle" style={{ fill: TONE[r.tone ?? 'ink'], fontWeight: 600, fontSize: 10.5 }}>
                  {r.label}
                </text>
              </g>
            ))}
          </g>
        )
      }}
    </Frame>
  )
}

/* ------------------------------------------------------------------ Bars + lines (time series) */

export function ComboChart({
  labels,
  bars,
  line,
  barFormat,
  lineFormat,
  height = 220,
  barName,
  lineName,
  barTone = 'var(--series-neutral)',
}: {
  labels: string[]
  bars: number[]
  line?: number[]
  barFormat: Fmt
  lineFormat?: Fmt
  height?: number
  barName: string
  lineName?: string
  barTone?: string
}) {
  const [b0, b1] = niceDomain(Math.min(0, ...bars), Math.max(...bars), 4)
  const lineVals = line ?? []
  const [l0, l1] = line ? niceDomain(Math.min(...lineVals) * 0.9, Math.max(...lineVals) * 1.08, 4) : [0, 1]
  return (
    <div className="stack tight">
      <Frame height={height} label={barName}>
        {(w) => {
          const m = { l: 52, r: line ? 46 : 10, t: 14, b: 26 }
          const band = (w - m.l - m.r) / labels.length
          const y = linear([b0, b1], [height - m.b, m.t])
          const y2 = linear([l0, l1], [height - m.b, m.t])
          const bw = Math.min(36, band * 0.56)
          return (
            <g>
              <YGrid y={y} values={ticks(b0, b1, 4)} x0={m.l} x1={w - m.r} fmt={barFormat} />
              {line &&
                ticks(l0, l1, 4).map((v) => (
                  <text key={v} x={w - m.r + 6} y={y2(v) + 3.5} className="tnum" style={{ fill: 'var(--accent)' }}>
                    {lineFormat?.(v)}
                  </text>
                ))}
              {bars.map((v, i) => {
                const cx = m.l + band * i + band / 2
                return (
                  <g key={i}>
                    <rect x={cx - bw / 2} width={bw} y={Math.min(y(v), y(0))} height={Math.abs(y(0) - y(v))} fill={barTone} rx={2}>
                      <title>
                        {labels[i]} {barName}: {barFormat(v)}
                      </title>
                    </rect>
                    <text x={cx} y={height - m.b + 16} textAnchor="middle" style={{ fontSize: 10.5 }}>
                      {labels[i]}
                    </text>
                  </g>
                )
              })}
              {line && (
                <g>
                  <path
                    d={`M${line.map((v, i) => `${m.l + band * i + band / 2} ${y2(v)}`).join(' L')}`}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth={2}
                  />
                  {line.map((v, i) => (
                    <g key={i}>
                      <circle cx={m.l + band * i + band / 2} cy={y2(v)} r={3} fill="var(--surface)" stroke="var(--accent)" strokeWidth={1.6} />
                      <text x={m.l + band * i + band / 2} y={y2(v) - 8} textAnchor="middle" className="val" style={{ fontSize: 10, fill: 'var(--accent)' }}>
                        {lineFormat?.(v)}
                      </text>
                    </g>
                  ))}
                </g>
              )}
            </g>
          )
        }}
      </Frame>
      <div className="chart-legend">
        <span>
          <i style={{ background: barTone }} />
          {barName}
        </span>
        {line && lineName && (
          <span style={{ color: 'var(--accent)' }}>
            <i className="line" style={{ background: 'var(--accent)' }} />
            {lineName}
          </span>
        )}
      </div>
    </div>
  )
}

export function Lines({
  labels,
  series,
  format,
  height = 210,
}: {
  labels: string[]
  series: { name: string; values: number[]; color: string; dashed?: boolean; emphasis?: boolean }[]
  format: Fmt
  height?: number
}) {
  const all = series.flatMap((s) => s.values)
  const [d0, d1] = niceDomain(Math.min(...all), Math.max(...all), 4)
  return (
    <div className="stack tight">
      <Frame height={height} label="추이">
        {(w) => {
          const m = { l: 48, r: 12, t: 12, b: 26 }
          const x = linear([0, Math.max(1, labels.length - 1)], [m.l + 12, w - m.r - 12])
          const y = linear([d0, d1], [height - m.b, m.t])
          return (
            <g>
              <YGrid y={y} values={ticks(d0, d1, 4)} x0={m.l} x1={w - m.r} fmt={format} />
              {labels.map((l, i) => (
                <text key={l} x={x(i)} y={height - m.b + 16} textAnchor="middle" style={{ fontSize: 10.5 }}>
                  {l}
                </text>
              ))}
              {(() => {
                const ends = spreadLabels(
                  series.map((s) => y(s.values[s.values.length - 1]) - 7),
                  12,
                  m.t,
                  height - m.b,
                )
                return series.map((s, si) => (
                  <g key={s.name}>
                    <path
                      d={`M${s.values.map((v, i) => `${x(i)} ${y(v)}`).join(' L')}`}
                      fill="none"
                      stroke={s.color}
                      strokeWidth={s.emphasis ? 2.2 : 1.5}
                      strokeDasharray={s.dashed ? '5 4' : undefined}
                    />
                    {s.emphasis &&
                      s.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={2.8} fill="var(--surface)" stroke={s.color} strokeWidth={1.6} />)}
                    <text x={x(s.values.length - 1) + 2} y={ends[si]} textAnchor="end" className="val" style={{ fontSize: 10, fill: s.color }}>
                      {format(s.values[s.values.length - 1])}
                    </text>
                  </g>
                ))
              })()}
            </g>
          )
        }}
      </Frame>
      <div className="chart-legend">
        {series.map((s) => (
          <span key={s.name} style={{ color: s.color }}>
            <i className={s.dashed ? 'dash' : 'line'} style={{ background: s.dashed ? undefined : s.color, color: s.color }} />
            <span style={{ color: 'var(--ink-3)' }}>{s.name}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ Economic profit (Marimekko) */

export function EconomicProfit({
  segments,
  format,
  height = 250,
}: {
  segments: { label: string; ic: number; spread: number; ep: number }[]
  format: Fmt
  height?: number
}) {
  const totalIc = segments.reduce((a, s) => a + s.ic, 0)
  const ext = Math.max(...segments.map((s) => Math.abs(s.spread)))
  const [d0, d1] = niceDomain(Math.min(-0.01, ...segments.map((s) => s.spread)), Math.max(0.01, ...segments.map((s) => s.spread)), 4)
  return (
    <Frame height={height} label="부문별 경제적 이익">
      {(w) => {
        const m = { l: 46, r: 10, t: 16, b: 44 }
        const x = linear([0, totalIc], [m.l, w - m.r])
        const y = linear([Math.min(d0, -ext * 0.2), d1], [height - m.b, m.t])
        let acc = 0
        return (
          <g>
            <YGrid y={y} values={ticks(Math.min(d0, -ext * 0.2), d1, 4)} x0={m.l} x1={w - m.r} fmt={(v) => (v * 100).toFixed(0) + '%p'} />
            <line className="zero" x1={m.l} x2={w - m.r} y1={y(0)} y2={y(0)} />
            {segments.map((s) => {
              const x0 = x(acc)
              acc += s.ic
              const x1 = x(acc)
              const up = s.spread >= 0
              return (
                <g key={s.label}>
                  <rect
                    x={x0 + 1}
                    width={Math.max(1, x1 - x0 - 2)}
                    y={up ? y(s.spread) : y(0)}
                    height={Math.abs(y(s.spread) - y(0))}
                    fill={up ? 'var(--accent)' : 'var(--neg)'}
                    opacity={up ? 0.85 : 0.7}
                  >
                    <title>
                      {s.label}: ROIC−WACC {(s.spread * 100).toFixed(1)}%p · 투하자본 {format(s.ic)} · 경제적 이익 {format(s.ep)}
                    </title>
                  </rect>
                  <text x={(x0 + x1) / 2} y={height - m.b + 14} textAnchor="middle" style={{ fontSize: 10.5, fill: 'var(--ink-2)' }}>
                    {s.label}
                  </text>
                  <text x={(x0 + x1) / 2} y={height - m.b + 27} textAnchor="middle" className="tnum" style={{ fontSize: 10, fill: up ? 'var(--pos)' : 'var(--neg)' }}>
                    {(s.ep >= 0 ? '+' : '−') + format(Math.abs(s.ep))}
                  </text>
                </g>
              )
            })}
          </g>
        )
      }}
    </Frame>
  )
}

/* ------------------------------------------------------------------ Convergence */

export function Convergence({ points, format, height = 180 }: { points: { n: number; mean: number; se: number }[]; format: Fmt; height?: number }) {
  const lo = points.map((p) => p.mean - 1.96 * p.se)
  const hi = points.map((p) => p.mean + 1.96 * p.se)
  const [d0, d1] = niceDomain(Math.min(...lo), Math.max(...hi), 4)
  return (
    <Frame height={height} label="수렴 진단">
      {(w) => {
        const m = { l: 56, r: 12, t: 10, b: 26 }
        const lx = (n: number) => Math.log10(n)
        const x = linear([lx(points[0].n), lx(points[points.length - 1].n)], [m.l, w - m.r])
        const y = linear([d0, d1], [height - m.b, m.t])
        const band = `M${points.map((p, i) => `${x(lx(p.n))} ${y(hi[i])}`).join(' L')} L${[...points].reverse().map((p, i) => `${x(lx(p.n))} ${y(lo[points.length - 1 - i])}`).join(' L')} Z`
        return (
          <g>
            <YGrid y={y} values={ticks(d0, d1, 4)} x0={m.l} x1={w - m.r} fmt={format} />
            <path d={band} fill="var(--band)" />
            <path d={`M${points.map((p) => `${x(lx(p.n))} ${y(p.mean)}`).join(' L')}`} fill="none" stroke="var(--accent)" strokeWidth={1.8} />
            {points.map((p) => (
              <g key={p.n}>
                <circle cx={x(lx(p.n))} cy={y(p.mean)} r={2.6} fill="var(--accent)" />
                <text x={x(lx(p.n))} y={height - m.b + 16} textAnchor="middle" className="tnum" style={{ fontSize: 10 }}>
                  {p.n >= 1000 ? `${p.n / 1000}k` : p.n}
                </text>
              </g>
            ))}
          </g>
        )
      }}
    </Frame>
  )
}

/* ------------------------------------------------------------------ Horizontal signed bars (e.g. rank correlation) */

export function SignedBars({ rows, format, domain = [-1, 1] }: { rows: { label: string; value: number; tone?: Tone }[]; format: Fmt; domain?: [number, number] }) {
  const rowH = 22
  const height = rows.length * rowH + 12
  return (
    <Frame height={height} minWidth={360} label="순위 상관">
      {(w) => {
        const m = { l: Math.min(190, w * 0.36), r: 46, t: 6 }
        const x = linear(domain, [m.l, w - m.r])
        return (
          <g>
            <line className="zero" x1={x(0)} x2={x(0)} y1={0} y2={height} />
            {rows.map((r, i) => {
              const cy = m.t + i * rowH + rowH / 2
              const v = r.value
              return (
                <g key={r.label}>
                  <text x={m.l - 8} y={cy + 3.5} textAnchor="end" style={{ fill: r.tone === 'warn' ? 'var(--warn)' : 'var(--ink-2)' }}>
                    {r.label}
                  </text>
                  <rect x={Math.min(x(0), x(v))} width={Math.abs(x(v) - x(0))} y={cy - 6} height={12} fill={v >= 0 ? 'var(--accent)' : 'var(--neg)'} opacity={0.8} rx={2} />
                  <text x={(v >= 0 ? x(v) + 6 : x(0) + 6)} y={cy + 3.5} className="tnum" style={{ fontSize: 10.5 }}>
                    {format(v)}
                  </text>
                </g>
              )
            })}
          </g>
        )
      }}
    </Frame>
  )
}

/* ------------------------------------------------------------------ Sparkline */

export function Sparkline({ values, width = 84, height = 22, color = 'var(--accent)' }: { values: number[]; width?: number; height?: number; color?: string }) {
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const x = linear([0, values.length - 1], [2, width - 2])
  const y = linear([lo, hi === lo ? lo + 1 : hi], [height - 3, 3])
  return (
    <svg width={width} height={height} className="chart" aria-hidden="true">
      <path d={`M${values.map((v, i) => `${x(i)} ${y(v)}`).join(' L')}`} fill="none" stroke={color} strokeWidth={1.4} />
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={2.2} fill={color} />
    </svg>
  )
}

/* ------------------------------------------------------------------ Heatmap (HTML) */

export function Heatmap({
  rowLabels,
  colLabels,
  values,
  center,
  format,
  rowTitle,
  colTitle,
}: {
  rowLabels: string[]
  colLabels: string[]
  values: number[][]
  center: [number, number]
  format: Fmt
  rowTitle: string
  colTitle: string
}) {
  const ref = values[center[0]][center[1]]
  const ext = Math.max(...values.flat().map((v) => Math.abs(v - ref))) || 1
  return (
    <div className="tbl-wrap">
      <table className="tbl dense" style={{ tableLayout: 'fixed' }}>
        <thead>
          <tr>
            <th style={{ width: 110 }}>
              {rowTitle} ＼ {colTitle}
            </th>
            {colLabels.map((c) => (
              <th key={c} className="num">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {values.map((row, i) => (
            <tr key={i}>
              <td className="mono small">{rowLabels[i]}</td>
              {row.map((v, j) => {
                const d = (v - ref) / ext
                const isC = i === center[0] && j === center[1]
                const bg = d >= 0 ? `color-mix(in srgb, var(--pos) ${Math.round(d * 32)}%, transparent)` : `color-mix(in srgb, var(--neg) ${Math.round(-d * 32)}%, transparent)`
                return (
                  <td key={j} className="num" style={{ background: bg, fontWeight: isC ? 700 : 400, outline: isC ? '1.5px solid var(--ink-2)' : undefined, outlineOffset: -2 }}>
                    {format(v)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
