import { Lock, RefreshCw, Upload } from 'lucide-react'
import { useShell } from '../app/context'
import { kz } from '../data'
import { dt } from '../lib/format'
import { Button, Callout, Chip, Dot, GradeChip, PageHeader, Panel, Stat } from '../components/ui'
import type { Grade } from '../domain/types'

interface Source {
  id: string
  name: string
  method: string
  grades: Grade[]
  scope: string
  cadence: string
  terms: { ok: boolean | null; note: string }
  status: { label: string; tone: 'pos' | 'warn' | 'neg' | 'neutral' | 'info' }
  last?: string
  count?: string
}

const KZ_SOURCES: Source[] = [
  { id: 'SRC-DART', name: 'OpenDART (금융감독원)', method: 'API', grades: ['A'], scope: '사업·분기보고서, 주요사항보고, 지분 공시, XBRL 재무', cadence: '매일 06:00', terms: { ok: true, note: '공공데이터 · 출처 표시' }, status: { label: 'API 키 발급 대기', tone: 'warn' } },
  { id: 'SRC-KIND', name: '한국거래소 KIND · 정보데이터시스템', method: '수집기', grades: ['A'], scope: '수시공시, 기업가치 제고 계획, 시세·거래량', cadence: '매일', terms: { ok: null, note: '자동 수집 허용 범위 확인 필요' }, status: { label: '미연동', tone: 'neutral' } },
  { id: 'SRC-IR', name: '회사 IR 사이트', method: '수집기', grades: ['B'], scope: '분기 실적 발표, 주총 자료', cadence: '주 1회', terms: { ok: null, note: '사이트 이용약관 확인 필요' }, status: { label: '수집 대기', tone: 'neutral' } },
  { id: 'SRC-ESG', name: '지속가능경영보고서', method: '수집기·업로드', grades: ['B'], scope: 'ESG DATA 부록(에너지·배출·안전 지표)', cadence: '연 1회', terms: { ok: true, note: '공개 보고서 · 인용 범위 준수' }, status: { label: '수집 대기', tone: 'neutral' } },
  { id: 'SRC-CLIENT-01', name: '의뢰자 제공 자료 묶음 #1', method: '업로드', grades: ['B', 'C'], scope: '성명서, 보도, 리서치, 보도자료', cadence: '수시', terms: { ok: null, note: '원문 재배포 금지 고지 포함 문서 있음' }, status: { label: `처리 완료 ${kz.documents.length}건`, tone: 'pos' }, last: kz.run.finished_at, count: `${kz.documents.length}건` },
  { id: 'SRC-MKT', name: '시세·환율·TC', method: 'API', grades: ['B'], scope: 'LME 아연·연·동, 원/달러, 제련수수료 벤치마크', cadence: '매일', terms: { ok: false, note: '거래소 시세 재배포 제한 · 내부 분석만' }, status: { label: '미연동', tone: 'neutral' } },
  { id: 'SRC-PEER', name: '피어 연차보고서', method: '업로드', grades: ['A', 'B'], scope: '해외 제련·광업사 재무·운영 지표', cadence: '연 1회', terms: { ok: true, note: '공개 보고서' }, status: { label: '비교 기준 합의 대기', tone: 'neutral' } },
  { id: 'SRC-LIT', name: '학술·산업 문헌', method: '업로드', grades: ['B'], scope: '공정별 ML 적용 사례, AX 생산성 연구', cadence: '수시', terms: { ok: true, note: '인용 범위 준수' }, status: { label: '목록 정리 중', tone: 'info' } },
]

const S1_SOURCES: Source[] = [
  { id: 'SYN-FIN', name: '합성 재무제표', method: '생성기', grades: ['SYN'], scope: '손익·재무상태·현금흐름 2021–2025', cadence: '—', terms: { ok: true, note: '내부 생성' }, status: { label: '적재 완료', tone: 'pos' }, last: '2026-10-10T02:30:00Z', count: '5개년' },
  { id: 'SYN-SEG', name: '합성 부문 데이터', method: '생성기', grades: ['SYN'], scope: '5개 부문 매출·영업이익·투하자본', cadence: '—', terms: { ok: true, note: '내부 생성' }, status: { label: '적재 완료', tone: 'pos' }, last: '2026-10-10T02:30:00Z', count: '5개 부문' },
  { id: 'SYN-PEER', name: '합성 피어 패널', method: '생성기', grades: ['SYN'], scope: 'ROE·PBR 10개사', cadence: '—', terms: { ok: true, note: '내부 생성' }, status: { label: '적재 완료', tone: 'pos' }, last: '2026-10-10T02:30:00Z', count: '10개사' },
  { id: 'AX-CAT', name: 'AX 과제 카탈로그 v0.3', method: '편집', grades: ['D'], scope: '11개 과제 · 레버·효과 범위·비용·성공 확률', cadence: '수시', terms: { ok: true, note: '팀 가정' }, status: { label: '검토 중', tone: 'info' }, last: '2026-10-11T06:10:00Z', count: '11개' },
]

const POLICY: { grade: Grade; who: string; use: string }[] = [
  { grade: 'A', who: '공시 원문, 규제기관 결정, 감사받은 재무제표', use: '사실 저장소 · 수치 근거로 사용' },
  { grade: 'B', who: '언론 보도, 회사 IR(감사 전), 데이터 벤더, 공개 보고서', use: '수치는 출처와 함께 사용, 주요 사실은 A로 교차 확인' },
  { grade: 'C', who: '분쟁 당사자, 옹호 단체, 공매도 리서치, 발행 주체 미표기 문서', use: '주장 레지스터로만 등록. 사실 진술에 단독 인용 금지' },
  { grade: 'D', who: '팀의 가정·추정(효과 계수, 인식률 등)', use: '가정 대장에 근거와 함께 기록, 범위로만 표시' },
  { grade: 'SYN', who: '시연용 합성 데이터', use: '시연 외 사용 금지' },
]

export default function Sources() {
  const { workspace } = useShell()
  const isKz = workspace.id === 'kz'
  const rows = isKz ? KZ_SOURCES : S1_SOURCES
  const live = rows.filter((r) => r.status.tone === 'pos').length
  return (
    <div className="page">
      <PageHeader
        eyebrow={<span className="mono">{workspace.code}</span>}
        title="데이터 소스"
        desc="수령 경로와 증거 등급은 별개입니다. 같은 묶음으로 받은 자료라도 등급은 발행 주체와 고지 내용으로 문서마다 판정합니다."
        actions={
          <>
            <Button icon={<RefreshCw size={14} />} disabled>
              전체 동기화
            </Button>
            <Button variant="primary" icon={<Upload size={14} />} disabled={!isKz}>
              자료 업로드
            </Button>
          </>
        }
      />
      <div className="stats">
        <Stat label="등록 소스" value={rows.length} />
        <Stat label="수집 완료" value={live} sub={`대기 ${rows.length - live}`} />
        <Stat label="이용 조건 미확인" value={rows.filter((r) => r.terms.ok === null).length} sub="법무 확인 목록에 등록" />
        <Stat label="최근 수집" value={<span style={{ fontSize: 16 }}>{dt(isKz ? kz.run.finished_at : '2026-10-10T02:30:00Z')}</span>} />
      </div>
      <div className="grid g-main-side">
        <Panel flush title="소스 목록">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>소스</th>
                  <th>방식</th>
                  <th>등급</th>
                  <th>범위</th>
                  <th>주기</th>
                  <th>이용 조건</th>
                  <th>상태</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div className="strong">{r.name}</div>
                      <div className="sub mono">{r.id}</div>
                    </td>
                    <td className="small">{r.method}</td>
                    <td>
                      <div className="row" style={{ gap: 3 }}>
                        {r.grades.map((g) => (
                          <GradeChip key={g} grade={g} />
                        ))}
                      </div>
                    </td>
                    <td className="small" style={{ maxWidth: 260 }}>
                      {r.scope}
                    </td>
                    <td className="small nowrap">{r.cadence}</td>
                    <td className="small">
                      <div className="row" style={{ gap: 6 }}>
                        <Dot tone={r.terms.ok === true ? 'pos' : r.terms.ok === false ? 'neg' : 'warn'} />
                        {r.terms.ok === true ? '확인' : r.terms.ok === false ? '제한' : '미확인'}
                      </div>
                      <div className="sub">{r.terms.note}</div>
                    </td>
                    <td>
                      <Chip tone={r.status.tone}>{r.status.label}</Chip>
                      {r.last && <div className="sub mono">{dt(r.last)}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <div className="stack">
          <Panel title="자료 업로드" sub="원본은 로컬 저장소에만 보관">
            <div className="stack">
              <div className="empty" style={{ padding: 18, justifyItems: 'center', textAlign: 'center' }}>
                <Upload size={18} className="muted" />
                <div className="small">PDF · HTML · DOCX · XLSX를 끌어다 놓기</div>
                <div className="tiny muted">파일마다 SHA-256을 계산해 중복을 막습니다</div>
              </div>
              <div className="field">
                <label>수령 경로</label>
                <select className="select" disabled={!isKz} defaultValue="client">
                  <option value="client">의뢰자 제공</option>
                  <option value="public">공개 출처 직접 수집</option>
                  <option value="company">회사 제공(계약 이후)</option>
                </select>
              </div>
              <div className="field">
                <label>발행 주체 (모르면 비워 두면 자동 판정)</label>
                <input className="input" disabled={!isKz} placeholder="예: 한국거래소, KBS, 회사명" />
              </div>
              <div className="field">
                <label>비고</label>
                <textarea className="input" rows={2} disabled={!isKz} placeholder="수집 맥락, 원 URL" />
              </div>
              <div className="row small muted">
                <Lock size={13} /> 업로드 즉시 파이프라인 대기열에 들어갑니다
              </div>
            </div>
          </Panel>
          <Callout tone="warn">
            <b>이용 조건.</b> 공개 자료라도 재배포·자동 수집·AI 학습 이용은 별도 조건이 붙습니다. 파이프라인이 고지 문구를 탐지하면 학습 제외와 재배포 금지가 자동으로 걸립니다.
          </Callout>
        </div>
      </div>
      <Panel flush title="증거 등급 정책" sub="evidence-policy-v0.3 · 모든 수치와 문서에 적용">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th style={{ width: 70 }}>등급</th>
                <th>해당 출처</th>
                <th>분석에서의 사용</th>
              </tr>
            </thead>
            <tbody>
              {POLICY.map((p) => (
                <tr key={p.grade}>
                  <td>
                    <GradeChip grade={p.grade} />
                  </td>
                  <td>{p.who}</td>
                  <td className="ink2">{p.use}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}
