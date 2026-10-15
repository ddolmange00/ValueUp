// Value-up engine module (기획서 v1, docs/business-plan-v1.md): driver tree, demo roles,
// KPI·execution cards and the build plan. Lever math lives in engine/rim.ts; every per-share
// figure on screen is computed live from the lever values here, never typed in.
import packJson from './contracts/kz-agm-pack.json'
import type { AgmPack, AgmState } from '../engine/rim'

export const agmPack = packJson as unknown as AgmPack

export type Control = 'ctl' | 'part' | 'ext'
export type NodeStatus = 'keep' | 'boost' | 'new' | 'merge' | 'neutral' | 'split'
export type Role = 'core' | 'edge' | 'phase2' | 'baseline' | 'neutral' | 'external'
export type Module = 'M1' | 'M2' | 'M3' | 'M4' | 'M5'

export interface Range {
  lo: AgmState
  base: AgmState
  hi: AgmState
  label: string
}

export interface PlanCard {
  problem: string
  action: string
  kpi: string
  verify: string
  by: string
}

export interface AgmNode {
  id: string
  parent: string | null
  title: string
  sub: string
  kind: 'root' | 'branch' | Control
  status?: NodeStatus
  role?: Role
  module?: Module
  /** 보수·기준·낙관 lever values (applied alone on the current scenario). */
  range?: Range
  /** Single illustrative change for drivers that are not plans (prices, risks). */
  set?: AgmState
  setLabel?: string
  tail?: 'guarantee'
  /** A 공개 근거, B 개선 여지, C 주당 영향, D 팀 실행 역할, E 주주 설득력 (1–3). */
  score?: [number, number, number, number, number]
  def: string
  formula?: string
  kpi?: string
  q?: string
  grade?: string
  /** Party claims (C grade) shown next to the company's side, never as fact. */
  claims?: string[]
  hyps?: string[]
  proposal?: string
  plan?: PlanCard
  /** What the company does well here; stated first so the critique is credible. */
  credit?: string
}

export const CONTROL_LABEL: Record<Control, string> = { ctl: '경영 통제 가능', part: '부분 통제', ext: '외부 변수' }
export const STATUS_LABEL: Record<NodeStatus, string> = {
  keep: '유지',
  boost: '보강',
  new: '신규',
  merge: '통합',
  neutral: '중립 변수',
  split: '분해 예정',
}
export const ROLE: Record<Role, { label: string; tone: 'accent' | 'info' | 'neutral' | 'pos' | 'warn' }> = {
  core: { label: '데모 본론', tone: 'accent' },
  edge: { label: '데모 차별점', tone: 'info' },
  phase2: { label: '2단계 제안', tone: 'neutral' },
  baseline: { label: '잘하는 영역 · 인정', tone: 'pos' },
  neutral: { label: '중립 변수', tone: 'warn' },
  external: { label: '외부 변수 · 분리', tone: 'neutral' },
}
export const MODULES: Record<Module, { name: string; stage: '인수 전' | '인수 후' }> = {
  M1: { name: '외부 진단', stage: '인수 전' },
  M2: { name: '운영 개선 시나리오', stage: '인수 전' },
  M3: { name: '자본배분 시뮬레이션', stage: '인수 전' },
  M4: { name: 'KPI 대시보드', stage: '인수 후' },
  M5: { name: '실행 계획·모니터링', stage: '인수 후' },
}
export const SCORE_AXES = [
  { key: 'A', label: '공개 근거 강도', w: 2 },
  { key: 'B', label: '개선 여지', w: 3 },
  { key: 'C', label: '주당 영향', w: 2 },
  { key: 'D', label: '팀 실행 역할', w: 2 },
  { key: 'E', label: '주주 설득력', w: 1 },
] as const

export function weightedScore(s: AgmNode['score']): number | null {
  if (!s) return null
  return s.reduce((a, v, i) => a + v * SCORE_AXES[i].w, 0)
}

const r3 = (label: string, lo: AgmState, base: AgmState, hi: AgmState): Range => ({ label, lo, base, hi })

export const AGM_TREE: AgmNode[] = [
  {
    id: 'root',
    parent: null,
    title: '주당 내재가치',
    sub: '자기자본 + 초과이익의 현재가치',
    kind: 'root',
    def: '주당가치 = (자기자본 + 앞으로 벌 이익 중 자본비용을 넘는 부분의 현재가치) ÷ 발행주식수. 주가가 장부가의 몇 배인지는 ROE가 자본비용을 얼마나 넘는지로 정해진다.',
    formula: 'P/B = 1 + (ROE − 자본비용) ÷ (자본비용 − 성장률)',
    kpi: 'ROE, 주당순자산, 사업별 투하자본이익률',
    q: '사업별 투하자본과 ROIC를 분리해 공개할 수 있는가?',
  },
  // ① 제련 본업
  {
    id: 'B1',
    parent: 'root',
    title: '① 제련 본업',
    sub: '온산 · 호주 SMC · 잘하는 영역',
    kind: 'branch',
    role: 'baseline',
    module: 'M1',
    credit: '아연·연·동 통합 제련공정(세계 유일), 아연 회수율 98~99%, 전력 약 75% 자가 발전, LNG 발전 누적 절감 약 2,580억원, 호주 SMC 태양광 25%. 2026년 1분기 영업이익 7,461억원으로 분기 최대.',
    def: '실적이 좋은 영역이다. 근거 없이 개선 폭을 부풀리면 분석 전체의 신뢰가 깎이므로, 성과를 먼저 인정하고 "그 위에 데이터로 더할 수 있는 좁고 정확한 개선"만 제시한다.',
    formula: '영업이익 = 판매량 × (금속가 × 프리메탈 + TC/RC + 부산물) − 비용',
    kpi: '금속별 회수율, 전력원단위, 가격 고정 기준 영업이익',
    q: '시세 효과를 뺀 영업이익(가격 고정 기준)을 분기마다 공개할 수 있는가?',
    hyps: ['H1'],
  },
  {
    id: 'mkt',
    parent: 'B1',
    title: '금속 가격·환율·TC',
    sub: '매출 30% 이상이 은 · 계획안 평가에서 분리',
    kind: 'ext',
    role: 'external',
    module: 'M1',
    def: '이익을 가장 크게 흔들지만 누가 경영하든 통제할 수 없다. 시나리오끼리 비교할 때는 양쪽에 똑같이 둔다.',
    formula: '은: (가격 − 기준) × 110억원/$ × (1 − 세율)',
    kpi: '가격 고정 기준 이익',
  },
  { id: 'ag', parent: 'mkt', title: '은 가격', sub: '기준 $65/oz', kind: 'ext', role: 'external', set: { ag: 40 }, setLabel: '$65 → $40', def: '은 가격. 최근 이익 증가의 상당 부분을 설명한다.', grade: 'D' },
  { id: 'zn', parent: 'mkt', title: '아연 가격', sub: '기준 $3,000/t', kind: 'ext', role: 'external', set: { zn: 3500 }, setLabel: '$3,000 → $3,500', def: '아연 가격. 프리메탈 비율만큼 이익에 들어온다.', grade: 'D' },
  { id: 'fx', parent: 'mkt', title: '원/달러 환율', sub: '기준 1,420원', kind: 'ext', role: 'external', set: { fx: 1300 }, setLabel: '1,420 → 1,300원', def: '달러 연동 이익 비중(엔진 가정 80%)만큼 영향.', grade: 'D' },
  {
    id: 'agrec',
    parent: 'B1',
    title: '귀금속·희소금속 부산물 회수율',
    sub: '은 생산능력 연 2,500톤',
    kind: 'ctl',
    status: 'new',
    role: 'edge',
    module: 'M2',
    range: r3('회수율 +0.05 / +0.1 / +0.2%p', { axAg: 0.05 }, { axAg: 0.1 }, { axAg: 0.2 }),
    score: [3, 2, 1, 3, 1],
    def: '은·안티모니·인듐은 단가가 높아 0.1%p만 올라도 금액이 크다. 공정 조건과 회수율의 관계를 모델링해 최적 운전 조건을 추천한다. "원가 30% 절감"보다 작고 정확한 숫자가 신뢰를 얻는다.',
    formula: '연간 처리 금속량 × Δ회수율 × 금속 가격 (은 0.1%p = 연 2.5톤)',
    kpi: '금속별 부산물 회수율, 공정 조건별 회수율 편차',
    q: '부산물 금속별 회수율을 공시할 수 있는가?',
    grade: 'B/D',
    plan: {
      problem: '은이 매출의 30% 이상인데 부산물 회수율은 공개 지표가 없다',
      action: '공정 조건–회수율 모델로 최적 운전 조건 추천, 100일 파일럿 후 확산',
      kpi: '은·희소금속 회수율 (분기)',
      verify: '인수 후 공정 데이터로 기준선 확정',
      by: '파일럿 100일 · 확산 1년',
    },
  },
  {
    id: 'axproc',
    parent: 'B1',
    title: '전해 전력·원료 배합·예지보전',
    sub: '세아창원특수강 공정 AI 방법론 이전',
    kind: 'ctl',
    status: 'keep',
    role: 'edge',
    module: 'M2',
    range: r3('기존 AX 4개 레버 · 절반 / 기준 / 1.5배', { axR: 0.05, axC: 2.5, axE: 1.5, axU: 0.5 }, { axR: 0.1, axC: 5, axE: 3, axU: 1 }, { axR: 0.15, axC: 7.5, axE: 4.5, axU: 1.5 }),
    score: [2, 1, 2, 3, 1],
    def: '아연 전해의 전류효율 예측과 시간대별 전력 부하 스케줄링, 정광 품위·불순물에 따른 원료 배합 수익 시뮬레이션, 통합 공정 전체로 번지는 비계획 정지를 줄이는 예지보전. 이미 업계 최고 수준이라 효과는 영역을 좁혀 제시한다.',
    formula: '(금속 가치 × 회수율 + 소모품 × 절감률 + 전력비 × 절감률 + 제련 이익 × 가동률) × (1 − 세율) − 운영비·초기 투자',
    kpi: '전해 전력원단위, 전류효율, 계획 외 정지 시간',
    grade: 'D',
  },
  // ② 신사업
  {
    id: 'B2',
    parent: 'root',
    title: '② 신사업 (트로이카 드라이브)',
    sub: '개선 여지가 가장 큰 곳',
    kind: 'branch',
    module: 'M1',
    def: '신사업 매출 비중은 2025년 상반기 29%까지 올라왔다. 다만 성과는 엇갈린다. 2차전지 소재는 목표에 크게 못 미쳤고, 자원순환은 흑자로 돌아섰다. 전체를 실패로 묶지 않고 사업별로 나눠 본다.',
    formula: '사업별 가치 = 투하자본 × (ROIC − 자본비용) ÷ 자본비용',
    kpi: '자회사별 매출·영업이익·투하자본·ROIC',
    q: '자회사별 투하자본과 ROIC를 분리 공시할 수 있는가?',
    hyps: ['H2', 'H3'],
  },
  {
    id: 'bat',
    parent: 'B2',
    title: '2차전지 소재',
    sub: '켐코 · 한국전구체 · 케이잼',
    kind: 'part',
    status: 'boost',
    role: 'core',
    module: 'M2',
    range: r3('가동률 +5 / +15 / +25%p, 공헌이익률 +0.5 / +1.5 / +2.5%p', { batU: 5, batM: 0.5 }, { batU: 15, batM: 1.5 }, { batU: 25, batM: 2.5 }),
    score: [3, 3, 2, 2, 3],
    def: '2023~2025년 영업손실 433억 → 576억 → 318억원, 순손실 1,704억 → 869억 → 160억원. 2023년 IR의 2025년 매출 목표 1조 3,000억원 대비 실적 4,827억원(켐코 2,897 + 한국전구체 1,930). 켐코 2026년 상반기 매출은 전년 동기보다 38.5% 줄었다. 데모 리포트의 본론(약 45~60%)이다.',
    formula: '영업이익 = 완전 가동 매출 × 가동률 × 공헌이익률 − 고정비 · 손익분기 가동률 = 고정비 ÷ (완전 가동 매출 × 공헌이익률)',
    kpi: '가동률, 가공 마진, 고객 계약 물량, 자회사별 ROIC',
    q: '자회사별 손익분기 가동률과 고객 계약 물량은? 니켈 제련소 투자 5,063억원의 회수 조건은?',
    grade: 'B/D',
    hyps: ['H2'],
    plan: {
      problem: '목표 1.3조 대비 매출 4,827억, 3년 연속 영업손실',
      action: '자회사별 손익분기 진단 → 개선 / 파트너 유치 / 단계적 축소 중 주주가치가 큰 쪽 선택, 투자 단계마다 성과 게이트',
      kpi: '가동률, 가공 마진, 자회사별 ROIC (분기)',
      verify: '수율·가동률·원가 분해는 인수 후 내부 데이터로 검증',
      by: '진단 3개월 · 선택지 결정 6개월',
    },
  },
  {
    id: 'pp',
    parent: 'B2',
    title: '자원순환 (페달포인트)',
    sub: '이그니오 · 캐터맨 · 첫 흑자',
    kind: 'part',
    status: 'keep',
    role: 'baseline',
    module: 'M2',
    range: r3('ROIC 1.6% → 3 / 5 / 9%', { pp: 1.4 }, { pp: 3.4 }, { pp: 7.4 }),
    score: [2, 2, 2, 1, 2],
    credit: '페달포인트는 2025년 상반기 영업이익 약 70억원으로 첫 흑자. 성과가 나는 부분을 인정해야 2차전지 소재 분석의 설득력도 올라간다.',
    def: '미국 고철·스크랩 사업. 투자 약 1.06조원 대비 수익률은 아직 낮지만 방향은 좋다. 비판 대상이 아니라 확대 후보로 따로 평가한다. 인수 가격 논란은 소송·감리 중인 사안이라 트리에서 다루지 않는다.',
    formula: '투하자본 × ROIC 개선폭 × (1 − 세율)',
    kpi: '투하자본이익률, 온산 원료 공급 비중',
    q: '목표 ROIC와 온산 원료 공급 비중 목표는?',
    grade: 'B/D',
    hyps: ['H2'],
  },
  {
    id: 're',
    parent: 'B2',
    title: '신재생·그린수소 (아크에너지)',
    sub: '호주 · 전력 조달 헤지 성격',
    kind: 'part',
    status: 'new',
    role: 'phase2',
    module: 'M1',
    score: [1, 2, 1, 1, 1],
    def: '장기 전력 조달 헤지 성격이 있으나 투자 대비 이익 기여가 공시로 확인되지 않는다.',
    proposal: '레버 설계안: 투하자본 × (ROIC − 자본비용) ÷ 자본비용. 사업보고서 종속기업 요약재무로 투하자본 추정 후 구현',
    kpi: '투하자본, 전력 조달 단가 절감액',
    grade: '확인 필요',
    hyps: ['H2', 'H3'],
  },
  {
    id: 'pfrev',
    parent: 'B2',
    title: '고부가 소재·전략광물',
    sub: '희소금속 매출 4,580억원 · 마진 40%',
    kind: 'part',
    status: 'keep',
    role: 'baseline',
    module: 'M2',
    range: r3('매출 0.7 / 1.0 / 2.0조원', { pfrev: 7000 }, { pfrev: 10000 }, { pfrev: 20000 }),
    score: [2, 1, 2, 1, 2],
    credit: '전략광물 판매 확대가 최근 실적을 이끌었다.',
    def: '갈륨·게르마늄, 반도체용 황산, 타깃·광학 소재. 금속 가격에 덜 흔들리고 마진이 높다. 같은 돈을 2차전지 소재 대신 여기에 썼다면 어땠는가(기회비용)를 비교하는 기준이 된다.',
    formula: '(목표 매출 − 현재) × 마진 × (1 − 세율)의 현재가치 − 매출 × 투자배수',
    kpi: '고부가 매출 비중, 고객 인증 건수',
    grade: 'B/D',
  },
  // ③ 신규 설비 램프업
  {
    id: 'B3',
    parent: 'root',
    title: '③ 신규 설비 램프업',
    sub: '공정 AI의 가장 좋은 진입점',
    kind: 'branch',
    role: 'edge',
    module: 'M5',
    def: '램프업은 새 설비가 설계 용량과 목표 품질에 도달할 때까지의 기간이다. 투자비는 다 들었는데 이익은 덜 나므로 몇 달만 줄여도 투자 회수가 앞당겨진다. 누가 경영하든 회사에 이로워 정치색이 가장 엷고, 성과가 "설계 용량 도달까지 몇 개월"로 바로 비교된다.',
    formula: '추가 이익 ≈ 앞당긴 개월 × 월 설계 생산량 × 가동률 차이 × 단위당 마진',
    kpi: '설계 용량 도달 개월 수, 초기 비계획 정지',
  },
  {
    id: 'ruOn',
    parent: 'B3',
    title: '온산 동 건식제련소',
    sub: '3.5만톤 · 2026년 가동',
    kind: 'ctl',
    status: 'new',
    role: 'edge',
    module: 'M5',
    range: r3('1 / 3 / 6개월 단축', { ruOn: 1 }, { ruOn: 3 }, { ruOn: 6 }),
    score: [2, 2, 1, 3, 1],
    def: '기존 공장 안의 신규 공정이라 숙련 인력이 있다. 난이도 중간. 온산 운전 데이터로 학습한 모델을 옮겨 쓰고(전이학습), 초기 이상 징후를 유사 설비와 비교해 잡는다.',
    formula: '앞당긴 개월 × 설계 기준 연 영업이익 ÷ 12 × 가동률 부족분 × (1 − 세율)',
    kpi: '설계 용량 도달 개월 수',
    grade: 'B/D',
    plan: {
      problem: '신규 동 건식제련소의 초기 가동률이 이익을 늦춘다',
      action: '온산 데이터 전이학습 모델, 초기 이상 감지, 원료 품위 변화 시 운전 조건 추천',
      kpi: '설계 용량 도달 개월 수, 초기 비계획 정지 횟수',
      verify: '회사 램프업 계획·마진 자료 확보 후 범위 확정',
      by: '가동 후 12개월',
    },
  },
  {
    id: 'ruCru',
    parent: 'B3',
    title: '크루서블 램프업',
    sub: '연 110만톤 원료 · 13종 금속 · 2029년',
    kind: 'part',
    status: 'new',
    role: 'edge',
    module: 'M5',
    range: r3('1 / 3 / 6개월 단축', { ruCru: 1 }, { ruCru: 3 }, { ruCru: 6 }),
    score: [2, 3, 3, 2, 1],
    def: '새 부지·새 인력이라 난이도가 높다. 대형 엔지니어링사가 운영 지원을 맡을 가능성이 높으므로, 팀은 부산물 회수나 전해 공정처럼 특정 공정의 AI 운전 지원으로 들어가는 것이 현실적이다. 숙련 기술자의 판단을 운전 규칙과 모델로 남긴다.',
    formula: '앞당긴 개월 × (투자 × ROIC) ÷ 12 × 가동률 부족분 × (1 − 세율) × 귀속 비율, 가동 시점까지 할인',
    kpi: '단계별 설계 용량 도달 개월 수',
    grade: 'D',
    plan: {
      problem: '대형 신규 제련소는 정상화가 1~2년 늦어지는 사례가 있다(Aurubis 미국 공장)',
      action: '온산 노하우의 데이터화, 특정 공정(부산물 회수·전해) AI 운전 지원',
      kpi: '공정별 설계 용량 도달 개월 수',
      verify: '설비 공급사·엔지니어링사 역할 분담 확인 후 범위 확정',
      by: '2029년 가동 전후',
    },
  },
  // ④ 자본 효율 (2단계)
  {
    id: 'B4',
    parent: 'root',
    title: '④ 자본 효율',
    sub: '데모 1쪽 · 2단계 유료 작업',
    kind: 'branch',
    role: 'phase2',
    module: 'M3',
    def: '진행 중인 투자의 기대 수익률이 자본비용을 넘는지, 배당·자사주·차입 감축·신규 투자의 조합별로 주당가치와 재무 안정성이 어떻게 달라지는지. 일부 쟁점은 분쟁 중 주장이라 양측 주장을 함께 적고 위법 여부는 단정하지 않는다.',
    formula: '투자 가치 = 투자액 × (ROIC − 자본비용) ÷ 자본비용',
    kpi: '투자 프로젝트별 목표 수익률, 순차입금, 총주주환원율',
    hyps: ['H6', 'H7'],
  },
  {
    id: 'leak',
    parent: 'B4',
    title: '영업외 손익',
    sub: '이자 외 유출 4,383억원',
    kind: 'ctl',
    status: 'split',
    role: 'phase2',
    module: 'M3',
    range: r3('유출 10 / 15 / 30% 축소', { leak: 10 }, { leak: 15 }, { leak: 30 }),
    score: [2, 2, 2, 1, 2],
    def: '파생상품·투자자산 평가손익 등 이자 외 영업외 손실. 헤지 손실인지 투자 손실인지 공시로 구분되지 않는다. 다음 단계에서 파생 / 펀드·지분 / 기타로 나눈다.',
    formula: '이자 외 유출 × 축소율 × (1 − 세율)',
    kpi: '파생상품 손익, 투자자산 평가손익',
    grade: 'B/D',
  },
  {
    id: 'wc',
    parent: 'B4',
    title: '재고·차입',
    sub: '재고 6.7조원 · 차입 증가는 주주 측 주장',
    kind: 'ctl',
    status: 'keep',
    role: 'phase2',
    module: 'M3',
    range: r3('재고 0.5 / 1.5 / 2.5조원 회수', { wc: 5000 }, { wc: 15000 }, { wc: 25000 }),
    score: [2, 2, 2, 1, 2],
    def: '재고가 1년 새 거의 두 배. 영풍·MBK는 자사주 공개매수 차입으로 별도 차입금이 3,876억원(2023년 말)에서 3조 9,966억원(2024년 말)으로 늘었다고 주장한다. 회사는 2025년 총주주환원 2조 326억원(소각 1조 6,689억원 포함)이 사상 최대라고 발표했다. 두 주장을 나란히 적는다.',
    formula: '회수액 × 차입 이자율 × (1 − 세율)',
    kpi: '재고일수, 순차입금 / EBITDA',
    grade: 'B/C',
  },
  {
    id: 'nc',
    parent: 'B4',
    title: '비핵심 투자자산',
    sub: '회수 가능 현금',
    kind: 'ctl',
    status: 'keep',
    role: 'phase2',
    module: 'M3',
    range: r3('2,000 / 5,000 / 1조원 매각 → 소각', { nc: 2000 }, { nc: 5000 }, { nc: 10000 }),
    score: [1, 2, 2, 1, 2],
    def: '원아시아파트너스 펀드 출자(약 5,600억원) 등을 두고 영풍·MBK는 고가·부실 투자라고 주장하고, 회사는 적법한 투자라고 반박한다. 금감원 회계감리 결론 전이라, 엔진은 "이 자산을 현금화하면 주주가치에 어떤 재무 효과가 있는가"만 계산한다.',
    formula: '장부가 80%에 매각, 현재 주가로 매입·소각',
    kpi: '비핵심 자산 잔액, 매각 대금 사용처',
    grade: 'C/D',
    claims: ['CLM-002', 'CLM-005'],
    hyps: ['H6'],
  },
  {
    id: 'pay',
    parent: 'B4',
    title: '주주환원',
    sub: '2025년 총환원 2조 326억원 (회사 발표)',
    kind: 'ctl',
    status: 'keep',
    role: 'phase2',
    module: 'M3',
    range: r3('환원율 40 → 50 / 60 / 80%', { pay: 50 }, { pay: 60 }, { pay: 80 }),
    score: [3, 1, 1, 1, 2],
    def: 'ROE가 자본비용보다 낮을 때는 이익을 쌓아 두기보다 돌려주는 편이 낫다. 효과는 작고, 회사가 이미 크게 환원하고 있다는 점을 인정한다.',
    formula: '유보 이익 축소로 ROE < 자본비용 구간의 가치 잠식 감소',
    kpi: '총주주환원율, 소각 비율',
    grade: 'B',
    hyps: ['H7'],
  },
  // ⑤ 크루서블
  {
    id: 'B5',
    parent: 'root',
    title: '⑤ 프로젝트 크루서블',
    sub: '약 74억 달러 · 독립 가지 · 중립 변수',
    kind: 'branch',
    role: 'neutral',
    module: 'M3',
    def: '미국 테네시 통합 제련소. 규모와 희석 효과 때문에 독립 가지로 두되, 미국 정부와 주주들이 전략적 가치를 높게 평가하는 사업이므로 반대 논리가 아니라 "수익성 조건과 위험 관리 방안"으로만 다룬다.',
    formula: '(투자 × ROIC − 차입 × 이자율) × (1 − 세율)의 할인 영구가치 − 자기자본 투입',
    kpi: '공정률, 누적 투자 대 예산, 단계별 가동률',
    q: '손익분기 ROIC는 몇 %이며, 공사비 상한과 초과 시 분담 구조는?',
  },
  {
    id: 'croic',
    parent: 'B5',
    title: '수익성 조건',
    sub: '정상 가동 ROIC · 기준 10%',
    kind: 'part',
    role: 'neutral',
    module: 'M3',
    set: { croic: 6 },
    setLabel: 'ROIC 10% → 6%',
    def: '메탈 가격, 전력 단가, 가동률에 따라 가치가 흔들린다. 손익분기 ROIC를 기준선으로 보여준다.',
    grade: 'B/D',
  },
  {
    id: 'cdelay',
    parent: 'B5',
    title: '일정·공사비',
    sub: '2029년 완공 목표',
    kind: 'part',
    role: 'neutral',
    module: 'M3',
    set: { cdelay: 2 },
    setLabel: '가동 2년 지연',
    def: 'Aurubis 미국 공장도 정상화가 1~2년 늦어졌다. 지연 기간 이자와 수익 시작 지연을 반영한다.',
    grade: 'B/D',
  },
  {
    id: 'dil',
    parent: 'B5',
    title: '지분 희석',
    sub: '미국 측 합작법인 10.3%',
    kind: 'part',
    role: 'neutral',
    module: 'M3',
    set: { cshare: 66 },
    setLabel: '귀속 비율 66%',
    def: '미국 측 합작법인이 고려아연 지분 10.3%를 확보하는 구조라 기존 주주 지분이 희석된다. 희석까지 반영해도 기존 주주의 주당가치가 늘어나는지를 본다.',
    grade: 'B/D',
  },
  {
    id: 'guar',
    parent: 'B5',
    title: '지급 보증',
    sub: '크루서블 차입 보증',
    kind: 'part',
    role: 'neutral',
    module: 'M3',
    tail: 'guarantee',
    def: '평상시엔 비용이 없지만 프로젝트가 크게 실패하면 보증이 고려아연 몫으로 넘어오는 꼬리위험. 확률을 반영하지 않고 따로 표시한다.',
    formula: '보증액 × 환율 ÷ 발행주식수',
    grade: 'B',
  },
]

export function childrenOf(id: string): AgmNode[] {
  return AGM_TREE.filter((n) => n.parent === id)
}

export function nodeById(id: string): AgmNode | undefined {
  return AGM_TREE.find((n) => n.id === id)
}

/** 2차전지 소재 public figures (기획서 v1, 언론 보도 기준 · 사업보고서 원문 대조 전). */
export const BATTERY_FACTS = {
  years: [2023, 2024, 2025],
  op: [-433, -576, -318],
  ni: [-1704, -869, -160],
  target2025: 13000,
  actual2025: 4827,
  subs: [
    { name: '켐코', what: '황산니켈 연 8만톤 · 올인원 니켈 제련소 2026년 상업생산 목표(투자 5,063억원)', rev2025: 2897, note: '2026년 상반기 매출 1,204억원 (전년 동기 1,957억원 대비 −38.5%)' },
    { name: '한국전구체', what: '전구체 연 2만톤 · 켐코 51% · LG화학 49% 합작', rev2025: 1930, note: '설립 당시 2025년 예상 매출 약 4,000억원 · LG화학 단일 고객 의존도 점검 필요' },
    { name: '케이잼', what: '2차전지 소재 관련 자회사', rev2025: null as number | null, note: '요약재무 확인 필요' },
  ],
  chain: ['고려아연 (제련 기술)', '켐코 (황산니켈)', '한국전구체 (전구체)', 'LG화학 (양극재)'],
  lg: 'LG화학은 합작·공급 파트너이면서 2022년 2,576억원 규모 자사주 맞교환으로 고려아연 주주이기도 하다. 선택지가 전략적 관계와 주주 구성에 미치는 영향을 함께 평가한다.',
  postDeal: [
    '공정별 수율·가동률과 원가 구조 (전구체·황산니켈)',
    '고객별 계약 물량·가공 마진 조건',
    '니켈 제련소 램프업 계획과 투입 자본 일정',
    '자회사별 투하자본 정확한 값 (현재 엔진은 D 가정)',
  ],
}

export const OPTIONS: { id: string; name: string; desc: string; sets: { lo: AgmState; base: AgmState; hi: AgmState } }[] = [
  {
    id: 'improve',
    name: '개선',
    desc: '수율·가동률 개선(공정 AI), 장기 공급 계약 구조 개선, 투자 단계별 성과 게이트',
    sets: { lo: { batU: 5, batM: 0.5 }, base: { batU: 15, batM: 1.5 }, hi: { batU: 25, batM: 2.5 } },
  },
  {
    id: 'partner',
    name: '파트너 유치',
    desc: '전략적 파트너 지분 유치로 추가 자본 부담 축소 (LG화학이 가장 자연스러운 후보)',
    sets: {
      lo: { batSell: 30, batPB: 0.6, batU: 5, batM: 0.5 },
      base: { batSell: 40, batPB: 0.8, batU: 10, batM: 1 },
      hi: { batSell: 50, batPB: 1.0, batU: 15, batM: 1.5 },
    },
  },
  {
    id: 'exit',
    name: '단계적 축소',
    desc: '손실 흐름을 끊고 투하자본 일부 회수, 일회성 비용 차감',
    sets: { lo: { batExit: 1, batSalv: 25 }, base: { batExit: 1, batSalv: 40 }, hi: { batExit: 1, batSalv: 60 } },
  },
]

export const SEAH: { task: string; method: string; smelter: string }[] = [
  { task: '권취 품질', method: '품질 예측 · 예지보전', smelter: '설비 예지보전 (펌프·배소로·전해조), 신규 설비 초기 이상 감지' },
  { task: '산세 최적화', method: '화학 공정 조건 최적화', smelter: '침출·정액 약품 투입, 전구체·황산니켈 수율' },
  { task: '열간 압출력', method: '공정 변수–결과 회귀 · 운전 조건 추천', smelter: '배소 온도·공기량, 원료 품위 변화 시 운전 조건 추천' },
  { task: '제강 개재물 저감', method: '불순물 제어 · 품질 원인 분석', smelter: '부산물 회수율, 정광 불순물에 따른 원료 배합' },
]

export const HUNDRED_DAYS = [
  { k: 'D1–20', t: '데이터 진단', s: '공정·설비 데이터 위치와 품질, 기준선 측정' },
  { k: 'D21–40', t: '파일럿 공정 선정', s: '효과 × 데이터 준비도 × 현장 수용성으로 1~2개' },
  { k: 'D41–80', t: '모델 개발', s: '회수율·전류효율·예지보전 모델, 운전자 검증' },
  { k: 'D81–100', t: '효과 측정', s: '기준선 대비 KPI, 확산 여부 결정' },
]

export const REPORT_TOC: { ch: string; title: string; share: string; page: string | null; body: string }[] = [
  { ch: '0', title: '요약', share: '5%', page: null, body: '핵심 결론 3가지, 숫자 포함. 1쪽' },
  { ch: '1', title: '분석 원칙', share: '5%', page: 'agm', body: '공개정보만 사용, 출처·기준 시점, 회사 발표와 주주 측 주장 구분, 범위 추정' },
  { ch: '2', title: '고려아연 가치 구조', share: '10%', page: 'agm/tree', body: '가치 동인 트리, 사업별 기여, 잘하는 부분 인정' },
  { ch: '3', title: '2차전지 소재 수익성 진단', share: '45%', page: 'agm/battery', body: '목표 대비 실적, 자회사별 진단, 손익분기, 선택지 비교' },
  { ch: '4', title: '공정 AI 실행안', share: '30%', page: 'agm/process', body: '출발점 인정, 램프업, 부산물 회수율, 세아 실적 대응, 100일 계획' },
  { ch: '5', title: '엔진 소개와 다음 단계', share: '5%', page: 'agm/engine', body: '5개 모듈, 자본배분 시뮬레이션은 2단계 제안' },
]

/** Professor's review (chat) + business plan v1 → design rules. */
export const PRINCIPLES: { said: string; rule: string; where: string }[] = [
  { said: '이중에 필요한 것을 선별하고 새로 추가하고 만들어야지', rule: '데모 비중을 기획서대로: 2차전지 소재 본론, 공정 AI 차별점, 자본 효율은 1쪽', where: '트리 역할 표시 · 리포트 목차' },
  { said: '주총에서 기관투자자와 일반주주에게 어떤 것이 먹히느냐가 중요', rule: '재무 비판이 아니라 "어디서 무엇을 얼마나 더 낫게"를 공개 숫자로 보여주는 운영 계획', where: '2차전지 진단 · 공정 AI · 실행 계획' },
  { said: '잘하는 것이 아니라 수익성이 안 나오는 것, 리스크, 개선할 부분', rule: '잘하는 본업은 먼저 인정하고, 개선 여지가 실제로 있는 곳에만 집중. 인정이 있어야 비판이 믿어진다', where: '트리 ①·자원순환 인정 표시' },
  { said: '한 번만 만들어 보면 계속 만들 수 있다', rule: '범용 상품(트랙 A). 엔진 코어와 기업 팩 분리, 업종별 템플릿', where: 'contracts/kz-agm-pack.json' },
  { said: 'MBK에서 밸류업을 위해 어떤 것을 고민하는지 아는 것이 중요', rule: 'MBK는 첫 영업 대상. 운영 역량 불신이라는 고객의 빈자리를 채우는 데모. 특정 편 캠페인 자료로 쓰지 않음', where: '개요 · 사업 모델' },
  { said: '하나씩 하나씩 만들어 가야지', rule: '연말 데모 완성 일정에 맞춘 단계별 로드맵', where: '로드맵' },
]

export type StageState = 'done' | 'doing' | 'next' | 'later'

export const ROADMAP: { id: string; when: string; name: string; what: string; state: StageState }[] = [
  { id: 'S0', when: '10월 초', name: '프로토타입', what: '엔진·트리 단일 HTML, 기획서 v1', state: 'done' },
  { id: 'S1', when: '10월', name: '스튜디오 이식', what: '엔진 TS·Python 이식(프로토타입과 ±1원), 기업 팩, 2차전지·램프업·회수율 레버', state: 'done' },
  { id: 'S2', when: '10~11월', name: '법률 검토 · 자료 수집', what: '정보 범위·계약 조건, 사업보고서 종속회사 요약재무, IR 목표치, OpenDART 연결', state: 'doing' },
  { id: 'S3', when: '11~12월', name: '데모 리포트 ①~③', what: '2차전지 진단 본론, 세아 성과를 제련 공정 개선 범위로 환산', state: 'next' },
  { id: 'S4', when: '12~1월', name: 'MBK 시연', what: '2~3쪽 요약본으로 반응 확인 후 조정, 사용 범위·대금 협상', state: 'later' },
  { id: 'S5', when: '2027 상반기', name: '트랙 A 확산', what: '다른 PEF·상장 제조사 2~3곳에 기업 팩만 바꿔 제안', state: 'later' },
  { id: 'S6', when: '주총 이후', name: '실행 ④~⑤', what: 'KPI 대시보드, 공장별 AI 파일럿, 3년 확산', state: 'later' },
]

export const OPEN_DECISIONS: string[] = [
  '법률 자문(세종) 이해상충 검토 결과 서면 수령',
  'MBK 측과 공개정보만 쓴다는 정보 차단 원칙 서면 합의 (첫 미팅 전)',
  '2차전지 자회사별 투하자본·고정비 가정(D)을 사업보고서 값으로 교체',
  '데모에서 자본 효율을 1쪽으로 둘지, 크루서블 민감도를 본문에 넣을지',
]

export const RISKS_BIZ: { risk: string; resp: string }[] = [
  { risk: '미공개정보 이용 (자본시장법)', resp: '인수 전 모듈은 공개정보만, 데이터 출처 원칙을 계약에 명시, 착수 전 법률 검토' },
  { risk: '잠재 고객 상실 (고려아연 자체가 공정 AI 최적 고객)', resp: '범용 상품 포지셔닝, 데모 사용 범위 제한, 공개 캠페인 참여 배제' },
  { risk: '거래 상대방 위험', resp: '착수금 비중 확대, 단계별 대금 수령' },
  { risk: '주총 결과 의존', resp: '진단 단계만으로 수익이 나는 가격 구조, 고객 분산' },
  { risk: '과장 위험', resp: '범위 추정, 가정 공개, 개선 여지가 실제로 있는 영역에 집중' },
]
