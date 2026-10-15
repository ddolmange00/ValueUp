// AGM value-up module: the selected driver tree, scoring, pledge cards and the build plan.
// Lever math lives in engine/rim.ts; sensitivities here are computed live, never typed in.
import packJson from './contracts/kz-agm-pack.json'
import type { AgmPack, AgmState } from '../engine/rim'

export const agmPack = packJson as unknown as AgmPack

export type Control = 'ctl' | 'part' | 'ext'
export type NodeStatus = 'keep' | 'boost' | 'new' | 'merge' | 'range' | 'split'
export type MbkTag = 'raised' | 'playbook' | 'none'
export type Audience = 'inst' | 'retail'

export interface Pledge {
  problem: string
  commit: string
  kpi: string
  owner: string
  by: string
}

export interface AgmNode {
  id: string
  parent: string | null
  title: string
  sub: string
  kind: 'root' | 'branch' | Control
  status?: NodeStatus
  /** Lever values that express this driver's scenario (applied alone on the current state). */
  set?: AgmState
  setLabel?: string
  set2?: { label: string; set: AgmState }
  /** Fixed per-share figure that is not a lever (tail risk). */
  tail?: 'guarantee'
  /** Selection scores A..E (1–3): weakness/risk, per-share impact, control, resonance, MBK interest. */
  score?: [number, number, number, number, number]
  mbk?: MbkTag
  audience?: Audience[]
  def: string
  formula?: string
  kpi?: string
  q?: string
  grade?: string
  claims?: string[]
  hyps?: string[]
  /** For drivers without a lever yet: how the lever will be built. */
  proposal?: string
  pledge?: Pledge
}

export const CONTROL_LABEL: Record<Control, string> = { ctl: '경영 통제 가능', part: '부분 통제', ext: '외부 변수' }
export const STATUS_LABEL: Record<NodeStatus, string> = {
  keep: '유지',
  boost: '유지·보강',
  new: '신규',
  merge: '통합',
  range: '범위로만 표시',
  split: '분해 예정',
}
export const MBK_LABEL: Record<MbkTag, string> = { raised: 'MBK 측 제기', playbook: 'PE 플레이북상 예상', none: '언급 없음' }
export const SCORE_AXES = [
  { key: 'A', label: '약점·리스크 크기', w: 3 },
  { key: 'B', label: '주당 영향', w: 2 },
  { key: 'C', label: '통제 가능성', w: 2 },
  { key: 'D', label: '주주 공감도', w: 2 },
  { key: 'E', label: 'MBK 관심도', w: 1 },
] as const

export function weightedScore(s: AgmNode['score']): number | null {
  if (!s) return null
  return s.reduce((a, v, i) => a + v * SCORE_AXES[i].w, 0)
}

/** 30 points max. Core ≥ 20, supporting 14–19, internal below. External drivers sit outside the ranking. */
export function tier(n: AgmNode): { label: string; tone: 'accent' | 'neutral' | 'warn' } | null {
  if (n.kind === 'ext') return { label: '평가에서 분리', tone: 'neutral' }
  const w = weightedScore(n.score)
  if (w == null) return null
  if (w >= 20) return { label: '주총 핵심', tone: 'accent' }
  if (w >= 14) return { label: '보조', tone: 'neutral' }
  return { label: '내부 관리', tone: 'warn' }
}

export const AGM_TREE: AgmNode[] = [
  {
    id: 'root',
    parent: null,
    title: '주당 내재가치',
    sub: '자기자본 + 초과이익의 현재가치',
    kind: 'root',
    def: '주당가치 = (자기자본 + 앞으로 벌 이익 중 자본비용을 넘는 부분의 현재가치) ÷ 발행주식수. 주가가 장부가의 몇 배인지는 ROE가 자본비용을 얼마나 넘는지로 정해진다.',
    formula: 'P/B = 1 + (ROE − 자본비용) ÷ (자본비용 − 성장률)',
    kpi: 'ROE, 주당순자산, 주당 배당·소각',
    q: '회사는 2029년 ROE 목표를 몇 %로 잡고 있으며, 그 경로를 동인별로 공개할 수 있는가?',
  },
  // ① 본업
  {
    id: 'B1',
    parent: 'root',
    title: '① 본업 수익성 (제련)',
    sub: '잘하는 영역: 기준선으로만 사용',
    kind: 'branch',
    def: '제련 본업은 원가 경쟁력이 강한 영역이라 공약의 중심이 아니다. 시세 효과를 걷어낸 기준선을 만들고, 약점(TC 하락에 따른 마진 압박)만 따로 다룬다.',
    formula: '영업이익 = 판매량 × (금속가 × 프리메탈 + TC/RC + 부산물) − 비용',
    kpi: '가격 고정 기준 영업이익, 제련 마진',
    q: '시세 효과를 뺀 영업이익(가격 고정 기준)을 분기마다 공개할 수 있는가?',
    hyps: ['H1'],
  },
  {
    id: 'mkt',
    parent: 'B1',
    title: '금속 가격·환율·TC',
    sub: '은 $65 · 아연 $3,000 · 1,420원',
    kind: 'ext',
    status: 'keep',
    def: '이익을 가장 크게 흔들지만 경영진이 통제할 수 없다. 계획안을 평가할 때는 양쪽에 똑같이 두고 분리한다.',
    formula: '은: (가격 − 기준) × 110억원/$ × (1 − 세율)',
    kpi: '가격 고정 기준 이익(시세 효과 분리)',
    q: '헤지 정책의 목표(변동성 축소인지 수익 추구인지)와 한도는 무엇인가?',
  },
  { id: 'ag', parent: 'mkt', title: '은 가격', sub: '기준 $65/oz', kind: 'ext', status: 'keep', set: { ag: 40 }, setLabel: '$65 → $40', set2: { label: '$65 → $80', set: { ag: 80 } }, def: '은 가격. 최근 이익 증가의 상당 부분을 설명한다.', grade: 'D' },
  { id: 'zn', parent: 'mkt', title: '아연 가격', sub: '기준 $3,000/t', kind: 'ext', status: 'keep', set: { zn: 3500 }, setLabel: '$3,000 → $3,500', def: '아연 가격. 프리메탈 비율만큼 이익에 들어온다.', grade: 'D' },
  { id: 'fx', parent: 'mkt', title: '원/달러 환율', sub: '기준 1,420원', kind: 'ext', status: 'keep', set: { fx: 1300 }, setLabel: '1,420 → 1,300원', def: '달러 연동 이익 비중(엔진 가정 80%)만큼 영향.', grade: 'D' },
  {
    id: 'tcb',
    parent: 'mkt',
    title: 'TC 벤치마크',
    sub: '2024~2025년 급락 (확인 필요)',
    kind: 'ext',
    status: 'new',
    def: '제련 수수료(TC)는 광산과 제련소의 협상으로 정해진다. 벤치마크가 크게 떨어져 제련 본업 마진이 줄었고, 귀금속 시세가 이를 가리고 있다는 가설.',
    proposal: '레버 초안 `tc`: (TC − 기준 TC) × 정광 처리량 × 환율 × (1 − 세율). 처리량·TC 계약 조건 확보 후 구현',
    grade: 'B/D',
  },
  {
    id: 'feed',
    parent: 'B1',
    title: '원료 조달 다변화',
    sub: '재활용 원료 비중 · 장기 계약',
    kind: 'part',
    status: 'new',
    score: [2, 2, 2, 1, 1],
    mbk: 'none',
    audience: ['inst'],
    def: 'TC 하락은 막을 수 없지만, 재활용 원료(스크랩·잔재물) 비중과 정광 계약 구조는 회사가 바꿀 수 있다. 온산 동 원료 중 미국 자원순환 공급 비중은 3.6%로 목표(2026년 26.1%)와 거리가 있다.',
    proposal: '레버 초안 `feed`: 재활용 원료 비중 +x%p × (정광 대비 원료비 절감) × 처리량. 원료별 단가 자료 필요',
    kpi: '재활용 원료 비중, 장기 계약 비중',
    q: '정광 조달처별 비중과 TC 계약 기간을 공개할 수 있는가?',
    grade: 'B/D',
  },
  {
    id: 'ax',
    parent: 'B1',
    title: '제련 공정 AX',
    sub: '회수율·소모품·에너지·가동률',
    kind: 'ctl',
    status: 'keep',
    set: { axR: 0.1, axC: 5, axE: 3, axU: 1 },
    setLabel: '기준안(회수율 +0.1%p 등)',
    score: [2, 1, 3, 2, 1],
    mbk: 'none',
    audience: ['inst'],
    def: '공정 데이터로 배소·침출·정액·전해 운전 조건을 맞춰 제련 마진을 높인다. 효과가 작고 근거가 해외 사례 수준이라 공약 중심보다는 KPI 공시 요구로 쓴다. 상세 과제는 AX 시나리오 화면에서 다룬다.',
    formula: '(금속 가치 × 회수율 개선 + 소모품 × 절감률 + 전력비 × 절감률 + 제련 이익 × 가동률 개선 − 운영비) × (1 − 세율) − 초기 투자',
    kpi: '금속별 회수율, 전해 전력원단위, 아연 분말 원단위, 설비 가동률',
    q: 'AI 기반 스마트 제련소를 표방한 지 3년이 넘었는데, 개선된 공정 지표가 있는가?',
    grade: 'D',
  },
  // ② 신사업
  {
    id: 'B2',
    parent: 'root',
    title: '② 신사업 수익성',
    sub: '약점 집중 갈래',
    kind: 'branch',
    def: '트로이카 드라이브(신재생·이차전지 소재·자원순환)와 고부가 소재. 투자 규모에 비해 이익 기여가 불분명하고 합산 공시라 검증이 어렵다. 시장 할인의 핵심 후보.',
    formula: '사업별 가치 = 투하자본 × (ROIC − 자본비용) ÷ 자본비용',
    kpi: '사업부별 매출·영업이익·투하자본·ROIC',
    q: '신사업별 투하자본과 ROIC를 분리 공시할 수 있는가?',
    hyps: ['H2', 'H3'],
  },
  {
    id: 'pfrev',
    parent: 'B2',
    title: '고부가 소재 전환',
    sub: '현재 4,580억원 · 마진 40%',
    kind: 'part',
    status: 'boost',
    set: { pfrev: 20000 },
    setLabel: '매출 2조원(마진 25%)',
    set2: { label: '매출 1조원', set: { pfrev: 10000 } },
    score: [1, 2, 2, 2, 1],
    mbk: 'playbook',
    audience: ['inst', 'retail'],
    def: '갈륨·게르마늄, 반도체용 황산, 타깃·광학 소재처럼 금속 가격에 덜 흔들리는 사업으로 옮겨가는 것. 회사의 핵심 성장 서사라 목표 매출보다 투하자본 대비 이익과 인증 일정으로 검증한다.',
    formula: '(목표 매출 − 현재) × 마진 × (1 − 세율)의 현재가치 − 매출 × 투자배수',
    kpi: '고부가 매출 비중, 고객 인증 건수, 투하자본 대비 이익',
    q: '제품별 목표 매출, 투자액, 고객 인증 일정을 공개할 수 있는가?',
    grade: 'B/D',
  },
  {
    id: 'pp',
    parent: 'B2',
    title: '미국 자원순환 (Pedalpoint)',
    sub: '투자 약 1.06조원 · ROIC 약 1.6%',
    kind: 'part',
    status: 'new',
    set: { pp: 3.4 },
    setLabel: 'ROIC 1.6% → 5%',
    set2: { label: 'ROIC 1.6% → 9%', set: { pp: 7.4 } },
    score: [3, 2, 2, 2, 2],
    mbk: 'playbook',
    audience: ['inst'],
    def: 'Pedalpoint, Kataman 등 미국 고철·스크랩 사업. 투자 약 1.06조원에 2025년 영업이익 약 $1,200만으로 처음 흑자. 자본비용(9%)에 한참 못 미치는 대표적 저수익 투자다. 엔진 레버 `pp`를 새로 만들었다.',
    formula: '투하자본 × ROIC 개선폭 × (1 − 세율)',
    kpi: '투하자본이익률, 온산 원료 공급 비중',
    q: '1.06조원 투자의 목표 ROIC와 달성 시점은? 미달 시 매각·축소 기준은?',
    grade: 'B/D',
    hyps: ['H2'],
    pledge: {
      problem: '투자 약 1.06조원에 세전 ROIC 약 1.6%',
      commit: '2028년까지 세전 ROIC 5% 이상, 2029년 말 미달 시 매각·축소를 이사회에 상정',
      kpi: '사업 ROIC, 온산 원료 공급 비중 (반기 공시)',
      owner: '이사회 투자위원회',
      by: '2028년 말',
    },
  },
  {
    id: 're',
    parent: 'B2',
    title: '신재생·그린수소',
    sub: '호주 Ark Energy 등',
    kind: 'part',
    status: 'new',
    score: [2, 1, 2, 2, 1],
    mbk: 'playbook',
    audience: ['inst'],
    def: '재생에너지·수소 투자. 장기 전력 조달 헤지 성격도 있으나 투자 규모 대비 이익 기여가 공시로 확인되지 않는다.',
    proposal: '레버 초안 `re_ic`, `re_roic`: 투하자본 × (ROIC − 자본비용) ÷ 자본비용. 사업보고서 종속기업 재무로 투하자본 추정 후 구현',
    kpi: '투하자본, 전력 조달 단가 절감액',
    grade: '확인 필요',
    hyps: ['H2', 'H3'],
  },
  {
    id: 'bat',
    parent: 'B2',
    title: '이차전지 소재',
    sub: '전구체·동박 등',
    kind: 'part',
    status: 'new',
    score: [2, 1, 2, 2, 1],
    mbk: 'playbook',
    audience: ['inst'],
    def: '업황 둔화로 투자 회수가 늦어질 수 있는 영역. 합작·지분 구조라 고려아연 몫의 이익을 따로 봐야 한다.',
    proposal: '레버 초안 `bat_ic`, `bat_roic`: 투하자본 × (ROIC − 자본비용) ÷ 자본비용, 지분율 반영',
    kpi: '가동률, 고객 계약 물량, 지분법 손익',
    grade: '확인 필요',
    hyps: ['H2'],
  },
  // ③ 영업외·재무
  {
    id: 'B3',
    parent: 'root',
    title: '③ 영업외·재무 누수',
    sub: '영업이익 → 순이익 사이 유출',
    kind: 'branch',
    def: '영업이익이 순이익으로 오기까지 새는 돈. 2025년 순이자 −1,426억, 파생상품 −1,511억 등. 금융손익은 2023년 +1,159억에서 2024년 −2,403억으로 뒤집혔다.',
    formula: '순이익 = (영업이익 − 이자 − 기타 영업외) × (1 − 세율)',
    kpi: '영업외손익 분기 공시, 순차입금',
    q: '파생상품 손실이 헤지 손실인지 투자 손실인지 구분해 공시할 수 있는가?',
    hyps: ['H6'],
  },
  {
    id: 'leak',
    parent: 'B3',
    title: '파생상품·펀드·지분 손익',
    sub: '이자 외 유출 4,383억원',
    kind: 'ctl',
    status: 'split',
    set: { leak: 15 },
    setLabel: '유출 15% 축소',
    set2: { label: '유출 30% 축소', set: { leak: 30 } },
    score: [3, 3, 3, 3, 3],
    mbk: 'raised',
    audience: ['inst', 'retail'],
    def: '이자 외 영업외 손실. 파생상품, 사모펀드 출자, 비상장·해외 지분 투자 손실이 섞여 있다. 다음 단계에서 레버를 세 갈래(파생 / 펀드·지분 / 기타)로 나눈다.',
    formula: '이자 외 유출 × 축소율 × (1 − 세율)',
    kpi: '파생상품 손익, 투자자산 평가손익, 헤지 정책·한도 공시',
    q: '파생상품 계약의 목적, 한도, 손실 한도를 이사회가 승인하는가?',
    grade: 'B/D',
    claims: ['CLM-002', 'CLM-005', 'CLM-019'],
    hyps: ['H6'],
    pledge: {
      problem: '이자 외 영업외 유출 연 4,383억원, 성격 구분 공시 없음',
      commit: '파생·펀드·지분 손익을 분기 분리 공시, 본업 무관 신규 출자는 이사회 사전 승인과 손실 한도 설정',
      kpi: '이자 외 영업외손익, 투자자산 평가손익 (분기)',
      owner: 'CFO · 감사위원회',
      by: '2027년 1분기 공시부터',
    },
  },
  {
    id: 'wc',
    parent: 'B3',
    title: '재고 → 차입 상환',
    sub: '재고 6.7조원 (2024년 말 3.8조)',
    kind: 'ctl',
    status: 'keep',
    set: { wc: 15000 },
    setLabel: '1.5조원 회수',
    score: [3, 2, 3, 3, 1],
    mbk: 'playbook',
    audience: ['inst', 'retail'],
    def: '재고가 1년 새 거의 두 배. 재고를 줄여 차입을 갚으면 이자가 줄어든다. 일반주주도 이해하는 "돈이 묶여 있다" 메시지.',
    formula: '회수액 × 차입 이자율 × (1 − 세율)',
    kpi: '재고일수, 순차입금 / EBITDA',
    q: '재고 증가가 전략 비축인지, 목표 재고일수는 며칠인가?',
    grade: 'B/D',
    pledge: {
      problem: '재고가 1년 새 3.8조 → 6.7조원',
      commit: '2028년 말까지 재고 1.5조원 회수, 회수액 전액 차입 상환',
      kpi: '재고일수, 순차입금/EBITDA (분기)',
      owner: 'CFO · 감사위원회 분기 점검',
      by: '2028년 말',
    },
  },
  {
    id: 'bb',
    parent: 'B3',
    title: '차입 자사주 매입 이자',
    sub: '경영권 방어용 매입의 조달 비용',
    kind: 'ctl',
    status: 'new',
    score: [2, 1, 3, 2, 3],
    mbk: 'raised',
    audience: ['inst'],
    def: '경영권 방어 과정의 자사주 매입을 차입으로 조달했다면 이자와 순차입금이 늘어난다. 매입 후 유상증자 추진이 의결권 자문사 권고에서도 쟁점이 됐다(주장 레지스터).',
    proposal: '레버 초안 `bb_debt`: 차입 매입액 × 이자율 × (1 − 세율), 소각 여부에 따라 주식 수 조정',
    kpi: '자사주 매입 재원, 소각 비율, 순차입금',
    q: '방어 목적으로 매입한 자사주를 전량 소각했는가? 재원은 무엇이었는가?',
    grade: '확인 필요',
    claims: ['CLM-010'],
    hyps: ['H7'],
    pledge: {
      problem: '방어용 자사주 매입 재원과 소각 여부가 불명확',
      commit: '보유 자사주 전량 소각 일정 공시, 차입 재원 자사주 매입 금지 원칙을 이사회 규정에 명문화',
      kpi: '자사주 소각 비율, 자사주 매입 재원',
      owner: '이사회',
      by: '2027년 정기주총',
    },
  },
  // ④ 자본배치
  {
    id: 'B4',
    parent: 'root',
    title: '④ 자본배치 규율',
    sub: '자기자본 11.3조원 · ROE 8.7%',
    kind: 'branch',
    def: '같은 이익을 더 적은 자본으로, 또는 같은 자본으로 더 큰 이익을. 자본비용보다 낮게 버는 투자는 클수록 가치를 깎는다.',
    formula: '투자 가치 = 투자액 × (ROIC − 자본비용) ÷ 자본비용',
    kpi: '투하자본이익률(ROIC), 프로젝트별 목표 수익률',
    q: '대형 투자마다 목표 ROIC와 중단 기준을 사전에 공개하는가?',
    hyps: ['H6'],
  },
  {
    id: 'croic',
    parent: 'B4',
    title: '크루서블 수익률',
    sub: '총투자 10조원 · 기준 ROIC 10%',
    kind: 'part',
    status: 'keep',
    set: { croic: 6 },
    setLabel: 'ROIC 10% → 6%',
    set2: { label: 'ROIC 10% → 14%', set: { croic: 14 } },
    score: [3, 3, 1, 2, 2],
    mbk: 'playbook',
    audience: ['inst'],
    def: '미국 테네시 제련소. 차입 6.8조원, 보조금 3,100억원. 정상 가동 후 세전 ROIC가 가치의 방향을 정한다. 공약은 수익률 자체가 아니라 단계별 공시·중단 기준 같은 장치로.',
    formula: '(투자 × ROIC − 차입 × 이자율) × (1 − 세율)의 할인 영구가치 − 자기자본 투입',
    kpi: '단계별 가동률, 손익분기 ROIC 대비 실적',
    q: '손익분기 ROIC는 몇 %이며, 이를 밑돌 경우 대응은?',
    grade: 'B/D',
    pledge: {
      problem: '10조원 프로젝트의 손익분기 ROIC와 중단 기준이 공개되지 않음',
      commit: '단계별 목표 ROIC·투입 자본을 공시하고, 2개 분기 연속 목표 미달 시 추가 투입을 이사회 재승인',
      kpi: '공정률, 누적 투자 대 예산, 단계별 가동률',
      owner: '독립 감사위원회 분기 점검',
      by: '2027년부터 분기',
    },
  },
  {
    id: 'cdelay',
    parent: 'B4',
    title: '크루서블 일정·공사비',
    sub: '가동 2029년 가정',
    kind: 'part',
    status: 'keep',
    set: { cover: 30 },
    setLabel: '공사비 30% 초과',
    set2: { label: '가동 2년 지연', set: { cdelay: 2 } },
    score: [3, 3, 1, 2, 1],
    mbk: 'playbook',
    audience: ['inst'],
    def: 'Aurubis 미국 공장도 정상화가 1~2년 늦어졌다. 초과 공사비는 고려아연 자기자본으로 메운다고 가정.',
    formula: '지연: 수익 시작 할인 + 지연 기간 이자 / 초과: 자기자본 추가 투입',
    kpi: '공정률, 누적 투자 대 예산, 단계별 착공·가동일',
    q: '공사비 상한과 초과 시 분담 구조(미국 측 포함)는?',
    grade: 'B/D',
    pledge: {
      problem: '공사비 초과 시 할인 증자로 메울 위험',
      commit: '예산 10% 초과 시 이사회 재승인, 초과분 할인 제3자배정 금지(필요 시 주주배정)',
      kpi: '누적 투자 대 예산',
      owner: '이사회',
      by: '정관·이사회 규정 개정',
    },
  },
  {
    id: 'inv',
    parent: 'B4',
    title: '투자 허들레이트',
    sub: '크루서블 외 신규 투자의 질',
    kind: 'ctl',
    status: 'merge',
    set: { inv: 50000, roic: 12 },
    setLabel: '5조원 · ROIC 12%',
    set2: { label: '5조원 · ROIC 7%', set: { inv: 50000, roic: 7 } },
    score: [2, 3, 3, 2, 2],
    mbk: 'raised',
    audience: ['inst'],
    def: '투자 그 자체가 아니라 수익률이 가치를 만든다. ROIC가 자본비용 9%와 같으면 영향 0, 밑돌면 마이너스. "추가 성장투자의 질"과 사업부 ROIC 공시를 하나로 묶었다.',
    formula: '투자액 × (ROIC − 자본비용) ÷ 자본비용',
    kpi: '투자 승인 기준 수익률(허들레이트), 사업부별 ROIC',
    q: '투자 승인 허들레이트를 이사회 규정으로 정하고 공개하는가?',
    grade: 'D',
    claims: ['CLM-010'],
    hyps: ['H6'],
    pledge: {
      problem: '신규 투자의 승인 기준 수익률이 공개되지 않음',
      commit: '허들레이트(자본비용 + 2%p)를 이사회 규정에 명문화, 1천억원 이상 투자는 목표 ROIC·중단 기준과 함께 공시',
      kpi: '사업부별 ROIC (연간), 투자별 목표 대비 실적',
      owner: '이사회 투자위원회',
      by: '2027년 정기주총',
    },
  },
  {
    id: 'nc',
    parent: 'B4',
    title: '비핵심 자산 매각',
    sub: '본업 무관 지분·펀드',
    kind: 'ctl',
    status: 'keep',
    set: { nc: 5000 },
    setLabel: '5,000억원 매각 → 소각',
    score: [2, 2, 3, 3, 2],
    mbk: 'playbook',
    audience: ['inst', 'retail'],
    def: '본업과 무관한 지분·투자자산을 팔아 자사주를 소각. 장부가의 80%에 판다고 보수적으로 가정. 후보: 해외 상장사 지분, 사모펀드 출자분(주장 레지스터 참조).',
    formula: '장부가 80%에 매각, 현재 주가로 매입·소각',
    kpi: '비핵심 자산 목록과 장부가, 매각 일정',
    q: '비핵심 자산 목록과 보유 사유를 공개할 수 있는가?',
    grade: 'D',
    claims: ['CLM-017', 'CLM-019', 'CLM-021'],
    hyps: ['H6', 'H8'],
    pledge: {
      problem: '본업 무관 지분·펀드 출자의 목록과 성과가 공개되지 않음',
      commit: '비핵심 자산 목록·장부가를 공개하고 2년 안에 5,000억원 매각, 대금은 자사주 매입·소각',
      kpi: '비핵심 자산 잔액, 매각 대금 사용처',
      owner: 'CFO · 이사회',
      by: '2028년 말',
    },
  },
  // ⑤ 주주 몫
  {
    id: 'B5',
    parent: 'root',
    title: '⑤ 주주 몫 보호',
    sub: '회사 가치 중 주당 몫',
    kind: 'branch',
    def: '회사 전체 가치가 늘어도 신주 할인 발행, 워런트, 수수료로 남에게 넘어가면 기존 주주 몫은 줄어든다.',
    formula: '주당가치 = 회사 가치 ÷ 주식 수 − 할인 발행으로 이전된 가치',
    kpi: '희석률, 할인 발행 이전액, 총주주환원율',
    q: '향후 제3자배정 발행의 할인율 상한과 용도 공시 원칙은?',
    hyps: ['H4', 'H7'],
  },
  {
    id: 'pay',
    parent: 'B5',
    title: '주주환원 (배당·소각)',
    sub: '목표 40% 이상 (2024~2026)',
    kind: 'ctl',
    status: 'boost',
    set: { pay: 60 },
    setLabel: '환원율 40% → 60%',
    score: [1, 1, 3, 3, 1],
    mbk: 'playbook',
    audience: ['retail'],
    def: 'ROE가 자본비용보다 낮을 때는 이익을 쌓아 두기보다 돌려주는 편이 낫다. 주당 효과는 작지만 일반주주가 가장 먼저 보는 항목이라 공약에는 넣는다. 배당과 소각을 나눠 표시하도록 보강한다.',
    formula: '유보 이익 축소로 ROE < 자본비용 구간의 가치 잠식 감소',
    kpi: '총주주환원율, 자사주 소각 비율',
    q: '자사주 매입분을 전량 소각하는가?',
    grade: 'B',
    hyps: ['H7'],
    pledge: {
      problem: '환원 목표가 2026년에 끝나고, 배당·소각 구분이 없음',
      commit: '2027~2029년 총주주환원율 50% 이상, 자사주 매입분 전량 소각',
      kpi: '총주주환원율, 소각 비율 (연간)',
      owner: '이사회',
      by: '2027년 정기주총',
    },
  },
  {
    id: 'iss',
    parent: 'B5',
    title: '신주 할인 발행 · 우호 지분 거래',
    sub: '크루서블 증자 할인율 10.31%',
    kind: 'ctl',
    status: 'boost',
    set: { iss: 10 },
    setLabel: '신주 10% · 할인 10%',
    score: [3, 1, 3, 3, 3],
    mbk: 'raised',
    audience: ['inst', 'retail'],
    def: '공정가 발행은 가치 중립. 시장가보다 싸게 발행한 만큼은 기존 주주에게서 새 주주로 넘어간 가치. 경영권 방어 목적의 제3자배정·자사주 맞교환·상호주 구조도 이 갈래로 본다.',
    formula: '발행주식 × 주가 × 할인율 (이전된 가치)',
    kpi: '할인율, 발행 목적과 자금 사용 공시',
    q: '제3자배정 증자에 주총 특별결의 수준의 요건을 둘 의향이 있는가?',
    grade: 'B/D',
    claims: ['CLM-010', 'CLM-013'],
    hyps: ['H4', 'H5'],
    pledge: {
      problem: '경영권 분쟁 중 할인 제3자배정과 상호주 구조가 반복됨',
      commit: '발행주식 5% 이상 제3자배정은 주총 특별결의, 할인율 상한 5%, 용도·상대방 사전 공시',
      kpi: '희석률, 할인 발행 이전액',
      owner: '정관 개정 (주총)',
      by: '2027년 정기주총',
    },
  },
  {
    id: 'cshare',
    parent: 'B5',
    title: '미국 측 워런트·JV 수수료',
    sub: '워런트 최대 34.5% · 수수료 연 최대 $1억',
    kind: 'part',
    status: 'keep',
    set: { cshare: 66 },
    setLabel: '귀속 비율 66%',
    set2: { label: '수수료 연 $1억 × 15년', set: { tcsa: 100 } },
    score: [2, 2, 1, 2, 1],
    mbk: 'playbook',
    audience: ['inst'],
    def: '크루서블 미국 사업회사에 대한 미국 측 워런트와, 고려아연이 JV에 내는 서비스 수수료. 실제 지급액은 미공개.',
    formula: '크루서블 가치 × 귀속 비율 / 수수료의 세후 현재가치',
    kpi: '워런트 행사 조건, 연간 수수료 실지급액',
    q: '워런트 행사가와 수수료 산정 근거를 공시할 수 있는가?',
    grade: 'B/D',
  },
  // ⑥ 신뢰
  {
    id: 'B6',
    parent: 'root',
    title: '⑥ 신뢰 (할인율)',
    sub: '범위로만 표시',
    kind: 'branch',
    def: '시장이 요구하는 수익률. 지배구조를 믿기 어렵거나 꼬리위험이 크면 올라가 같은 이익도 싸게 평가된다. 효과 크기는 가정이라 공약 효과 계산에서는 빼고 범위로만 보여준다.',
    formula: '잔여이익 할인율 = 자본비용 − 지배구조 개선분 − 이익 안정분',
    kpi: '독립이사 비중, 의결권 자문사 권고, 공시 품질',
    q: '자본비용을 낮추기 위한 지배구조 공약은 무엇인가?',
    hyps: ['H4', 'H5'],
  },
  {
    id: 'coe',
    parent: 'B6',
    title: '이사회 독립성 · 보상 연동',
    sub: '가장 논쟁적인 가정',
    kind: 'ctl',
    status: 'range',
    set: { coe: 50 },
    setLabel: '자본비용 −50bp',
    set2: { label: '자본비용 −25bp', set: { coe: 25 } },
    score: [3, 3, 3, 2, 3],
    mbk: 'raised',
    audience: ['inst'],
    def: '독립 이사회, 경영진 보상과 ROE·TSR 연동, 특수관계 거래 통제로 시장의 할인을 줄이는 것. 국민연금·의결권 자문사의 과거 판단 근거가 이 갈래에 몰려 있다.',
    formula: '잔여이익 할인율과 자본비용을 함께 낮춤',
    kpi: '독립이사 과반, 이사회 내 위원회 구성, 보상 연동 지표',
    q: '경영진 보상을 ROE·주주수익률과 연동할 의향이 있는가?',
    grade: 'D',
    claims: ['CLM-006', 'CLM-008', 'CLM-009', 'CLM-010', 'CLM-011'],
    hyps: ['H4'],
    pledge: {
      problem: '국민연금·의결권 자문사가 지배구조를 핵심 쟁점으로 판단',
      commit: '독립이사 과반, 감사위원 전원 독립, 경영진 장기보상의 50% 이상을 ROE·상대 TSR에 연동',
      kpi: '독립이사 비중, 보상 연동 비율 (연간)',
      owner: '이사회 보상위원회',
      by: '2027년 정기주총',
    },
  },
  {
    id: 'guar',
    parent: 'B6',
    title: '지급 보증 꼬리위험',
    sub: '크루서블 차입 보증 최대 $55억',
    kind: 'part',
    status: 'keep',
    tail: 'guarantee',
    score: [3, 3, 1, 2, 1],
    mbk: 'playbook',
    audience: ['inst'],
    def: '평상시엔 비용이 없지만, 프로젝트가 실패하면 보증 전액이 고려아연 몫으로 넘어오는 꼬리위험. 확률을 반영하지 않고 따로 표시한다.',
    formula: '보증액 × 환율 ÷ 발행주식수',
    kpi: '보증 잔액, 보증 해소 조건과 일정',
    q: '가동 후 보증을 해소하는 조건(완공 보증 → 무보증 전환)은 계약에 있는가?',
    grade: 'B',
  },
  {
    id: 'esg',
    parent: 'B6',
    title: '안전·환경·평판 리스크',
    sub: '중대재해 · 환경 규제 · 심해 채굴 논란',
    kind: 'part',
    status: 'new',
    score: [2, 1, 2, 1, 2],
    mbk: 'none',
    audience: ['inst'],
    def: '제련업 공통 꼬리위험(중대재해, 환경 규제 비용)과 투자처 관련 평판 리스크. 해외 기관의 ESG 정책상 의결권 판단에 들어간다.',
    proposal: '위험 시나리오 1건 추가: 일정 기간 가동 중단(가동률 −x%) + 자본비용 상승 범위',
    kpi: '중대재해 건수, 환경 투자, 투자처 ESG 심사 절차',
    grade: 'D',
    claims: ['CLM-022', 'CLM-024'],
    hyps: ['H8'],
  },
]

export function childrenOf(id: string): AgmNode[] {
  return AGM_TREE.filter((n) => n.parent === id)
}

export function nodeById(id: string): AgmNode | undefined {
  return AGM_TREE.find((n) => n.id === id)
}

/** Professor's review notes → design principles (2026-10, chat review of the draft tree). */
export const PRINCIPLES: { said: string; rule: string; where: string }[] = [
  { said: '이중에 필요한 것을 선별하고 새로 추가하고 만들어야지', rule: '트리를 다 보여주지 않는다. 선별 기준표로 고르고 빠진 동인을 추가한다', where: '가치 동인 트리' },
  { said: '주총에서 기관투자자와 일반주주에게 어떤 것이 먹히느냐가 중요. 어떻게 운영하겠다는 것을 보여준다', rule: '엔진 결과는 KPI·목표·일정·책임이 붙은 공약 카드로 끝난다. 청중별로 나눈다', where: '공약 카드' },
  { said: '한 번만 만들어 보면 계속 만들 수 있다', rule: '엔진 코어와 기업 데이터(기업 팩)를 분리한다. 고려아연은 첫 번째 팩', where: '엔진 · contracts/kz-agm-pack.json' },
  { said: '가치 동인이 없어지거나 대주주·경영자가 딴짓을 하면 주가가 떨어진다', rule: '가치 훼손 갈래(자본배치 실패, 주주 몫 유출, 지배구조)를 창출 갈래와 같은 무게로 둔다', where: '트리 ④⑤⑥ · 리스크 대장' },
  { said: '잘하는 것이 아니라 수익성이 안 나오는 것, 리스크 관리, 개선할 부분을 정교하게', rule: '선별 1순위 기준은 약점·리스크 크기(가중치 ×3). 잘하는 제련 본업은 기준선으로만', where: '선별 기준표' },
  { said: 'MBK에서 밸류업을 위해 어떤 것을 고민하는지 아는 것이 중요', rule: '동인마다 MBK 관심도를 표시하고, MBK안은 공개 공약만 입력한다', where: '트리 · 공정 비교' },
  { said: '하나씩 하나씩 만들어 가야지', rule: '단계별 로드맵, 단계마다 교수님 리뷰', where: '아래 로드맵' },
]

export type StageState = 'done' | 'doing' | 'next' | 'later'

export const ROADMAP: { id: string; name: string; what: string; out: string; gate: string; state: StageState }[] = [
  { id: 'S0', name: '프로토타입', what: '엔진·트리 단일 HTML 초안', out: 'prototype/*.html', gate: '교수님 1차 리뷰 (완료)', state: 'done' },
  { id: 'S1', name: '스튜디오 이식', what: '엔진을 TS·Python으로 이식, 기업 팩 분리, 6개 화면', out: 'engine/rim.ts · valueup/engine/rim.py · kz-agm-pack.json', gate: '프로토타입과 주당가치 ±1원 일치 (테스트 75건 통과)', state: 'done' },
  { id: 'S2', name: '동인 선별 확정', what: '선별 기준표 채점을 팀·교수님이 확정, 트리 v0.3', out: '채점표, 개편 트리', gate: '교수님 리뷰', state: 'doing' },
  { id: 'S3', name: 'MBK 쟁점 검증', what: '주장 레지스터의 MBK·영풍 측 주장을 1차 출처로 확인, MBK 공개 공약 정리', out: 'MBK 쟁점 대장, MBK안 입력값', gate: '항목마다 출처 등급', state: 'next' },
  { id: 'S4', name: '약점 레버 추가', what: '신재생·이차전지·TC·차입 자사주·유출 3분해 레버 구현 (Pedalpoint는 S1에서 구현)', out: '엔진 v0.3', gate: '레버별 단위 테스트, TS·Python 일치', state: 'next' },
  { id: 'S5', name: '재무 데이터 연결', what: 'OpenDART 적재 후 B등급 입력을 A등급으로 교체, 기준일 갱신', out: 'kz-agm-pack.json v0.2', gate: '재무 정합성 검사 통과', state: 'later' },
  { id: 'S6', name: '주총 패키지', what: '기관용·일반주주용 메시지, 리스크 대장, 리포트 화면 연결', out: '주총 자료 초안', gate: '교수님 리뷰, 검증기 통과', state: 'later' },
  { id: 'S7', name: '재사용 검증', what: '다른 기업 1곳에 기업 팩만 바꿔 적용', out: '두 번째 기업 팩', gate: '엔진 코드 수정 없이 동작', state: 'later' },
]

export const OPEN_DECISIONS: string[] = [
  '지배구조 개선에 따른 자본비용 하락을 공약 효과에 넣을지, 범위로만 둘지 (현재: 범위로만)',
  '레버 합산 방식: 순차 분해 유지 vs Shapley(순서 무관) 분해 도입',
  'MBK안 입력값을 MBK 공개 공약으로만 한정할지 (현재: 예시값)',
  '선별 점수 기준선(핵심 20점, 보조 14점)이 적절한지',
]
