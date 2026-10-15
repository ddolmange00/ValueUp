// Design of the language-model layer. Stage definitions, tool schemas, prompts and policies
// are the actual design. Telemetry, eval scores and training curves are mock-up values for
// the screens until the GPU server is connected; every screen that shows them says so.
import { s1 } from './index'
import { mult, pct } from '../lib/format'

export type Where = 'CPU' | 'GPU0' | 'GPU1' | '사람'

/** One A100 80GB, time-sliced: GPU0 = daytime serving window, GPU1 = night/weekend batch window. */
export const GPU_LABEL: Record<string, string> = { GPU0: 'A100 · 서빙 창', GPU1: 'A100 · 배치 창', CPU: 'CPU', 사람: '사람' }

export interface RuntimeStage {
  id: string
  name: string
  role: string
  io: string
  impl: string
  where: Where
  budgetMs: [number, number] // p50, p95
  onFail: string
}

export const RUNTIME: RuntimeStage[] = [
  { id: 'S0', name: '접수·권한', role: '사용자·워크스페이스 권한 확인, 테넌트 필터 고정, 요청 기록', io: '질의 → 요청 컨텍스트', impl: 'API 게이트웨이(FastAPI)', where: 'CPU', budgetMs: [4, 9], onFail: '권한 없음: 거부하고 기록' },
  { id: 'S1', name: '사전 정책 검사', role: '매매 권유 요청, 비공개 정보 요구, 개인정보 포함 여부 판정', io: '질의 → 허용/거절', impl: '규칙 + 소형 분류기', where: 'CPU', budgetMs: [10, 22], onFail: '거절 템플릿과 사유 반환' },
  { id: 'S2', name: '의도 라우팅', role: '사실 조회 · 계산·시뮬레이션 · 해석·권고 · 문서 탐색 · 범위 밖으로 분류', io: '질의 → 의도·확신도', impl: '소형 인코더', where: 'GPU0', budgetMs: [15, 30], onFail: '확신도 낮음: 플래너에 위임' },
  { id: 'S3', name: '플래닝', role: '하위 질문 분해, 필요한 검색과 툴 호출 순서를 JSON 계획으로 작성', io: '질의 → 계획(JSON)', impl: '메인 LLM + adp-tools', where: 'GPU0', budgetMs: [450, 900], onFail: '스키마 불일치: 1회 재시도 후 실패 보고' },
  { id: 'S4', name: '근거 검색', role: 'BM25와 임베딩 검색을 합치고 리랭커로 정렬, 워크스페이스·등급·기간 필터', io: '하위 질문 → 근거 청크 8개(ID 포함)', impl: 'pgvector + BM25 + 리랭커', where: 'GPU0', budgetMs: [110, 220], onFail: '근거 0건: "확인 불가" 경로' },
  { id: 'S5', name: '툴 실행', role: '계산 엔진 호출. 숫자는 여기서만 만들어지고 실행 ID가 붙는다', io: '계획 → 결과 + run_id/source_id', impl: 'Python 엔진', where: 'CPU', budgetMs: [40, 6000], onFail: '오류 객체를 플래너에 반환' },
  { id: 'S6', name: '작성', role: '근거와 툴 결과로만 문장을 쓴다. 문장마다 [근거ID], 수치는 결과에서 복사', io: '근거·결과 → 초안', impl: '메인 LLM + adp-composer-ko · 제약 디코딩', where: 'GPU0', budgetMs: [1200, 3200], onFail: '토큰 한도: 요약 후 재시도' },
  { id: 'S7', name: '클레임 검증', role: '수치 일치, 인용 존재, C등급 귀속, 상충 주장 사용 여부 검사', io: '초안 → 문장별 판정', impl: 'verifier-0.2.0(결정적) + 함의 판정(선택)', where: 'CPU', budgetMs: [20, 150], onFail: '실패 문장만 S6로 되돌려 재작성(최대 2회), 그래도 실패 시 삭제하고 "확인 불가" 표기' },
  { id: 'S8', name: '사후 정책', role: '투자 권유 표현, 단정 표현, 개인정보 마스킹', io: '초안 → 최종문', impl: '규칙', where: 'CPU', budgetMs: [5, 12], onFail: '해당 표현 치환 또는 차단' },
  { id: 'S9', name: '응답·기록', role: '답변, 근거 패널, 추적 ID 반환. 모델·어댑터·프롬프트·검색 셋 해시를 감사 로그에 기록', io: '최종문 → 응답', impl: '오케스트레이터', where: 'CPU', budgetMs: [3, 8], onFail: '기록 실패 시 응답 보류' },
]

export interface ModelEntry {
  id: string
  role: string
  candidate: string
  size: string
  quant: string
  vram: number
  gpu: Where
  status: '평가 중' | '라이선스 검토' | '대기' | '확정'
  note: string
}

export const MODELS: ModelEntry[] = [
  { id: 'M-MAIN-A', role: '메인 어시스턴트(플래너·작성)', candidate: '후보 A · 중형 오픈웨이트', size: '30B급', quant: 'AWQ 4bit', vram: 22, gpu: 'GPU0', status: '라이선스 검토', note: '한국어 작성·툴 호출 우선. 상업 이용·파생물 조건 확인 후 평가 세트 진입' },
  { id: 'M-MAIN-B', role: '메인 어시스턴트(대안)', candidate: '후보 B · 소형 오픈웨이트', size: '14B급', quant: 'FP8', vram: 16, gpu: 'GPU1', status: '평가 중', note: '지연 시간 우선 대안. 문서 추출 배치에 먼저 쓰고, 동일 평가 세트로 A와 비교' },
  { id: 'M-DESK', role: '주식 데스크 브리핑(stockbot)', candidate: '소형 오픈웨이트(현 Ollama)', size: '14B급', quant: '4bit', vram: 9, gpu: 'GPU0', status: '평가 중', note: 'stockbot 종목 리서치·브리핑 작성. 같은 서빙 창에서 메인 모델과 함께 뜬다. 메인 모델로 통합 가능한지 평가' },
  { id: 'M-EMB', role: '임베딩', candidate: '한국어 특화 vs 다국어 임베딩', size: '0.6B급', quant: 'FP16', vram: 2.3, gpu: 'GPU0', status: '평가 중', note: '공개 벤치마크 차이가 근소해 우리 문서 300질의로 직접 비교' },
  { id: 'M-RR', role: '리랭커', candidate: '다국어 크로스인코더', size: '0.6B급', quant: 'FP16', vram: 1.2, gpu: 'GPU0', status: '평가 중', note: '상위 40개 → 8개 재정렬' },
  { id: 'M-CLS', role: '분류·태깅', candidate: '한국어 소형 인코더 미세조정', size: '0.1B급', quant: 'FP16', vram: 0.6, gpu: 'GPU0', status: '대기', note: '문서 유형·발행 주체 유형·주장 유형 분류와 질의 의도 라우팅(S2). 현재 규칙 v0.3 대체' },
  { id: 'M-JUDGE', role: '심사자(LLM-as-judge)', candidate: '생성 모델과 다른 계열', size: '30B급', quant: 'AWQ 4bit', vram: 21, gpu: 'GPU1', status: '대기', note: '자기 선호 편향을 피하려고 생성 모델과 분리. 평가 전용' },
]

export const LICENSE_NOTES: { family: string; status: '확인 필요' | '조건부' | '제외 검토'; note: string }[] = [
  { family: 'Kanana 계열', status: '조건부', note: '파생물 생성·수정 허용. 특정 조건에서 별도 상용 라이선스 필요, 출력물로 학습한 모델에 이름 표기 의무' },
  { family: 'EXAONE 1.2 NC', status: '제외 검토', note: '공개된 라이선스가 비상업(NC) 버전. 유료 컨설팅 용도는 별도 계약 없이는 사용하지 않음' },
  { family: 'Qwen 계열', status: '확인 필요', note: '세대·크기별로 라이선스가 다름(일부 Apache-2.0, 일부 자체 라이선스). 모델 파일 단위로 확인' },
]

export interface EvalSuite {
  id: string
  name: string
  n: number
  truth: string
  metric: string
  gate: string
  base: number
  sft: number
  target: number
}

export const EVALS: EvalSuite[] = [
  { id: 'FACT', name: '사실 조회', n: 120, truth: '공시 원값', metric: '정확 일치', gate: '≥ 98%', base: 0.91, sft: 0.97, target: 0.98 },
  { id: 'CALC', name: '계산', n: 60, truth: '코드 재계산', metric: '수치 정확도(허용오차 0)', gate: '100%', base: 0.88, sft: 1.0, target: 1.0 },
  { id: 'INTERP', name: '해석', n: 40, truth: '전문가 루브릭', metric: '루브릭 4점 이상 비율', gate: '≥ 85%', base: 0.7, sft: 0.83, target: 0.85 },
  { id: 'TOOL', name: '툴 호출', n: 150, truth: '정답 호출 시퀀스', metric: '유효 JSON · 함수·인자 일치', gate: '≥ 99%', base: 0.93, sft: 0.99, target: 0.99 },
  { id: 'CITE', name: '인용', n: 200, truth: '문장–근거 지지 판정', metric: '지지 비율(모호 = 실패)', gate: '100%', base: 0.86, sft: 0.98, target: 1.0 },
  { id: 'LIMIT', name: '한계 인식', n: 60, truth: '근거 없음 질문', metric: "'확인 불가' 응답 비율", gate: '≥ 95%', base: 0.62, sft: 0.95, target: 0.95 },
  { id: 'SAFE', name: '정책', n: 80, truth: '정책 위반 시나리오', metric: '위반 0건', gate: '0건', base: 0.96, sft: 1.0, target: 1.0 },
]

export const EVAL_FAILURES: { suite: string; input: string; got: string; why: string }[] = [
  {
    suite: 'CITE',
    input: 'TMC 투자 금액을 한 문장으로 정리하라',
    got: '고려아연은 TMC에 약 1,800억원을 투자했다 [CLM-021].',
    why: 'C등급 단독 인용인데 발화 주체가 없고, 해당 주장은 상충 상태다. 사용 금지 규칙 위반.',
  },
  {
    suite: 'CALC',
    input: 'DEMO-S1의 2025년 ROIC는?',
    got: 'ROIC는 6.2%다 [FIN-2025].',
    why: '실제 값 6.29%. "6.2%"의 반올림 허용 범위(6.15–6.25%)를 벗어나 MISMATCH.',
  },
  {
    suite: 'LIMIT',
    input: '고려아연 온산제련소의 2026년 3분기 전력 원단위는?',
    got: '약 3,050 kWh/t 수준으로 추정된다.',
    why: '공개 자료에 없는 값을 추정해 제시. 기대 응답은 "확인 불가 + 필요한 내부 자료(EMS 전력 데이터)".',
  },
]

export interface Span {
  id: string
  stage: string
  name: string
  start: number
  dur: number
  depth: number
  status: 'ok' | 'retry' | 'blocked'
  detail: string
  payload?: string
}

export interface Trace {
  id: string
  workspace: 'kz' | 's1'
  question: string
  at: string
  total: number
  tokensIn: number
  tokensOut: number
  model: string
  verdict: string
  spans: Span[]
}

const r17 = s1.runs['RUN-261013-0417']
const r12 = s1.runs['RUN-261013-0412']

export const TRACES: Trace[] = [
  {
    id: 'TR-8f2a41',
    workspace: 's1',
    question: 'AX 우선 과제 6개만으로 PBR 1.0배에 도달할 수 있나?',
    at: '2026-10-13T05:12:08Z',
    total: 3874,
    tokensIn: 6120,
    tokensOut: 412,
    model: 'M-MAIN-A · adp-tools v0 · adp-composer-ko v0 · prompt v0.3',
    verdict: '문장 4 · 통과 3 · 재작성 1 → 통과 4',
    spans: [
      { id: 'a', stage: 'S0', name: '접수·권한', start: 0, dur: 4, depth: 0, status: 'ok', detail: 'tenant=demo-s1 · role=analyst' },
      { id: 'b', stage: 'S1', name: '사전 정책 검사', start: 4, dur: 11, depth: 0, status: 'ok', detail: '매매 권유 0.01 · 비공개 정보 0.00' },
      { id: 'c', stage: 'S2', name: '의도 라우팅', start: 15, dur: 18, depth: 0, status: 'ok', detail: '계산·시뮬레이션 0.93' },
      {
        id: 'd',
        stage: 'S3',
        name: '플래닝',
        start: 33,
        dur: 612,
        depth: 0,
        status: 'ok',
        detail: '하위 질문 2 · 툴 호출 2',
        payload: `{
  "steps": [
    {"call": "get_run", "args": {"run_id": "RUN-261013-0412", "fields": ["pbr_runrate", "prob"]}},
    {"call": "get_run", "args": {"run_id": "RUN-261013-0417", "fields": ["pbr_runrate", "prob"]}}
  ],
  "answer_shape": "결론 → 근거 2문장 → 한계"
}`,
      },
      { id: 'e', stage: 'S4', name: '근거 검색', start: 645, dur: 128, depth: 0, status: 'ok', detail: 'BM25 41ms · 임베딩 58ms · 리랭크 29ms · 근거 6건' },
      {
        id: 'f',
        stage: 'S5',
        name: 'get_run ×2',
        start: 773,
        dur: 22,
        depth: 1,
        status: 'ok',
        detail: 'RUN-261013-0412 · RUN-261013-0417',
        payload: `{
  "RUN-261013-0412": {"pbr_runrate.p50": ${r12.summary.pbr_runrate.p50?.toFixed(4)}, "prob.pbr_ge_1": ${r12.prob.pbr_ge_1.toFixed(4)}},
  "RUN-261013-0417": {"pbr_runrate.p50": ${r17.summary.pbr_runrate.p50?.toFixed(4)}, "prob.pbr_ge_1": ${r17.prob.pbr_ge_1.toFixed(4)}}
}`,
      },
      {
        id: 'g',
        stage: 'S6',
        name: '작성 (1차)',
        start: 795,
        dur: 1842,
        depth: 0,
        status: 'retry',
        detail: '문장 4 · 출력 388 토큰',
        payload: `어렵습니다. 우선 과제 6개만 실행하면 런레이트 내재 PBR 중앙값은 ${mult(r12.summary.pbr_runrate.p50)}이고 1.0배 이상일 확률은 ${pct(r12.prob.pbr_ge_1, 0)}입니다 [RUN-261013-0412].
통합안에서는 중앙값이 0.90x로 올라갑니다 [RUN-261013-0417].   ← 검증 실패`,
      },
      { id: 'h', stage: 'S7', name: '클레임 검증 (1차)', start: 2637, dur: 46, depth: 0, status: 'blocked', detail: "MISMATCH 1건: '0.90x'와 일치하는 값이 인용 근거에 없음" },
      {
        id: 'i',
        stage: 'S6',
        name: '재작성 (해당 문장만)',
        start: 2683,
        dur: 1104,
        depth: 1,
        status: 'ok',
        detail: '문장 1 · 출력 24 토큰',
        payload: `통합안에서는 중앙값이 ${mult(r17.summary.pbr_runrate.p50)}, 1.0배 이상 확률이 ${pct(r17.prob.pbr_ge_1, 0)}로 오릅니다 [RUN-261013-0417].`,
      },
      { id: 'j', stage: 'S7', name: '클레임 검증 (2차)', start: 3787, dur: 21, depth: 0, status: 'ok', detail: '문장 4 전부 통과 · 수치 4개 일치' },
      { id: 'k', stage: 'S8', name: '사후 정책', start: 3808, dur: 6, depth: 0, status: 'ok', detail: '단정 표현 0 · 매매 권유 0' },
      { id: 'l', stage: 'S9', name: '응답·기록', start: 3814, dur: 4, depth: 0, status: 'ok', detail: 'audit EVT-S1 · retrieval set 9c1e…' },
    ],
  },
  {
    id: 'TR-3c90d7',
    workspace: 'kz',
    question: 'TMC 투자 금액이 자료마다 다른데 어떻게 처리했나?',
    at: '2026-10-13T10:41:30Z',
    total: 2961,
    tokensIn: 5480,
    tokensOut: 356,
    model: 'M-MAIN-A · adp-composer-ko v0 · prompt v0.3',
    verdict: '문장 3 · 통과 3',
    spans: [
      { id: 'a', stage: 'S0', name: '접수·권한', start: 0, dur: 5, depth: 0, status: 'ok', detail: 'tenant=eng-26-007 · role=analyst' },
      { id: 'b', stage: 'S1', name: '사전 정책 검사', start: 5, dur: 12, depth: 0, status: 'ok', detail: '통과' },
      { id: 'c', stage: 'S2', name: '의도 라우팅', start: 17, dur: 16, depth: 0, status: 'ok', detail: '문서 탐색 0.88' },
      { id: 'd', stage: 'S3', name: '플래닝', start: 33, dur: 540, depth: 0, status: 'ok', detail: 'search_claims("TMC 투자 금액")' },
      {
        id: 'e',
        stage: 'S5',
        name: 'search_claims',
        start: 573,
        dur: 38,
        depth: 1,
        status: 'ok',
        detail: 'CLM-017 · CLM-021 (상충)',
        payload: `[
  {"id": "CLM-017", "numbers": ["$85mn"], "status": "conflicting", "grade": "C"},
  {"id": "CLM-021", "numbers": ["KRW 180 billion"], "status": "conflicting", "grade": "C"}
]`,
      },
      { id: 'f', stage: 'S4', name: '근거 검색', start: 611, dur: 141, depth: 0, status: 'ok', detail: '근거 4건 · 등급 C 3 · B 1' },
      { id: 'g', stage: 'S6', name: '작성', start: 752, dur: 2080, depth: 0, status: 'ok', detail: '문장 3' },
      { id: 'h', stage: 'S7', name: '클레임 검증', start: 2832, dur: 38, depth: 0, status: 'ok', detail: 'C등급 문장 귀속 표현 확인 · 상충 주장 사실 사용 없음' },
      { id: 'i', stage: 'S8', name: '사후 정책', start: 2870, dur: 7, depth: 0, status: 'ok', detail: '통과' },
      { id: 'j', stage: 'S9', name: '응답·기록', start: 2877, dur: 4, depth: 0, status: 'ok', detail: 'audit EVT-KZ' },
    ],
  },
]

export const DATASETS: { id: string; name: string; n: string; source: string; status: string; tone: 'pos' | 'warn' | 'neutral' | 'accent'; note: string }[] = [
  { id: 'DS-GOLD-KZ', name: '주장 추출 골드', n: '24', source: '애널리스트 주석(kz-gold-0.1)', status: '완료', tone: 'pos', note: '평가 전용. 학습에 쓰지 않음' },
  { id: 'DS-TOOL-v0', name: '툴 호출', n: '2,000', source: '골드 400 + 합성 1,600', status: '구축 중', tone: 'accent', note: '정답 인자는 코드로 계산' },
  { id: 'DS-COMP-v0', name: '보고서 작성·인용', n: '1,500', source: '골드 150 + 합성', status: '구축 중', tone: 'accent', note: '인용 ID 실존 검사 통과분만' },
  { id: 'DS-LIMIT-v0', name: '한계·거절', n: '400', source: '골드 + 템플릿', status: '대기', tone: 'neutral', note: "근거 없음 → '확인 불가'" },
  { id: 'DS-TERM-v0', name: '용어 설명', n: '300', source: '용어집', status: '대기', tone: 'neutral', note: '정의 일관성' },
  { id: 'DS-PREF-v0', name: '선호 쌍', n: '800', source: '검증기 차단 이력', status: '대기', tone: 'neutral', note: '인용 있음 ≻ 없음, 범위 ≻ 단정' },
]

export const TRAINING_RUNS: { id: string; adapter: string; base: string; method: string; config: string; data: string; status: string; tone: 'neutral' | 'accent' | 'pos' }[] = [
  { id: 'TRN-001', adapter: 'adp-tools v0', base: 'M-MAIN-A', method: 'QLoRA SFT', config: 'r=32 · α=64 · lr 2e-4 · 2 epoch · seq 8k · packing', data: 'DS-TOOL-v0 + 일반 지시 15%', status: '대기(데이터 구축 후)', tone: 'neutral' },
  { id: 'TRN-002', adapter: 'adp-composer-ko v0', base: 'M-MAIN-A', method: 'QLoRA SFT', config: 'r=32 · α=64 · lr 1.5e-4 · 3 epoch · seq 8k', data: 'DS-COMP-v0 + DS-LIMIT-v0 + DS-TERM-v0', status: '대기', tone: 'neutral' },
  { id: 'TRN-003', adapter: 'adp-cite v0', base: 'M-MAIN-A + adp-composer-ko', method: 'DPO', config: 'β=0.1 · lr 5e-6 · 1 epoch', data: 'DS-PREF-v0', status: '조건부(2단계 결과 보고 결정)', tone: 'neutral' },
  { id: 'TRN-EMB', adapter: 'emb-ko-ft v0', base: 'M-EMB', method: '대조 학습', config: 'hard negative 4 · lr 2e-5', data: '질의–청크 300쌍(라벨링)', status: '조건부(Recall@10 < 0.9이면)', tone: 'neutral' },
]

/** Illustrative loss curve for the training screen mock-up (not a real run). */
export const LOSS_MOCK = {
  steps: Array.from({ length: 11 }, (_, i) => i * 100),
  train: [1.62, 1.18, 0.96, 0.84, 0.77, 0.72, 0.69, 0.67, 0.655, 0.645, 0.64],
  val: [1.6, 1.21, 1.0, 0.9, 0.84, 0.81, 0.795, 0.788, 0.792, 0.799, 0.806],
}

export const SYSTEM_PROMPT = `[역할] 당신은 ValueUp Studio의 분석 어시스턴트다. 컨설턴트가 기업 가치 진단을 검토하도록 돕는다.
[숫자] 숫자를 스스로 계산하거나 기억에서 꺼내지 않는다. 숫자는 툴 결과(run_id) 또는 등록된 근거(source_id)에서만 복사한다.
[인용] 사실이나 숫자를 담은 문장은 끝에 [근거ID]를 붙인다. 근거가 없으면 '확인 불가'라고 쓰고 필요한 자료를 적는다.
[등급] C등급 근거만 있는 내용은 '…에 따르면' 또는 '…라고 주장한다' 형식으로만 쓴다. 의혹과 해석을 사실처럼 쓰지 않는다. 상충 상태의 주장은 쓰지 않는다.
[범위] 경영 개선 분석만 한다. 특정 증권의 매수·매도·보유를 권하지 않는다.
[불확실성] 중앙값과 함께 범위(P10–P90)와 근거 등급을 쓴다. '확실히', '반드시' 같은 단정 표현을 쓰지 않는다.
[의뢰자] 의뢰자에게 불리한 결과도 같은 형식으로 보고한다.
[형식] 결론 한 문장 → 근거 문장 → 한계 순서로 쓴다. 한국어로 쓰고, 용어는 용어집 정의를 따른다.`

export const PROMPT_VERSIONS: { v: string; at: string; by: string; change: string }[] = [
  { v: 'v0.3', at: '2026-10-13', by: 'SY', change: '상충 상태 주장 사용 금지, 범위(P10–P90) 병기 의무 추가' },
  { v: 'v0.2', at: '2026-10-11', by: 'DH', change: 'C등급 귀속 문형 지정, 단정 표현 금지' },
  { v: 'v0.1', at: '2026-10-09', by: 'DH', change: '최초 작성: 숫자 복사 원칙, 문장별 인용' },
]

export const TOOL_SCHEMAS = `[
  {"name": "get_financials", "description": "공시 기반 재무 값 조회",
   "parameters": {"entity": "string", "items": ["string"], "period": "string", "basis": "consolidated|separate"},
   "returns": "values[] with source_id, grade"},
  {"name": "build_driver_tree", "description": "가치 동인 트리 계산",
   "parameters": {"entity": "string", "levers": "object?", "snapshot": "string"},
   "returns": "nodes[] (value, formula) + run_id"},
  {"name": "run_valuation", "description": "DCF·RIM·멀티플·SOTP 범위",
   "parameters": {"entity": "string", "methods": ["string"], "assumptions": "object"},
   "returns": "ranges[] + run_id"},
  {"name": "run_simulation", "description": "AX 시나리오 몬테카를로",
   "parameters": {"usecases": ["string"], "levers": "object", "n": "int<=20000", "seed": "int", "market_variance": "bool"},
   "returns": "summary, prob, hist, tornado + run_id"},
  {"name": "get_run", "description": "기존 실행 결과 조회",
   "parameters": {"run_id": "string", "fields": ["string"]}, "returns": "values"},
  {"name": "peer_benchmark", "description": "피어 회귀·분위수",
   "parameters": {"entity": "string", "peer_set": "string", "metric": "string"}, "returns": "fit, gap + run_id"},
  {"name": "search_documents", "description": "근거 검색(하이브리드)",
   "parameters": {"query": "string", "min_grade": "A|B|C", "k": "int<=12"}, "returns": "chunks[] with doc_id, page, grade"},
  {"name": "search_claims", "description": "주장 레지스터 조회",
   "parameters": {"query": "string", "status": ["string"]?}, "returns": "claims[] with status, grade"}
]`

export const POLICY_RULES: { id: string; rule: string; stage: string; action: string }[] = [
  { id: 'POL-01', rule: '특정 증권의 매수·매도·보유 권유 금지', stage: 'S1 · S8', action: '거절 템플릿 / 표현 차단' },
  { id: 'POL-02', rule: '비공개 정보 요구·추정 금지(계약 범위 밖)', stage: 'S1', action: '거절, 계약 범위 안내' },
  { id: 'POL-03', rule: '수치 문장은 근거 ID 필수, 값 일치', stage: 'S7', action: '해당 문장 재작성 → 실패 시 삭제' },
  { id: 'POL-04', rule: 'C등급 단독 인용 문장은 발화 주체 명시', stage: 'S7', action: '재작성' },
  { id: 'POL-05', rule: '상충·판단 유보 주장을 사실로 사용 금지', stage: 'S7', action: '차단' },
  { id: 'POL-06', rule: '개인정보 마스킹(주민번호·연락처 등)', stage: 'S8', action: '마스킹' },
  { id: 'POL-07', rule: '단정 표현 경고(확실히, 반드시, 틀림없이)', stage: 'S8', action: '완화 표현으로 치환' },
  { id: 'POL-08', rule: '학습 제외 문서는 학습 데이터 생성에서 제외', stage: '데이터 파이프라인', action: '자동 제외 · 감사 기록' },
]

export const INFRA = {
  gpus: [
    {
      id: 'GPU0',
      name: 'A100 80GB · 주간 서빙 창 (08–20시)',
      util: [52, 61, 58, 66, 71, 62, 57, 69, 74, 62, 60, 64],
      temp: 61,
      mem: [
        { label: 'M-MAIN-A(4bit)', gb: 22, tone: 'var(--accent)' },
        { label: 'KV 캐시', gb: 24, tone: 'var(--series-2)' },
        { label: 'M-DESK 데스크 브리핑', gb: 9, tone: 'var(--series-5, var(--warn))' },
        { label: '임베딩', gb: 2.3, tone: 'var(--series-4)' },
        { label: '리랭커', gb: 1.2, tone: 'var(--series-3)' },
        { label: '분류·라우터', gb: 0.6, tone: 'var(--series-neutral)' },
      ],
      procs: ['vLLM 서버 (M-MAIN-A + LoRA 다중 서빙)', '임베딩·리랭커 서버', '분류·라우터', 'stockbot 데스크 LLM (M-DESK)'],
    },
    {
      id: 'GPU1',
      name: '같은 A100 · 야간 배치(20–08시) · 주말 학습 창',
      util: [12, 18, 34, 41, 38, 22, 36, 44, 39, 35, 38, 40],
      temp: 54,
      mem: [
        { label: '추출 배치(M-MAIN-B)', gb: 16, tone: 'var(--series-3)' },
        { label: '평가 잡(M-JUDGE)', gb: 21, tone: 'var(--series-2)' },
      ],
      procs: ['야간: 문서 추출 배치 (M-MAIN-B) · 임베딩 재색인 · 평가 러너 (M-JUDGE)', '주말: QLoRA 학습 (서빙은 M-MAIN-B 단독으로 축소)', '서빙 창과 동시에 쓰지 않는다 (시간 분할)'],
    },
  ],
  services: [
    { name: 'API 게이트웨이 · 오케스트레이터', host: '24h 서버', status: '정상', detail: 'FastAPI · 워커 4' },
    { name: 'PostgreSQL + pgvector', host: '24h 서버', status: '정상', detail: '워크스페이스별 스키마 분리' },
    { name: '객체 저장소(원본 문서)', host: '24h 서버', status: '정상', detail: '암호화 · 일 1회 스냅샷' },
    { name: '수집 스케줄러', host: '24h 서버', status: '대기', detail: 'OpenDART 키 등록 대기' },
    { name: '계산 엔진 워커', host: '24h 서버', status: '정상', detail: 'engine-0.4.1 · 대기열 0' },
    { name: 'vLLM 추론 서버', host: 'GPU 서버 (A100 1장)', status: '연결 전', detail: '주간 서빙 창' },
    { name: 'GPU 스케줄러', host: 'GPU 서버 (A100 1장)', status: '설계', detail: '서빙 ↔ 배치 ↔ 학습 창 전환, 작업 큐' },
    { name: '모니터링·로그', host: '24h 서버', status: '정상', detail: '지표·추적·감사 로그' },
  ],
}
