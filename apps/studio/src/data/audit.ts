import { kz } from './index'
import type { WorkspaceId } from './workspaces'

export interface AuditEvent {
  id: string
  at: string
  actor: string
  actorKind: 'user' | 'system' | 'model'
  action: string
  object: string
  detail: string
  tone: 'pos' | 'neg' | 'warn' | 'info' | 'accent'
  prev: string
  hash: string
}

type Raw = Omit<AuditEvent, 'id' | 'prev' | 'hash'>

// FNV-1a 64-bit over the previous hash and the event payload: a tamper-evident chain.
function fnv64(text: string): string {
  let h = 0xcbf29ce484222325n
  const prime = 0x100000001b3n
  for (let i = 0; i < text.length; i++) {
    h ^= BigInt(text.charCodeAt(i))
    h = (h * prime) & 0xffffffffffffffffn
  }
  return h.toString(16).padStart(16, '0')
}

function chain(prefix: string, events: Raw[]): AuditEvent[] {
  const sorted = [...events].sort((a, b) => a.at.localeCompare(b.at))
  let prev = '0'.repeat(16)
  const out = sorted.map((e, i) => {
    const hash = fnv64(prev + JSON.stringify(e))
    const ev = { ...e, id: `${prefix}-${String(i + 1).padStart(4, '0')}`, prev, hash }
    prev = hash
    return ev
  })
  return out.reverse()
}

const runId = kz.run.id
const docs = kz.documents

/** Event times are anchored to the real pipeline run so the log stays in order after a rebuild. */
function plus(iso: string, minutes: number): string {
  return new Date(new Date(iso).getTime() + minutes * 60_000).toISOString().replace('.000Z', 'Z')
}
const T0 = kz.run.started_at
const T1 = kz.run.finished_at

const KZ: Raw[] = [
  { at: '2026-10-12T01:10:00Z', actor: 'JK', actorKind: 'user', action: '워크스페이스 생성', object: 'ENG-26-007', detail: '의뢰자·목적 고지와 독립성 정책 확인 서명', tone: 'info' },
  { at: '2026-10-12T01:22:00Z', actor: 'JK', actorKind: 'user', action: '팀 권한 부여', object: 'ENG-26-007', detail: '편집 4명, 검토 1명', tone: 'info' },
  { at: '2026-10-12T05:40:00Z', actor: 'DH', actorKind: 'user', action: 'OpenDART API 키 요청', object: 'SRC-DART', detail: '발급 대기', tone: 'warn' },
  { at: plus(T0, -28), actor: 'MJ', actorKind: 'user', action: `의뢰자 제공 자료 ${docs.length}건 수신`, object: 'SRC-CLIENT-01', detail: '원본 로컬 저장, SHA-256 등록', tone: 'accent' },
  { at: T0, actor: 'pipeline', actorKind: 'system', action: `${runId} 시작`, object: runId, detail: `${docs.length} files`, tone: 'info' },
  ...docs.map<Raw>((d) => ({
    at: kz.run.finished_at,
    actor: 'pipeline',
    actorKind: 'system',
    action: `등급 ${d.grade} 판정`,
    object: d.id,
    detail: d.grade_reasons.slice(-2).join(' · '),
    tone: d.grade === 'C' ? 'warn' : 'info',
  })),
  ...docs
    .filter((d) => d.routing.includes('exclude-from-training'))
    .map<Raw>((d) => ({ at: kz.run.finished_at, actor: 'pipeline', actorKind: 'system', action: '학습 제외 지정', object: d.id, detail: 'AI 학습 이용 금지 고지 탐지', tone: 'neg' })),
  { at: kz.run.finished_at, actor: 'pipeline', actorKind: 'system', action: `${runId} 완료`, object: runId, detail: `${kz.run.documents} documents, ${kz.run.chunks} chunks, 0 failures`, tone: 'pos' },
  { at: plus(T1, 6), actor: 'MJ', actorKind: 'user', action: `주장 ${kz.claims.length}건 등록`, object: kz.run.annotation_version, detail: '골드 주석 · 사실/의혹/해석 분리', tone: 'accent' },
  { at: plus(T1, 13), actor: 'MJ', actorKind: 'user', action: '상충 표시', object: 'CLM-017 ↔ CLM-021', detail: 'TMC 투자 금액 8,500만 달러 vs 약 1,800억원', tone: 'neg' },
  { at: plus(T1, 21), actor: 'MJ', actorKind: 'user', action: '1차 근거 수집 요청', object: 'CLM-006, CLM-008, CLM-009', detail: '국민연금 의결권 행사 내역', tone: 'info' },
  { at: plus(T1, 32), actor: 'verifier', actorKind: 'system', action: '문장 차단', object: 'RPT-KZ v0.1 §2.4', detail: 'C등급 단독 인용 문장에 발화 주체 없음 → 재작성', tone: 'neg' },
]

const S1: Raw[] = [
  { at: '2026-10-10T02:00:00Z', actor: 'JK', actorKind: 'user', action: '워크스페이스 생성', object: 'DEMO-S1', detail: '합성 데이터 시연용', tone: 'info' },
  { at: '2026-10-10T02:30:00Z', actor: 'DH', actorKind: 'user', action: '합성 재무 적재', object: 'SNAP-SYN-0003', detail: '2021–2025, 손익·재무상태·현금흐름 정합성 통과', tone: 'pos' },
  { at: '2026-10-11T06:10:00Z', actor: 'DH', actorKind: 'user', action: '가정 변경', object: 'ASM-NONOP-REC', detail: '비영업자산 인식률 0.6 (D)', tone: 'warn' },
  { at: '2026-10-13T04:12:00Z', actor: 'engine', actorKind: 'system', action: 'RUN-261013-0412 완료', object: 'SC-01', detail: 'N=10,000 · seed 42 · engine-0.4.1', tone: 'pos' },
  { at: '2026-10-13T04:15:00Z', actor: 'engine', actorKind: 'system', action: 'RUN-261013-0415 완료', object: 'SC-02', detail: 'N=10,000 · seed 42', tone: 'pos' },
  { at: '2026-10-13T04:17:00Z', actor: 'engine', actorKind: 'system', action: 'RUN-261013-0417 완료', object: 'SC-03', detail: 'N=10,000 · 시장 변동 포함', tone: 'pos' },
  { at: '2026-10-13T04:19:00Z', actor: 'engine', actorKind: 'system', action: 'RUN-261013-0419 완료', object: 'SC-04', detail: '시세·TC 약세 −0.8%p', tone: 'pos' },
  { at: '2026-10-13T05:02:00Z', actor: 'composer', actorKind: 'model', action: '리포트 초안 생성', object: 'RPT-S1 v0.6', detail: '문장 128 · 인용 64', tone: 'info' },
  { at: '2026-10-13T05:03:00Z', actor: 'verifier', actorKind: 'system', action: '문장 차단', object: 'RPT-S1 v0.6 요약', detail: "'0.90x'가 인용 실행 결과와 불일치 → 재작성", tone: 'neg' },
  { at: '2026-10-13T05:20:00Z', actor: 'SY', actorKind: 'user', action: '리포트 편집', object: 'RPT-S1 v0.7', detail: '요약 문단 수정 3곳', tone: 'info' },
  { at: '2026-10-13T05:41:00Z', actor: 'SY', actorKind: 'user', action: '품질 검토 요청', object: 'RPT-S1 v0.7', detail: '검토자 QR', tone: 'accent' },
]

/** Recompute the chain from the oldest event; returns the index of the first broken link or -1. */
export function verifyChain(events: AuditEvent[]): number {
  const ordered = [...events].reverse()
  let prev = '0'.repeat(16)
  for (let i = 0; i < ordered.length; i++) {
    const e = ordered[i]
    const raw: Raw = { at: e.at, actor: e.actor, actorKind: e.actorKind, action: e.action, object: e.object, detail: e.detail, tone: e.tone }
    if (e.prev !== prev || fnv64(prev + JSON.stringify(raw)) !== e.hash) return i
    prev = e.hash
  }
  return -1
}

export const AUDIT: Record<WorkspaceId, AuditEvent[]> = {
  kz: chain('EVT-KZ', KZ),
  s1: chain('EVT-S1', S1),
}
