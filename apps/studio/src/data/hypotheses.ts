import { mult, pct, eok } from '../lib/format'
import { s1 } from './index'
import type { WorkspaceId } from './workspaces'

export type HypStatus = '데이터 대기' | '검증 설계' | '근거 수집 중' | '절차 모니터링' | '채택' | '부분 채택' | '기각'

export interface Branch {
  id: string
  label: string
  question: string
}

export interface Hypothesis {
  id: string
  branch: string
  statement: string
  counter: string
  status: HypStatus
  test: string
  data: string[]
  evidence: { kind: 'claim' | 'run' | 'metric'; ref: string; label?: string }[]
  owner: string
  result?: string
}

export const ROOT_QUESTION: Record<WorkspaceId, string> = {
  kz: '시장 가치와 내재 가치의 차이는 무엇으로 설명되는가?',
  s1: 'ROIC < WACC인 제련사가 PBR 1.0배에 도달하려면 무엇이 필요한가?',
}

export const BRANCHES: Branch[] = [
  { id: 'B1', label: '수익성·자본효율', question: 'ROIC가 자본비용을 넘는가?' },
  { id: 'B2', label: '성장 기대', question: '시장은 어떤 성장을 가격에 넣었는가?' },
  { id: 'B3', label: '리스크 프리미엄', question: '자본비용에 추가 프리미엄이 붙는가?' },
  { id: 'B4', label: '자본배분', question: '자본을 가치 창출 순서로 쓰는가?' },
  { id: 'B5', label: '운영 레버·외부 리스크', question: 'AX와 외부 변수는 얼마나 움직이는가?' },
]

const r412 = s1.runs['RUN-261013-0412']
const r417 = s1.runs['RUN-261013-0417']
const r419 = s1.runs['RUN-261013-0419']
const last = s1.history[s1.history.length - 1]
const energy = s1.segments.segments.find((s) => s.key === 'energy')!
const waccStep = r417.bridge.find((b) => b.key === 'wacc')?.delta ?? 0
const axSum = r417.bridge.filter((b) => b.kind === 'ax').reduce((a, b) => a + b.delta, 0)
const allBelow = s1.history.every((h) => h.roic < h.wacc)

export const HYPOTHESES: Record<WorkspaceId, Hypothesis[]> = {
  kz: [
    {
      id: 'H1',
      branch: 'B1',
      statement: '제련 본업의 ROIC는 자본비용을 웃돈다.',
      counter: '본업 수익성은 금속 가격 사이클에 기대며, 시세를 정상화하면 자본비용 수준이다.',
      status: '데이터 대기',
      test: '부문별 영업이익·투하자본 5개년으로 ROIC 산출, 시세 정상화(5년 평균 가격·TC) ROIC 비교',
      data: ['DART 사업보고서 부문 정보', '분기 IR 자료', 'LME 가격·TC 이력'],
      evidence: [],
      owner: 'DH',
    },
    {
      id: 'H2',
      branch: 'B1',
      statement: '신사업(이차전지 소재·신재생·자원순환)은 투자 초기라 아직 경제적 이익을 내지 못한다.',
      counter: '자원순환은 이미 본업 수준의 ROIC를 내고 있다.',
      status: '데이터 대기',
      test: '사업 영역별 투하자본과 영업이익 분리, 경제적 이익(EP) 산출',
      data: ['사업보고서 부문·종속기업 정보', '지속가능경영보고서 사업 영역 구분'],
      evidence: [],
      owner: 'DH',
    },
    {
      id: 'H3',
      branch: 'B2',
      statement: '시장은 신사업 성장 옵션을 가치에 반영하고 있다.',
      counter: '최근 주가는 성장 기대보다 경영권 분쟁에 따른 지분 경쟁 수요를 반영한다.',
      status: '검증 설계',
      test: '역DCF로 내재 ROIC·성장 산출, 분쟁 이벤트일 전후 초과수익률 이벤트 스터디',
      data: ['일별 주가·거래량', '공개매수·주총 일정', '재무 5개년'],
      evidence: [{ kind: 'claim', ref: 'CLM-013' }],
      owner: 'DH',
    },
    {
      id: 'H4',
      branch: 'B3',
      statement: '지배구조 논란이 자본비용에 프리미엄을 더한다.',
      counter: '논란은 단기 이벤트이며 장기 자본비용에는 반영되지 않는다.',
      status: '근거 수집 중',
      test: '이슈 공시·보도일 이벤트 스터디, 동종사 대비 베타·변동성 비교, 의결권 자문 권고 이력 정리',
      data: ['국민연금 의결권 행사 내역', '의결권 자문사 권고', '이사회·감사위원회 구성 공시'],
      evidence: [
        { kind: 'claim', ref: 'CLM-004' },
        { kind: 'claim', ref: 'CLM-006' },
        { kind: 'claim', ref: 'CLM-009' },
        { kind: 'claim', ref: 'CLM-010' },
        { kind: 'claim', ref: 'CLM-011' },
      ],
      owner: 'MJ',
    },
    {
      id: 'H5',
      branch: 'B3',
      statement: '규제·사법 절차의 결과가 의결권 구조와 주가 변동성을 좌우한다.',
      counter: '절차 결과와 무관하게 지분 구도가 이미 정해져 있다.',
      status: '절차 모니터링',
      test: '결과별(시정명령·고발·무혐의) 시나리오로 의결권 분포 재계산',
      data: ['공정위 의결서', '대량보유 보고', '주주명부 기준일 지분'],
      evidence: [
        { kind: 'claim', ref: 'CLM-013' },
        { kind: 'claim', ref: 'CLM-014' },
        { kind: 'claim', ref: 'CLM-015' },
      ],
      owner: 'MJ',
    },
    {
      id: 'H6',
      branch: 'B4',
      statement: '비핵심 지분 투자·펀드 출자의 성과가 자본배분 신뢰를 낮춘다.',
      counter: '해당 투자는 전략적 옵션이며 규모가 작아 가치 영향이 제한적이다.',
      status: '근거 수집 중',
      test: '타법인 출자 내역 전수 조사, 취득가 대비 공정가치·손상 이력, 자기자본 대비 비중',
      data: ['사업보고서 타법인 출자 현황', '감사보고서 금융자산·관계기업 주석'],
      evidence: [
        { kind: 'claim', ref: 'CLM-002' },
        { kind: 'claim', ref: 'CLM-005' },
        { kind: 'claim', ref: 'CLM-017' },
        { kind: 'claim', ref: 'CLM-019' },
        { kind: 'claim', ref: 'CLM-021' },
      ],
      owner: 'MJ',
    },
    {
      id: 'H7',
      branch: 'B4',
      statement: '자사주 매입·소각과 배당의 일관성이 할인 축소에 기여했다.',
      counter: '분쟁기 자사주 정책은 방어 목적이 강해 지속성이 낮다.',
      status: '데이터 대기',
      test: '환원 정책 공시 이력, 총주주환원율 추이, 정책 발표 전후 반응',
      data: ['자기주식 취득·처분·소각 공시', '배당 공시', '밸류업 공시'],
      evidence: [{ kind: 'claim', ref: 'CLM-010', label: '자사주 매입 후 유상증자 추진(ISS 인용)' }],
      owner: 'DH',
    },
    {
      id: 'H8',
      branch: 'B5',
      statement: 'TMC 투자 관련 국제법·ESG 논란은 평판·법률 리스크로 남는다.',
      counter: '회사 설명대로 순수 재무 투자이며 법적 노출은 투자 금액 안에서 제한된다.',
      status: '근거 수집 중',
      test: '투자 규모 대비 노출 한도, 계약 보호 조항 공개 여부, 규제 동향 추적',
      data: ['타법인 주식 취득 공시', 'TMC 8-K', 'NOAA 허가 절차 공고'],
      evidence: [
        { kind: 'claim', ref: 'CLM-018' },
        { kind: 'claim', ref: 'CLM-020' },
        { kind: 'claim', ref: 'CLM-022' },
        { kind: 'claim', ref: 'CLM-023' },
        { kind: 'claim', ref: 'CLM-024' },
      ],
      owner: 'MJ',
    },
  ],
  s1: [
    {
      id: 'H1',
      branch: 'B1',
      statement: '본업 ROIC가 WACC를 밑돈다.',
      counter: '2023년 시세 약세 영향일 뿐 정상 연도에는 WACC를 넘는다.',
      status: '채택',
      test: '5개년 기말 IC 기준 ROIC와 연도별 WACC 비교',
      data: ['합성 재무 2021–2025'],
      evidence: [{ kind: 'metric', ref: 'ROIC−WACC', label: `2025 ${pct(last.roic)} vs ${pct(last.wacc)}` }],
      owner: 'DH',
      result: `${allBelow ? '5개 연도 모두' : '일부 연도'} ROIC가 WACC를 밑돈다. 2025년 격차 ${pct(last.roic - last.wacc, 1, { signed: true })}p.`,
    },
    {
      id: 'H2',
      branch: 'B1',
      statement: '신에너지·소재 부문이 경제적 이익을 가장 크게 훼손한다.',
      counter: '자원순환 부문의 손실이 더 크다.',
      status: '채택',
      test: '부문별 ROIC−WACC × 투하자본',
      data: ['합성 부문 데이터'],
      evidence: [{ kind: 'metric', ref: 'EP', label: `신에너지·소재 ${eok(energy.ep)}` }],
      owner: 'DH',
      result: `신에너지·소재 부문의 경제적 이익이 ${eok(energy.ep)}로 가장 낮다.`,
    },
    {
      id: 'H3',
      branch: 'B2',
      statement: '시장은 현재보다 낮은 장기 ROIC를 가정한다.',
      counter: '시장은 성장을 더 높게 보고 있다.',
      status: '채택',
      test: '시장 EV로 역산한 내재 ROIC와 현재 ROIC 비교',
      data: ['시가총액', '순차입금', '비영업자산'],
      evidence: [{ kind: 'metric', ref: '역DCF', label: `내재 ROIC ${pct(s1.valuation.reverse.implied_roic)}` }],
      owner: 'DH',
      result: `시장 가격이 내재한 장기 ROIC는 ${pct(s1.valuation.reverse.implied_roic)}로 현재 ${pct(s1.valuation.reverse.current_roic)}보다 낮다. ROIC<WACC 구간이라 성장률 역산은 해석하지 않는다.`,
    },
    {
      id: 'H4',
      branch: 'B4',
      statement: '비영업자산이 시장에서 할인 평가된다.',
      counter: '시장은 비영업자산을 장부가대로 인정한다.',
      status: '부분 채택',
      test: '시장 PBR과 모형 PBR 차이 분해, 인식률 민감도',
      data: ['비영업자산 장부가', '피어 지주사 할인 사례(필요)'],
      evidence: [{ kind: 'metric', ref: 'PBR', label: `시장 ${mult(last.pbr)} · 모형 ${mult(s1.snapshot.pbr)}` }],
      owner: 'MJ',
      result: '인식률 60%는 가정(D)이다. 차이의 방향은 맞지만 크기는 피어 사례로 보정해야 한다.',
    },
    {
      id: 'H5',
      branch: 'B5',
      statement: 'AX 우선 과제 6개만으로 PBR 1.0배에 도달할 수 있다.',
      counter: '—',
      status: '기각',
      test: 'SC-01 시뮬레이션(N=10,000)',
      data: ['AX 카탈로그 v0.3'],
      evidence: [{ kind: 'run', ref: 'RUN-261013-0412' }],
      owner: 'DH',
      result: `내재 PBR 중앙값 ${mult(r412.summary.pbr_runrate.p50)}, 1.0배 이상 확률 ${pct(r412.prob.pbr_ge_1, 0)}.`,
    },
    {
      id: 'H6',
      branch: 'B5',
      statement: 'AX 전체와 자본배분·자본비용 개선을 결합하면 1.0배에 근접한다.',
      counter: '결합해도 0.9배를 넘기 어렵다.',
      status: '부분 채택',
      test: 'SC-03 시뮬레이션(시장 변동 포함)',
      data: ['AX 카탈로그 v0.3', '비영업자산 4,000억원 현금화 가정', 'WACC −40bp 가정'],
      evidence: [{ kind: 'run', ref: 'RUN-261013-0417' }],
      owner: 'SY',
      result: `중앙값 ${mult(r417.summary.pbr_runrate.p50)}, 1.0배 이상 확률 ${pct(r417.prob.pbr_ge_1, 0)}. 근접하지만 확실하지 않다.`,
    },
    {
      id: 'H7',
      branch: 'B3',
      statement: '자본비용 40bp 하락이 AX 전체보다 큰 가치를 만든다.',
      counter: 'AX 효과가 더 크다.',
      status: '기각',
      test: '통합안 브릿지에서 자본비용 단계와 AX 단계 비교',
      data: ['RUN-261013-0417 브릿지'],
      evidence: [{ kind: 'run', ref: 'RUN-261013-0417' }],
      owner: 'SY',
      result: `자본비용 단계 ${eok(waccStep)}로 AX 런레이트 합계 ${eok(axSum)}의 ${Math.round((waccStep / axSum) * 100)}% 수준이다.`,
    },
    {
      id: 'H8',
      branch: 'B5',
      statement: '시세·TC 약세(영업이익률 −0.8%p)에서도 AX 프로그램 NPV는 양(+)이다.',
      counter: '약세장에서는 도입 비용을 회수하지 못한다.',
      status: '채택',
      test: 'SC-04 하방 점검',
      data: ['시세 약세 가정'],
      evidence: [{ kind: 'run', ref: 'RUN-261013-0419' }],
      owner: 'DH',
      result: `NPV>0 확률 ${pct(r419.prob.npv_positive, 0)}, 내재 PBR 중앙값 ${mult(r419.summary.pbr_runrate.p50)}.`,
    },
  ],
}
