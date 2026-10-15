// Runs the prototype engine (value-up-engine.html) headless and writes reference vectors
// to contracts/kz-agm-vectors.json. The TS and Python ports must reproduce these numbers.
//   node prototype/extract-vectors.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const html = readFileSync(join(here, 'value-up-engine.html'), 'utf8')
const core = html.slice(html.indexOf('const DATA = ['), html.indexOf('function buildLevers()'))
const risks = html.slice(html.indexOf('function issFor'), html.indexOf('function renderRisk()'))
const P = new Function(core + risks + '\nreturn {DEF,PRESETS,plans,PLAN_KEYS,value,impliedROE,RISKS,STEPS,chain};')()

const st = (o) => Object.assign({}, P.DEF, o)
const pick = (r) => ({ perShare: r.perShare, ROE: r.ROE, NI: r.NI, r: r.r })
const cases = [
  ['base', {}],
  ['ag 40', { ag: 40 }], ['ag 80', { ag: 80 }], ['zn 3500', { zn: 3500 }], ['fx 1300', { fx: 1300 }],
  ['pfrev 20000', { pfrev: 20000 }], ['pfrev 10000', { pfrev: 10000 }],
  ['leak 15', { leak: 15 }], ['wc 15000', { wc: 15000 }],
  ['croic 6', { croic: 6 }], ['croic 14', { croic: 14 }], ['cover 30', { cover: 30 }], ['cdelay 2', { cdelay: 2 }],
  ['tcsa 100', { tcsa: 100 }], ['cshare 66', { cshare: 66 }],
  ['nc 5000', { nc: 5000 }], ['inv 50000 roic 12', { inv: 50000, roic: 12 }], ['coe 50', { coe: 50 }],
  ['pay 60', { pay: 60 }], ['iss 10', { iss: 10 }],
  ['ax preset', P.PRESETS.ax],
]
for (const [k, v] of Object.entries(P.PRESETS)) cases.push(['preset ' + k, v])
const planOf = (p) => { const s = st({}); P.PLAN_KEYS.forEach(([k]) => (s[k] = P.plans[p][k])); return s }
const vectors = cases.map(([name, set]) => ({ name, set, expected: pick(P.value(st(set))) }))
vectors.push({ name: 'plan co', set: planOf('co'), expected: pick(P.value(planOf('co'))) })
vectors.push({ name: 'plan mbk', set: planOf('mbk'), expected: pick(P.value(planOf('mbk'))) })
const riskVectors = P.RISKS.map((r, i) => ({
  index: i, name: r.name,
  apply: P.value(r.apply(st({}))).perShare,
  mit: P.value(r.mit(st({}))).perShare,
}))
const ch = P.chain(Object.assign({}, P.DEF, { pfk: 0 }), st(P.PRESETS.gov), P.STEPS)
writeFileSync(join(here, '../contracts/kz-agm-vectors.json'), JSON.stringify({
  source: 'prototype/value-up-engine.html',
  defaults_note: 'set는 프로토타입 기본값(DEF) 위에 덮어쓰는 값',
  impliedROE: P.impliedROE(),
  vectors,
  risks: riskVectors,
  chain_gov: { from: { pfk: 0 }, to: P.PRESETS.gov, rows: ch.rows.map((r) => ({ k: r.st.k, dps: r.dps })), final: ch.final.perShare },
}, null, 1) + '\n')
console.log(vectors.length, 'vectors')
