// TypeScript port of services/valueup/verifier/numeric.py.
// Runs in the browser so report and trace screens show live verdicts.

export interface NumberMention {
  raw: string
  value: number
  unit: string
  tolerance: number
}

export interface Fact {
  ref: string
  value: number
  unit: string // krw_eok | usd_mn | pct | pp | bp | multiple | ratio | ratio_pp
  grade?: string
  label?: string
}

export type VerdictCode = 'PASS' | 'NO_CITATION' | 'MISMATCH' | 'UNKNOWN_REF' | 'ATTRIBUTION'

export interface Verdict {
  ok: boolean
  code: VerdictCode
  mentions: NumberMention[]
  cites: string[]
  details: string[]
}

export const VERIFIER_VERSION = 'verifier-0.2.0'

const CITE = /\[([A-Z]{1,5}-[0-9A-Z][0-9A-Z\-#.]*)\]/g
const ATTRIBUTION = /(주장|밝혔|밝힌다|밝히|에 따르면|라고|고 적는다|고 쓴다|측은|성명서는|보도했|보도한다|인용|의견)/

type Kind = 'krw_jo_eok' | 'krw_jo' | 'krw_eok' | 'krw_en' | 'usd' | 'usd_ko' | 'pp' | 'bp' | 'pct' | 'multiple'
const PATTERNS: [RegExp, Kind][] = [
  [/(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s?조\s?(\d{1,3}(?:,\d{3})*|\d+)\s?억\s?원?/g, 'krw_jo_eok'],
  [/(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s?조\s?원/g, 'krw_jo'],
  [/(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s?억\s?원/g, 'krw_eok'],
  [/KRW\s?(\d+)(?:\.(\d+))?\s?(billion|trillion)/gi, 'krw_en'],
  [/\$\s?(\d+)(?:\.(\d+))?\s?(mn|million|bn|billion)/gi, 'usd'],
  [/(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s?(만|억)\s?달러/g, 'usd_ko'],
  [/(\d+)(?:\.(\d+))?\s?%\s?p/g, 'pp'],
  [/(\d+)(?:\.(\d+))?\s?bp\b/g, 'bp'],
  [/(\d+)(?:\.(\d+))?\s?%/g, 'pct'],
  [/(\d+)(?:\.(\d+))?\s?(?:x|배)(?![a-z])/g, 'multiple'],
]

function parse(int: string, frac?: string): [number, number] {
  const v = parseFloat(int.replace(/,/g, '') + (frac ? '.' + frac : ''))
  return [v, frac ? frac.length : 0]
}

export function extractNumbers(text: string): NumberMention[] {
  const body = text.replace(CITE, ' ')
  const taken: [number, number][] = []
  const found: (NumberMention & { at: number })[] = []
  for (const [re, kind] of PATTERNS) {
    re.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = re.exec(body))) {
      const s = m.index
      const e = s + m[0].length
      if (taken.some(([a, b]) => (a <= s && s < b) || (a < e && e <= b))) continue
      taken.push([s, e])
      if (kind === 'krw_jo_eok') {
        const [jo] = parse(m[1], m[2])
        const [eok] = parse(m[3])
        found.push({ raw: m[0], value: jo * 10000 + eok, unit: 'krw_eok', tolerance: 0.5, at: s })
      } else if (kind === 'krw_jo') {
        const [v, d] = parse(m[1], m[2])
        found.push({ raw: m[0], value: v * 10000, unit: 'krw_eok', tolerance: 0.5 * 10 ** -d * 10000, at: s })
      } else if (kind === 'krw_eok') {
        const [v, d] = parse(m[1], m[2])
        found.push({ raw: m[0], value: v, unit: 'krw_eok', tolerance: 0.5 * 10 ** -d, at: s })
      } else if (kind === 'krw_en') {
        const [v, d] = parse(m[1], m[2])
        const scale = m[3].toLowerCase() === 'billion' ? 10 : 10000
        found.push({ raw: m[0], value: v * scale, unit: 'krw_eok', tolerance: 0.5 * 10 ** -d * scale, at: s })
      } else if (kind === 'usd_ko') {
        const [v, d] = parse(m[1], m[2])
        const scale = m[3] === '만' ? 0.01 : 100
        found.push({ raw: m[0], value: v * scale, unit: 'usd_mn', tolerance: 0.5 * 10 ** -d * scale, at: s })
      } else if (kind === 'usd') {
        const [v, d] = parse(m[1], m[2])
        const scale = ['mn', 'million'].includes(m[3].toLowerCase()) ? 1 : 1000
        found.push({ raw: m[0], value: v * scale, unit: 'usd_mn', tolerance: 0.5 * 10 ** -d * scale, at: s })
      } else {
        const [v, d] = parse(m[1], m[2])
        found.push({ raw: m[0], value: v, unit: kind, tolerance: 0.5 * 10 ** -d, at: s })
      }
    }
  }
  return found.sort((a, b) => a.at - b.at).map(({ at: _at, ...rest }) => rest)
}

function matches(m: NumberMention, f: Fact): boolean {
  let value = f.value
  let unit = f.unit
  if (unit === 'ratio') {
    value *= 100
    unit = 'pct'
  } else if (unit === 'ratio_pp') {
    value *= 100
    unit = 'pp'
  }
  // v0 compares magnitudes; signs are carried by words the rule does not parse
  return m.unit === unit && Math.abs(m.value - Math.abs(value)) <= m.tolerance + 1e-9
}

export function verifySentence(text: string, facts: Record<string, Fact[]>): Verdict {
  const cites = Array.from(text.matchAll(CITE)).map((m) => m[1])
  const mentions = extractNumbers(text)
  const key = (c: string) => c.split('#')[0]
  if (!mentions.length) {
    const grades = new Set(cites.flatMap((c) => (facts[key(c)] ?? []).map((f) => f.grade ?? 'A')))
    if (cites.length && grades.size === 1 && grades.has('C') && !ATTRIBUTION.test(text))
      return { ok: false, code: 'ATTRIBUTION', mentions, cites, details: ['C등급 출처만 인용한 문장은 발화 주체를 밝혀야 함'] }
    return { ok: true, code: 'PASS', mentions, cites, details: [] }
  }
  if (!cites.length) return { ok: false, code: 'NO_CITATION', mentions, cites, details: mentions.map((m) => `근거 없는 수치: ${m.raw}`) }
  const unknown = cites.filter((c) => !(key(c) in facts))
  if (unknown.length) return { ok: false, code: 'UNKNOWN_REF', mentions, cites, details: unknown.map((c) => `등록되지 않은 참조: ${c}`) }
  const pool = cites.flatMap((c) => facts[key(c)])
  const details = mentions.filter((m) => !pool.some((f) => matches(m, f))).map((m) => `'${m.raw}'와 일치하는 값이 인용 근거에 없음`)
  if (details.length) return { ok: false, code: 'MISMATCH', mentions, cites, details }
  const grades = new Set(pool.map((f) => f.grade ?? 'A'))
  if (grades.size === 1 && grades.has('C') && !ATTRIBUTION.test(text))
    return { ok: false, code: 'ATTRIBUTION', mentions, cites, details: ['C등급 출처만 인용한 문장은 발화 주체를 밝혀야 함'] }
  return { ok: true, code: 'PASS', mentions, cites, details: [] }
}
