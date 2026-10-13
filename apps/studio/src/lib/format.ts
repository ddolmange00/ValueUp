const nf0 = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })
const nf1 = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const nf2 = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const MINUS = '−'

function sign(v: number, signed: boolean): string {
  if (v < 0) return MINUS
  return signed && v > 0 ? '+' : ''
}

/** 억원, thousands separators: 8,631억 */
export function eok(v: number | null | undefined, opts: { signed?: boolean; unit?: boolean } = {}): string {
  if (v == null || !Number.isFinite(v)) return '–'
  const s = sign(v, !!opts.signed) + nf0.format(Math.abs(v))
  return opts.unit === false ? s : s + '억'
}

/** 조원 with two decimals: 9.00조 */
export function jo(v: number | null | undefined, opts: { signed?: boolean } = {}): string {
  if (v == null || !Number.isFinite(v)) return '–'
  return sign(v, !!opts.signed) + nf2.format(Math.abs(v) / 10000) + '조'
}

/** Money in 억원, switching to 조 above 10,000억 */
export function krw(v: number | null | undefined, opts: { signed?: boolean } = {}): string {
  if (v == null || !Number.isFinite(v)) return '–'
  return Math.abs(v) >= 10000 ? jo(v, opts) : eok(v, opts)
}

export function pct(v: number | null | undefined, digits = 1, opts: { signed?: boolean } = {}): string {
  if (v == null || !Number.isFinite(v)) return '–'
  const x = v * 100
  const f = digits === 0 ? nf0 : digits === 2 ? nf2 : nf1
  return sign(x, !!opts.signed) + f.format(Math.abs(x)) + '%'
}

/** percentage points from a fraction difference */
export function pp(v: number | null | undefined, digits = 1): string {
  if (v == null || !Number.isFinite(v)) return '–'
  const x = v * 100
  const f = digits === 2 ? nf2 : nf1
  return sign(x, true) + f.format(Math.abs(x)) + '%p'
}

export function bp(v: number): string {
  return sign(v, true) + nf0.format(Math.abs(v)) + 'bp'
}

export function mult(v: number | null | undefined, digits = 2, opts: { signed?: boolean } = {}): string {
  if (v == null || !Number.isFinite(v)) return '–'
  const f = digits === 1 ? nf1 : nf2
  return sign(v, !!opts.signed) + f.format(Math.abs(v)) + 'x'
}

export function num(v: number | null | undefined, digits = 0, opts: { signed?: boolean } = {}): string {
  if (v == null || !Number.isFinite(v)) return '–'
  const f = digits === 0 ? nf0 : digits === 1 ? nf1 : nf2
  return sign(v, !!opts.signed) + f.format(Math.abs(v))
}

export function ms(v: number): string {
  if (v >= 1000) return nf1.format(v / 1000) + 's'
  if (v >= 10) return nf0.format(v) + 'ms'
  return nf1.format(v) + 'ms'
}

export function bytes(v: number): string {
  if (v >= 1 << 20) return nf1.format(v / (1 << 20)) + ' MB'
  if (v >= 1 << 10) return nf0.format(v / (1 << 10)) + ' KB'
  return nf0.format(v) + ' B'
}

const KST = 9 * 60 * 60 * 1000

/** ISO (UTC) -> 2026.10.13 18:59 (KST) */
export function dt(iso: string | null | undefined): string {
  if (!iso) return '–'
  const d = new Date(new Date(iso).getTime() + KST)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}.${p(d.getUTCMonth() + 1)}.${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`
}

/** 2026-06-11 -> 2026.06.11 */
export function date(iso: string | null | undefined): string {
  if (!iso) return '–'
  return iso.slice(0, 10).replace(/-/g, '.')
}

export function shortHash(h: string, n = 12): string {
  return h.slice(0, n)
}
