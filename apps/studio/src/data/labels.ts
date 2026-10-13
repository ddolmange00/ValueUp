import type { ClaimKind, ClaimStatus } from '../domain/types'

type Tone = 'neutral' | 'accent' | 'pos' | 'neg' | 'warn' | 'info'

export const CLAIM_STATUS: Record<ClaimStatus, { label: string; tone: Tone; help: string }> = {
  conflicting: { label: '상충', tone: 'neg', help: '다른 출처와 내용이 다르다. 1차 근거로 확정하기 전 분석에 쓰지 않는다.' },
  unverified: { label: '1차 근거 미확보', tone: 'warn', help: '원 출처나 공식 기록을 아직 찾지 못했다.' },
  reserved: { label: '판단 유보', tone: 'warn', help: '의혹·평가. 사실관계가 확인될 때까지 결론을 내리지 않는다.' },
  verifiable: { label: '검증 가능 · 수집 대기', tone: 'info', help: '공식 출처가 존재한다. 수집 후 대조한다.' },
  pending_proceeding: { label: '절차 진행 중', tone: 'info', help: '규제·사법 절차가 끝나지 않았다. 결과별 시나리오로 다룬다.' },
  confirmed: { label: '확인됨', tone: 'pos', help: 'A등급 근거와 연결됐다.' },
  not_verifiable: { label: '검증 대상 아님', tone: 'neutral', help: '의견·전망·입장·요구. 사실 판단에 쓰지 않는다.' },
}

export const CLAIM_KIND: Record<ClaimKind, string> = {
  fact: '사실 주장',
  allegation: '의혹 제기',
  interpretation: '해석',
  opinion: '의견',
  forecast: '전망',
  demand: '요구',
  position: '당사자 입장',
}

export const PUBLISHER_TYPE: Record<string, string> = {
  regulator: '규제기관',
  company: '회사',
  party: '분쟁 당사자',
  media: '언론',
  research: '투자 리서치',
  ngo: '시민단체',
  unknown: '발행 주체 미상',
}

export const DOC_TYPE: Record<string, string> = {
  filing: '공시',
  ir: 'IR 자료',
  sustainability: '지속가능경영보고서',
  statement: '성명서',
  press_release: '보도자료',
  news: '보도',
  research: '리서치 보고서',
  other: '기타',
}

export const STAGE_LABEL: Record<string, string> = {
  receive: '수신',
  hash: '해시',
  parse: '파싱',
  clean: '정제',
  detect_lang: '언어 감지',
  column_fix: '단 잔여 제거',
  classify: '분류',
  disclosures: '고지 탐지',
  date: '일자 판정',
  entities: '개체 추출',
  chunk: '청킹',
  grade_route: '등급·라우팅',
  embed: '임베딩',
  index: '색인',
}

export const ROUTING: Record<string, { label: string; tone: Tone }> = {
  'claims-register': { label: '주장 레지스터', tone: 'warn' },
  context: { label: '맥락 참고', tone: 'neutral' },
  'facts-store': { label: '사실 저장소', tone: 'pos' },
  'exclude-from-training': { label: '학습 제외', tone: 'neg' },
}

export const LANG: Record<string, string> = { ko: '한국어', en: '영어', unknown: '미상' }
