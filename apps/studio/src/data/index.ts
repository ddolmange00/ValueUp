import type {
  BaseCase,
  Claim,
  DocumentRecord,
  HistoryRow,
  Peer,
  PipelineRun,
  RunResult,
  ScenarioIndexRow,
  Segment,
  Snapshot,
  TreeNode,
  UseCaseDef,
  ValuationMethod,
} from '../domain/types'

import kzDocuments from './kz/documents.json'
import kzClaims from './kz/claims.json'
import kzRun from './kz/pipeline_run.json'
import s1Base from './s1/base.json'
import s1History from './s1/history.json'
import s1Peers from './s1/peers.json'
import s1Segments from './s1/segments.json'
import s1Valuation from './s1/valuation.json'
import s1Scenarios from './s1/scenarios.json'
import run0412 from './s1/runs/RUN-261013-0412.json'
import run0415 from './s1/runs/RUN-261013-0415.json'
import run0417 from './s1/runs/RUN-261013-0417.json'
import run0419 from './s1/runs/RUN-261013-0419.json'
import catalog from './contracts/ax-catalog.json'
import meta from './meta.json'

export const kz = {
  documents: kzDocuments as unknown as DocumentRecord[],
  claims: kzClaims as unknown as Claim[],
  run: kzRun as unknown as PipelineRun,
}

export const s1 = {
  base: s1Base.base as unknown as BaseCase,
  snapshot: s1Base.snapshot as unknown as Snapshot,
  tree: s1Base.tree as unknown as TreeNode[],
  history: s1History.rows as unknown as HistoryRow[],
  capm: s1History.capm as { rf: number; beta: number; erp: number; kd_pre_tax: number; coe: number },
  peers: s1Peers as unknown as {
    peers: Peer[]
    self: { name: string; roe: number; pbr: number }
    fit: { slope: number; intercept: number; r2: number; se: number; implied_pbr: number }
  },
  segments: s1Segments as unknown as { segments: Segment[]; unallocated_ebit: number; wacc: number },
  valuation: s1Valuation as unknown as {
    methods: ValuationMethod[]
    market_cap: number
    book_equity: number
    shares_mn: number
    sensitivity: { g: number[]; rows: { wacc: number; values: number[] }[] }
    reverse: { ev_market: number; ev_ic_market: number; implied_roic: number; current_roic: number; wacc: number; g: number }
  },
  scenarios: s1Scenarios as unknown as ScenarioIndexRow[],
  runs: Object.fromEntries(
    [run0412, run0415, run0417, run0419].map((r) => [r.run_id, r as unknown as RunResult]),
  ) as Record<string, RunResult>,
}

export const axCatalog = catalog as unknown as { version: string; note: string; usecases: UseCaseDef[] }
export const versions = meta as { engine_version: string; pipeline_version: string }

export function docById(id: string): DocumentRecord | undefined {
  return kz.documents.find((d) => d.id === id)
}
