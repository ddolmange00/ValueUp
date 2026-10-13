import { useLayoutEffect, useRef, useState, type RefObject } from 'react'

export type Scale = ((v: number) => number) & { domain: [number, number]; range: [number, number] }

export function linear(domain: [number, number], range: [number, number]): Scale {
  const [d0, d1] = domain
  const [r0, r1] = range
  const span = d1 - d0 || 1
  const f = ((v: number) => r0 + ((v - d0) / span) * (r1 - r0)) as Scale
  f.domain = domain
  f.range = range
  return f
}

/** "Nice" tick values covering [min, max]. */
export function ticks(min: number, max: number, count = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return []
  if (min === max) return [min]
  const span = max - min
  const raw = span / Math.max(1, count)
  const mag = Math.pow(10, Math.floor(Math.log10(raw)))
  const norm = raw / mag
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag
  const start = Math.ceil(min / step - 1e-9) * step
  const out: number[] = []
  for (let v = start; v <= max + step * 1e-6; v += step) out.push(Math.round(v / step) * step)
  return out
}

/** Expand [min, max] outward to nice bounds. */
export function niceDomain(min: number, max: number, count = 5): [number, number] {
  if (min === max) return [min - 1, max + 1]
  const t = ticks(min, max, count)
  const step = t.length > 1 ? t[1] - t[0] : Math.abs(max - min)
  return [Math.floor(min / step) * step, Math.ceil(max / step) * step]
}

export function useWidth<T extends HTMLElement>(): [RefObject<T>, number] {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setW(Math.floor(el.getBoundingClientRect().width))
    const ro = new ResizeObserver((entries) => {
      const width = Math.floor(entries[0].contentRect.width)
      setW((prev) => (Math.abs(prev - width) > 1 ? width : prev))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

/** Spread label x-positions so they do not overlap; returns adjusted positions. */
export function spreadLabels(xs: number[], minGap: number, lo: number, hi: number): number[] {
  const idx = xs.map((x, i) => ({ x, i })).sort((a, b) => a.x - b.x)
  for (let k = 1; k < idx.length; k++) {
    if (idx[k].x - idx[k - 1].x < minGap) idx[k].x = idx[k - 1].x + minGap
  }
  const overflow = idx.length ? idx[idx.length - 1].x - hi : 0
  if (overflow > 0) for (const it of idx) it.x -= overflow
  for (let k = 0; k < idx.length; k++) if (idx[k].x < lo) idx[k].x = lo
  const out = new Array(xs.length)
  for (const it of idx) out[it.i] = it.x
  return out
}
