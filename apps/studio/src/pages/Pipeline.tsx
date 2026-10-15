import { ChevronRight, Cpu, Server, User } from 'lucide-react'
import type { ReactNode } from 'react'
import { useShell } from '../app/context'
import { kz } from '../data'
import { STAGE_LABEL } from '../data/labels'
import { dt, ms } from '../lib/format'
import { Callout, Chip, Dot, PageHeader, Panel, Stat } from '../components/ui'

interface Node {
  key: string
  label: string
  impl: string
  where: 'cpu' | 'gpu0' | 'gpu1' | 'human'
  planned?: boolean
  note?: string
}

const LANES: { title: string; sub: string; nodes: Node[] }[] = [
  {
    title: '수집·정규화',
    sub: '24h 서버 · CPU',
    nodes: [
      { key: 'receive', label: '수신', impl: 'fs-stat', where: 'cpu' },
      { key: 'hash', label: '해시', impl: 'sha256 · 문서 ID 생성', where: 'cpu' },
      { key: 'parse', label: '파싱', impl: 'poppler pdftotext', where: 'cpu', note: 'GPU 서버에서 레이아웃 파서로 교체' },
      { key: 'clean', label: '정제', impl: '브라우저 머리글·꼬리말·반복 줄', where: 'cpu' },
      { key: 'detect_lang', label: '언어 감지', impl: '한글·라틴 비율', where: 'cpu' },
      { key: 'column_fix', label: '단 잔여 제거', impl: '본문 끝 사이드바 조각', where: 'cpu' },
    ],
  },
  {
    title: '이해·판정',
    sub: '규칙 v0 · 분류 모델로 교체 예정',
    nodes: [
      { key: 'classify', label: '분류', impl: '도메인·서명 규칙', where: 'cpu', note: '소형 인코더(M-CLS)로 교체' },
      { key: 'disclosures', label: '고지 탐지', impl: '공매도·AI 학습 금지·재배포', where: 'cpu' },
      { key: 'date', label: '일자 판정', impl: '본문 > URL > 파일 메타', where: 'cpu' },
      { key: 'entities', label: '개체 추출', impl: '사전 + 정규식', where: 'cpu', note: '토큰 분류 모델로 교체' },
      { key: 'chunk', label: '청킹', impl: '쪽 경계 고정 · 700자', where: 'cpu' },
      { key: 'grade_route', label: '등급·라우팅', impl: 'evidence-policy-v0.3', where: 'cpu' },
    ],
  },
  {
    title: '색인·추출',
    sub: 'GPU 서버 · 로컬 세션에서 가동',
    nodes: [
      { key: 'embed', label: '임베딩', impl: '한국어 임베딩(후보 비교 중)', where: 'gpu0', planned: true },
      { key: 'index', label: '색인', impl: 'pgvector + BM25', where: 'gpu0', planned: true },
      { key: 'claims', label: '주장 추출', impl: 'M-MAIN-B · 스키마 제약 출력', where: 'gpu1', planned: true, note: '현재는 골드 주석(사람)' },
      { key: 'review', label: '검수 큐', impl: '애널리스트 확인', where: 'human' },
    ],
  },
]

const WHERE: Record<Node['where'], { label: string; icon: ReactNode }> = {
  cpu: { label: 'CPU', icon: <Cpu size={12} /> },
  gpu0: { label: 'A100 서빙 창', icon: <Server size={12} /> },
  gpu1: { label: 'A100 야간 배치', icon: <Server size={12} /> },
  human: { label: '사람', icon: <User size={12} /> },
}

export default function Pipeline() {
  const { workspace } = useShell()
  const stats = Object.fromEntries(kz.run.stage_stats.map((s) => [s.stage, s]))
  const totalMs = kz.run.stage_stats.reduce((a, s) => a + s.total_ms, 0)
  const isKz = workspace.id === 'kz'
  return (
    <div className="page">
      <PageHeader
        eyebrow={<span className="mono">{workspace.code}</span>}
        title="처리 파이프라인"
        desc="문서가 들어와 주장 레지스터와 검색 인덱스에 닿기까지의 단계입니다. 단계마다 구현 버전과 소요 시간을 기록해, 같은 입력이면 같은 결과가 나오도록 합니다."
        meta={
          <>
            <span className="mono">{kz.run.id}</span>
            <span>{kz.run.pipeline_version}</span>
            <span>
              {dt(kz.run.started_at)} → {dt(kz.run.finished_at)}
            </span>
          </>
        }
      />
      {!isKz && (
        <Callout tone="info">
          <b>아래 실행 기록은 ENG-26-007의 실제 처리 결과입니다.</b> DEMO-S1은 합성 데이터라 문서 처리 단계를 거치지 않습니다.
        </Callout>
      )}
      <div className="stats">
        <Stat label="문서" value={kz.run.documents} sub={`실패 ${kz.run.failures.length}`} />
        <Stat label="청크" value={kz.run.chunks} sub={`평균 ${Math.round(kz.run.chunk_chars_mean)}자`} />
        <Stat label="CPU 단계 소요" value={ms(totalMs)} sub="문서 5건 합계" />
        <Stat label="주장" value={kz.run.claims} sub={kz.run.annotation_version} />
        <Stat label="대기 단계" value="3" sub="임베딩·색인·주장 추출(GPU)" />
      </div>
      {LANES.map((lane) => (
        <Panel key={lane.title} title={lane.title} sub={lane.sub}>
          <div className="row" style={{ alignItems: 'stretch', overflowX: 'auto', gap: 0, paddingBottom: 4 }}>
            {lane.nodes.map((n, i) => {
              const st = stats[n.key]
              const ok = st && (st.status.ok ?? 0)
              return (
                <div key={n.key} className="row" style={{ alignItems: 'stretch', gap: 0 }}>
                  <div
                    className="panel"
                    style={{
                      width: 168,
                      padding: '9px 10px',
                      display: 'grid',
                      gap: 3,
                      borderStyle: n.planned ? 'dashed' : 'solid',
                      background: n.planned ? 'var(--surface-2)' : undefined,
                    }}
                  >
                    <div className="row between">
                      <span className="strong">{STAGE_LABEL[n.key] ?? n.label}</span>
                      <span className="row tiny muted" style={{ gap: 3 }}>
                        {WHERE[n.where].icon}
                        {WHERE[n.where].label}
                      </span>
                    </div>
                    <div className="tiny muted" style={{ minHeight: 30 }}>
                      {n.impl}
                    </div>
                    {st && st.status.ok ? (
                      <div className="row between tiny">
                        <span className="row" style={{ gap: 4 }}>
                          <Dot tone="pos" /> {ok}/{kz.run.documents}
                        </span>
                        <span className="mono">
                          {ms(st.mean_ms)} · p95 {ms(st.p95_ms)}
                        </span>
                      </div>
                    ) : st && st.status.skipped ? (
                      <div className="row tiny muted" style={{ gap: 4 }}>
                        <Dot /> 건너뜀 {st.status.skipped} · 적용 {st.status.ok ?? 0}
                      </div>
                    ) : (
                      <div className="row tiny" style={{ gap: 4, color: 'var(--warn)' }}>
                        <Dot tone="warn" /> {n.where === 'human' ? '진행 중' : 'GPU 서버 연결 후 실행'}
                      </div>
                    )}
                    {n.note && <div className="tiny" style={{ color: 'var(--accent-ink)' }}>{n.note}</div>}
                  </div>
                  {i < lane.nodes.length - 1 && (
                    <div style={{ display: 'grid', placeItems: 'center', width: 20, color: 'var(--ink-4)' }}>
                      <ChevronRight size={14} />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </Panel>
      ))}
      <div className="grid g2">
        <Panel flush title="문서별 실행 기록" sub="단계 합계 시간 · 상태">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>문서</th>
                  <th className="num">쪽</th>
                  <th className="num">정제 줄</th>
                  <th className="num">CPU 시간</th>
                  <th>상태</th>
                </tr>
              </thead>
              <tbody>
                {kz.documents.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <div className="mono small">{d.id}</div>
                      <div className="sub">{(d.title_ko ?? d.title).slice(0, 34)}…</div>
                    </td>
                    <td className="num">{d.pages}</td>
                    <td className="num">{d.boilerplate_lines_removed}</td>
                    <td className="num mono">{ms(d.stages.reduce((a, s) => a + s.ms, 0))}</td>
                    <td>
                      <Chip tone="pos">CPU 단계 완료</Chip> <Chip tone="warn">GPU 대기</Chip>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="재현성·품질 규칙">
          <div className="stack small">
            {[
              ['같은 입력 → 같은 출력', '단계마다 구현 버전과 소요 시간을 기록합니다. 파일 해시와 구현 버전을 캐시 키로 써서 서버 연결 후에는 바뀐 단계만 다시 돌립니다.'],
              ['실패는 빈칸으로', '파싱·추출이 실패한 셀은 추정으로 채우지 않고 사유를 남깁니다.'],
              ['이용 조건 우선', 'AI 학습 금지 고지가 있으면 학습 데이터셋 생성 단계에서 자동으로 빠집니다.'],
              ['당사자 자료 격리', '등급 C 문서는 사실 저장소로 가는 경로가 없습니다. 주장 레지스터로만 갑니다.'],
              ['사람 검수', '모델이 뽑은 주장은 애널리스트가 승인해야 레지스터에 확정됩니다.'],
            ].map(([t, s]) => (
              <div key={t} className="stack tight">
                <span className="strong">{t}</span>
                <span className="ink2">{s}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  )
}
