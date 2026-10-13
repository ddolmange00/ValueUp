// Mirrors services/valueup/contracts.py and the JSON written by services/scripts/build_fixtures.py.

export type Grade = 'A' | 'B' | 'C' | 'D' | 'SYN'
export type StageStatus = 'ok' | 'warn' | 'skipped' | 'failed' | 'pending'

export interface StageResult {
  stage: string
  status: StageStatus
  ms: number
  impl: string
  detail: string
}

export interface Disclosure {
  kind: string
  label: string
  evidence: string
  page: number
  effect: string
}

export interface EntityCount {
  kind: string
  value: string
  count: number
}

export interface DocumentRecord {
  id: string
  sha256: string
  file_name: string
  title: string
  title_ko?: string | null
  summary_ko?: string | null
  counterpart?: string | null
  publisher: string
  publisher_type: string
  doc_type: string
  lang: string
  published_at: string | null
  published_at_source: string
  retrieved_at: string | null
  source_url: string | null
  pages: number
  bytes: number
  chars: number
  boilerplate_lines_removed: number
  grade: Grade
  grade_reasons: string[]
  routing: string[]
  disclosures: Disclosure[]
  entities: EntityCount[]
  chunks: number
  claims: number
  stages: StageResult[]
}

export type ClaimKind = 'fact' | 'allegation' | 'interpretation' | 'opinion' | 'forecast' | 'demand' | 'position'
export type ClaimStatus =
  | 'unverified'
  | 'verifiable'
  | 'confirmed'
  | 'conflicting'
  | 'pending_proceeding'
  | 'reserved'
  | 'not_verifiable'

export interface Claim {
  id: string
  doc_id: string
  page: number
  kind: ClaimKind
  speaker: string
  subject: string
  text_ko: string
  quote: string | null
  numbers: string[]
  status: ClaimStatus
  status_note: string
  primary_evidence: string
  topics: string[]
  hypotheses: string[]
  related: string[]
  annotator: string
}

export interface StageStat {
  stage: string
  impl: string
  status: Record<string, number>
  mean_ms: number
  p95_ms: number
  total_ms: number
}

export interface PipelineRun {
  id: string
  pipeline_version: string
  started_at: string
  finished_at: string
  documents: number
  chunks: number
  claims: number
  failures: { file: string; error: string }[]
  chunk_chars_mean: number
  stage_stats: StageStat[]
  annotation_version: string
}

export interface CostLine {
  key: string
  label: string
  ratio: number
  variable: boolean
}

export interface BaseCase {
  id: string
  name: string
  year: number
  revenue: number
  byproduct_share: number
  cost_lines: CostLine[]
  tax_rate: number
  dio: number
  dso: number
  dpo: number
  net_fixed_assets: number
  net_debt: number
  non_operating_assets: number
  nonop_recognition: number
  wacc: number
  g: number
  shares_mn: number
  market_cap: number
}

export interface Snapshot {
  revenue: number
  costs: Record<string, number>
  ebit: number
  op_margin: number
  nopat: number
  nwc: number
  ic: number
  roic: number
  wacc: number
  g: number
  ev: number
  ev_ic: number
  net_debt: number
  equity: number
  book_equity: number
  pbr: number
  eva: number
}

export interface TreeNode {
  id: string
  parent: string | null
  label: string
  value: number
  unit: string
  formula: string
}

export interface HistoryRow {
  year: number
  revenue: number
  ebit: number
  da: number
  ebitda: number
  nwc: number
  nfa: number
  ic: number
  nonop: number
  net_debt: number
  interest: number
  nonop_income: number
  ebt: number
  ni: number
  capex: number
  nonop_invest: number
  dividends: number
  buybacks: number
  ocf: number
  fcf: number
  book_equity: number
  nopat: number
  roic: number
  wacc: number
  coe: number
  eva: number
  roe: number
  market_cap: number
  pbr: number
  per: number
  ev: number
  ev_ebitda: number
  payout: number
  op_margin: number
  dupont_tax: number
  dupont_interest: number
  dupont_margin: number
  dupont_turnover: number
  dupont_leverage: number
}

export interface Summary {
  p05: number | null
  p10: number | null
  p25: number | null
  p50: number | null
  p75: number | null
  p90: number | null
  p95: number | null
  mean: number | null
  sd: number | null
  finite_share: number
}

export interface Hist {
  edges: number[]
  counts: number[]
}

export interface RunResult {
  run_id: string
  engine_version: string
  scenario: { id: string; name: string; description: string }
  config: {
    n: number
    seed: number
    years: number
    market_variance: boolean
    nonop_sold: number
    wacc_bp: number
    margin_shift: number
    usecases: string[]
  }
  base: Snapshot
  plan: Snapshot
  plan_npv: number
  plan_d_equity_pv: number
  summary: Record<
    'd_equity_pv' | 'npv' | 'd_equity_runrate' | 'pbr_runrate' | 'roic_runrate' | 'margin_uplift_pp' | 'payback_years',
    Summary
  >
  prob: { npv_positive: number; pbr_ge_1: number; roic_gt_wacc: number }
  hist: { d_equity_pv: Hist; pbr_runrate: Hist }
  fan_roic: { year: number; p05: number; p25: number; p50: number; p75: number; p95: number }[]
  wacc_mean: number
  tornado: { key: string; label: string; kind: string; lo: number; hi: number }[]
  spearman: { key: string; label: string; rho: number }[]
  bridge: { key: string; label: string; kind: string; delta: number }[]
  convergence: { n: number; mean: number; se: number }[]
  fcf_plan: number[]
}

export interface ScenarioIndexRow {
  id: string
  run_id: string
  name: string
  description: string
  usecases: string[]
  levers: { nonop_sold: number; wacc_bp: number; margin_shift: number }
  market_variance: boolean
  npv_p50: number
  d_equity_pv_p50: number
  pbr_p50: number
  p_pbr_ge_1: number
  p_npv_pos: number
}

export interface UseCaseDef {
  id: string
  name: string
  process: string
  process_group: string
  mechanism: string
  kpis: { name: string; unit: string; direction: 'up' | 'down' }[]
  fin_lines: string[]
  levers: { target: string; effect: [number, number, number]; note: string }[]
  capex: [number, number, number]
  one_off_opex_ratio: number
  run_opex_ratio: number
  lag_years: number
  ramp_years: number
  disruption: number
  p_success: number
  grade: Grade
  evidence: { kind: string; label: string }[]
  data_needed: string[]
  status: string
  owner: string
  depends_on: string[]
}

export interface Peer {
  name: string
  type: string
  roe: number
  pbr: number
}

export interface Segment {
  key: string
  label: string
  revenue: number
  ebit: number
  ic: number
  roic: number
  ep: number
  ev_ebitda_peer: number
}

export interface ValuationMethod {
  label: string
  basis: string
  lo: number
  mid: number
  hi: number
}
