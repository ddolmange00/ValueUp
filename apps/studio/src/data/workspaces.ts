import { kz as kzData } from './index'

export type WorkspaceId = 'kz' | 's1'

export interface Member {
  initials: string
  role: string
  scope: string
}

export interface Workstream {
  id: string
  name: string
  owner: string
  status: string
  progress: number
  next: string
  tone: 'accent' | 'warn' | 'neutral' | 'pos'
}

export interface Readiness {
  source: string
  have: string
  need: string
  value: number
  tone: 'pos' | 'warn' | 'neg' | 'neutral'
}

export interface Workspace {
  id: WorkspaceId
  code: string
  name: string
  target: string
  client: string
  clientRelation: string
  purpose: string
  mode: 'real-docs' | 'synthetic'
  phase: number
  snapshot: string
  snapshotAt: string
  keyQuestion: string
  members: Member[]
  workstreams: Workstream[]
  readiness: Readiness[]
  risks: { title: string; body: string; tone: 'warn' | 'neg' | 'info' }[]
}

export const PHASES = ['범위 정의', '데이터 수집', '진단', '가설 검증', '시나리오', '권고 작성', '검토·승인']

const MEMBERS: Member[] = [
  { initials: 'JK', role: '총괄 파트너', scope: '권고 승인, 의뢰자 커뮤니케이션' },
  { initials: 'SY', role: '매니저', scope: '워크스트림 조율, 리포트 편집' },
  { initials: 'DH', role: '애널리스트 · 재무', scope: '가치 진단, 시나리오' },
  { initials: 'MJ', role: '애널리스트 · 데이터', scope: '수집·파이프라인, 주장 레지스터' },
  { initials: 'QR', role: '품질 검토', scope: '독립 검토, 수치 검증 게이트' },
]

export const WORKSPACES: Record<WorkspaceId, Workspace> = {
  kz: {
    id: 'kz',
    code: 'ENG-26-007',
    name: '고려아연 밸류업 엔진 데모',
    target: '고려아연 · KOSPI 010130',
    client: '내부 데모 (첫 영업 대상: MBK파트너스)',
    clientRelation: '영업 대상이 경영권 분쟁 당사자 · 공개정보만 사용 · 공개 캠페인 사용 금지',
    purpose: '공개정보만으로 가치 동인을 진단하고, 2차전지 소재 수익성과 공정 AI 실행안으로 운영 개선 여지를 범위로 정량화한다. 범용 밸류업 엔진의 시연용이며 투자 권유가 아니다.',
    mode: 'real-docs',
    phase: 1,
    snapshot: 'SNAP-' + kzData.run.id.slice(5, 11) + '-01',
    snapshotAt: kzData.run.finished_at,
    keyQuestion:
      '고려아연의 시장 가치와 내재 가치 사이의 차이는 무엇으로 설명되며, 비철 제련·자원순환 역량에 AX를 접목해 그 차이를 어떤 순서로 좁힐 수 있는가?',
    members: MEMBERS,
    workstreams: [
      { id: 'WS1', name: '가치 진단', owner: 'DH', status: '재무 데이터 대기', progress: 0.15, next: 'OpenDART 키 등록 후 5개년 재무 적재', tone: 'warn' },
      { id: 'WS2', name: 'AX 기회 매핑', owner: 'DH', status: '공정 모델 v0.3', progress: 0.45, next: '공정–KPI–원가 연결 검토(현장 인터뷰 필요)', tone: 'accent' },
      { id: 'WS3', name: '지배구조·자본배분 이슈', owner: 'MJ', status: '주장 24건 등록', progress: 0.35, next: '1차 근거(공시·의결권 행사 내역) 수집', tone: 'accent' },
      { id: 'WS4', name: '시나리오·권고', owner: 'SY', status: '대기', progress: 0.05, next: 'WS1 완료 후 착수', tone: 'neutral' },
    ],
    readiness: [
      { source: '공시 재무(DART)', have: '0 / 5개년', need: 'OpenDART API 키', value: 0, tone: 'neg' },
      { source: '분기 IR 자료', have: '0 / 8분기', need: '회사 IR 사이트 수집', value: 0, tone: 'neg' },
      { source: '지속가능경영보고서', have: '0 / 3개년', need: 'ESG DATA 부록 표 추출', value: 0, tone: 'neg' },
      { source: '의뢰자 제공 자료', have: '5건 처리', need: '추가 자료 수령 예정', value: 0.5, tone: 'warn' },
      { source: '시세·환율·TC', have: '미연동', need: '이용약관 확인 후 연동', value: 0, tone: 'neg' },
      { source: '피어 패널', have: '미구성', need: '비교 기준 합의', value: 0, tone: 'neg' },
    ],
    risks: [
      { title: '영업 대상 이해관계', body: '첫 영업 대상이 경영권 분쟁 당사자다. 데모는 공개정보만 쓰고, 이사회 경로의 미공개정보 차단을 서면으로 합의한다. 불리한 결과도 같은 방법론으로 보고한다.', tone: 'warn' },
      { title: '당사자 자료 비중', body: '현재 처리 문서 5건 중 4건이 C등급이다. 1차 근거 확보 전까지 어떤 주장도 사실로 쓰지 않는다.', tone: 'warn' },
      { title: '진행 중 규제 절차', body: '공정위 심의 결과에 따라 의결권 구조가 바뀔 수 있다. 시나리오는 결과별로 분기한다.', tone: 'info' },
    ],
  },
  s1: {
    id: 's1',
    code: 'DEMO-S1',
    name: '가상 비철제련사 밸류업 시연',
    target: 'DEMO-S1 · 가상 기업(합성 데이터)',
    client: '내부 시연',
    clientRelation: '해당 없음',
    purpose: '합성 데이터로 진단 → 가설 → 시나리오 → 리포트 전 과정을 시연한다. 수치는 실제 기업과 무관하다.',
    mode: 'synthetic',
    phase: 5,
    snapshot: 'SNAP-SYN-0003',
    snapshotAt: '2026-10-13T04:10:00Z',
    keyQuestion: 'ROIC가 WACC를 밑도는 제련사가 PBR 1.0배에 도달하려면 AX, 자본배분, 자본비용 개선을 어떤 조합으로 써야 하는가?',
    members: MEMBERS,
    workstreams: [
      { id: 'WS1', name: '가치 진단', owner: 'DH', status: '완료', progress: 1, next: '검토 반영 완료', tone: 'pos' },
      { id: 'WS2', name: 'AX 기회 매핑', owner: 'DH', status: '완료', progress: 1, next: '과제 11개 확정', tone: 'pos' },
      { id: 'WS3', name: '자본배분·리스크 프리미엄', owner: 'MJ', status: '검토 중', progress: 0.85, next: '비영업자산 인식률 가정 검토', tone: 'accent' },
      { id: 'WS4', name: '시나리오·권고', owner: 'SY', status: '리포트 초안', progress: 0.7, next: '품질 게이트 통과 후 승인 요청', tone: 'accent' },
    ],
    readiness: [
      { source: '합성 재무(5개년)', have: '2021–2025', need: '—', value: 1, tone: 'pos' },
      { source: '합성 피어 패널', have: '10개사', need: '—', value: 1, tone: 'pos' },
      { source: '합성 부문 데이터', have: '5개 부문', need: '—', value: 1, tone: 'pos' },
      { source: 'AX 카탈로그', have: '11개 과제', need: '효과 계수 D등급', value: 0.6, tone: 'warn' },
    ],
    risks: [
      { title: '효과 계수 근거', body: 'AX 효과 범위는 전부 D(가정)다. 사업장 데이터로 보정하기 전에는 범위로만 쓴다.', tone: 'warn' },
      { title: '비영업자산 인식률', body: '시장이 비영업자산을 장부가의 60%로 본다는 가정이 자본배분 효과를 좌우한다.', tone: 'info' },
    ],
  },
}

export function getWorkspace(id: string | undefined): Workspace {
  return WORKSPACES[(id as WorkspaceId) ?? 'kz'] ?? WORKSPACES.kz
}
