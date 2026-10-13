import { ArrowLeftRight, Send } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useShell } from '../app/context'
import { docById, kz } from '../data'
import { CLAIM_KIND, CLAIM_STATUS } from '../data/labels'
import type { Claim, ClaimStatus } from '../domain/types'
import { Button, Callout, Chip, Dot, Empty, GradeChip, KV, PageHeader, Panel, SectionLabel, Stat } from '../components/ui'

const ORDER: ClaimStatus[] = ['conflicting', 'unverified', 'reserved', 'verifiable', 'pending_proceeding', 'confirmed', 'not_verifiable']

function usageRule(c: Claim): string {
  const doc = docById(c.doc_id)
  if (c.status === 'conflicting') return '리포트 사용 금지. 1차 근거로 확정한 값만 사용'
  if (c.kind === 'allegation') return "'…라고 주장한다' 형식으로만 언급, 결론 문장에 사용 금지"
  if (c.kind === 'interpretation' || c.kind === 'opinion' || c.kind === 'forecast') return '사실 판단에 사용 금지. 필요 시 발화 주체와 함께 인용'
  if (c.kind === 'position' || c.kind === 'demand') return '당사자 입장으로만 인용'
  if (doc?.grade === 'C') return "1차 근거 확인 전까지 '…에 따르면' 형식만 허용"
  if (doc?.grade === 'B') return '출처 병기 시 사용 가능, 주요 수치는 A등급으로 교차 확인'
  return '사용 가능'
}

function ConflictPanel() {
  const a = kz.claims.find((c) => c.id === 'CLM-017')
  const b = kz.claims.find((c) => c.id === 'CLM-021')
  if (!a || !b) return null
  const fx = [1350, 1400]
  const usd = 85
  return (
    <Panel title="상충 쌍 · TMC 투자 금액" sub="두 출처 모두 다른 문서를 인용 · 1차 근거 미확보" actions={<Chip tone="neg">상충</Chip>}>
      <div className="grid g2">
        {[a, b].map((c) => {
          const d = docById(c.doc_id)!
          return (
            <div key={c.id} className="panel" style={{ padding: 10, display: 'grid', gap: 6 }}>
              <div className="row between">
                <span className="mono small">{c.id}</span>
                <GradeChip grade={d.grade} />
              </div>
              <div className="strong">{c.numbers.join(' · ')}</div>
              <div className="small ink2">{c.speaker}</div>
              <div className="quote">{c.quote}</div>
            </div>
          )
        })}
      </div>
      <div className="divider" style={{ margin: '12px 0' }} />
      <div className="row wrap small" style={{ gap: 10 }}>
        <ArrowLeftRight size={14} className="muted" />
        <span>
          환산 참고: 8,500만 달러 × 원/달러 {fx[0].toLocaleString()}–{fx[1].toLocaleString()}(가정) ={' '}
          <b className="tnum">
            {Math.round((usd * fx[0]) / 100).toLocaleString()}–{Math.round((usd * fx[1]) / 100).toLocaleString()}억원
          </b>
          . 약 1,800억원과 {Math.round((1800 / ((usd * fx[1]) / 100) - 1) * 100)}–{Math.round((1800 / ((usd * fx[0]) / 100) - 1) * 100)}% 차이.
        </span>
        <GradeChip grade="D" />
      </div>
      <div className="small muted" style={{ marginTop: 6 }}>
        차이의 원인(추가 약정, 단계별 투자, 집계 기준)은 확인하지 않았습니다. 확정 전까지 어느 금액도 분석 입력으로 쓰지 않습니다.
      </div>
    </Panel>
  )
}

export default function Claims() {
  const { workspace } = useShell()
  const [params, setParams] = useSearchParams()
  const [status, setStatus] = useState<ClaimStatus | 'all'>('all')
  const docFilter = params.get('doc')
  const focus = params.get('focus')
  const [sel, setSel] = useState<string | null>(focus ?? 'CLM-004')
  const selected = kz.claims.find((c) => c.id === (focus ?? sel))

  const rows = useMemo(
    () =>
      kz.claims
        .filter((c) => (status === 'all' || c.status === status) && (!docFilter || c.doc_id === docFilter))
        .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.id.localeCompare(b.id)),
    [status, docFilter],
  )

  if (workspace.id === 's1')
    return (
      <div className="page">
        <PageHeader eyebrow={<span className="mono">{workspace.code}</span>} title="주장·근거 레지스터" desc="합성 워크스페이스에는 시연용 주장 5건만 있습니다." />
        <Empty title="실제 주장 레지스터는 ENG-26-007에 있습니다" actions={<Link className="btn primary" to="/w/kz/claims">ENG-26-007 레지스터 열기</Link>}>
          <p>업로드된 문서 5건에서 추출한 주장 {kz.claims.length}건이 사실·의혹·해석·입장으로 나뉘어 등록되어 있습니다.</p>
        </Empty>
      </div>
    )

  const count = (s: ClaimStatus) => kz.claims.filter((c) => c.status === s).length
  const speakers = Object.entries(
    kz.claims.reduce<Record<string, number>>((acc, c) => {
      const key = c.speaker.replace(/\(.+\)/, '').trim()
      acc[key] = (acc[key] ?? 0) + 1
      return acc
    }, {}),
  ).sort((a, b) => b[1] - a[1])

  return (
    <div className="page">
      <PageHeader
        eyebrow={<span className="mono">{workspace.code}</span>}
        title="주장·근거 레지스터"
        desc="문서에서 나온 주장을 발화 주체·유형·검증 상태와 함께 기록합니다. 1차 근거로 확인되기 전에는 리포트에서 사실로 쓰지 않습니다."
        meta={
          <>
            <span>{kz.run.annotation_version}</span>
            <span>주석자 analyst-gold</span>
            {docFilter && (
              <span>
                문서 필터 <span className="mono">{docFilter}</span>{' '}
                <button className="btn ghost sm" onClick={() => setParams({})}>
                  해제
                </button>
              </span>
            )}
          </>
        }
      />
      <div className="stats">
        <Stat label="등록 주장" value={kz.claims.length} sub={`문서 ${kz.documents.length}건`} />
        <Stat label="확인됨" value={count('confirmed')} sub="A등급 근거 연결" />
        <Stat label="상충" value={count('conflicting')} sub="분석 입력 금지" />
        <Stat label="검증 가능 · 수집 대기" value={count('verifiable')} sub="공시·공식 기록 존재" />
        <Stat label="판단 유보 · 절차 진행" value={count('reserved') + count('pending_proceeding')} sub="결론 보류" />
      </div>
      <ConflictPanel />
      <div className="grid g-main-side">
        <Panel
          flush
          title={
            <div className="row wrap" style={{ gap: 4 }}>
              <button className={'chip' + (status === 'all' ? ' accent' : ' outline')} onClick={() => setStatus('all')}>
                전체 {kz.claims.length}
              </button>
              {ORDER.filter((s) => count(s) > 0).map((s) => (
                <button key={s} className={'chip' + (status === s ? ' accent' : ' outline')} onClick={() => setStatus(s)}>
                  <Dot tone={CLAIM_STATUS[s].tone} /> {CLAIM_STATUS[s].label} {count(s)}
                </button>
              ))}
            </div>
          }
        >
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>주장</th>
                  <th>유형</th>
                  <th>출처</th>
                  <th>상태</th>
                  <th>가설</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => {
                  const d = docById(c.doc_id)!
                  return (
                    <tr
                      key={c.id}
                      className={'clickable' + ((focus ?? sel) === c.id ? ' selected' : '')}
                      onClick={() => {
                        setSel(c.id)
                        if (focus) setParams(docFilter ? { doc: docFilter } : {})
                      }}
                    >
                      <td className="mono small nowrap">{c.id}</td>
                      <td style={{ maxWidth: 420 }}>
                        <div>{c.text_ko}</div>
                        <div className="sub">{c.speaker}</div>
                      </td>
                      <td className="small nowrap">{CLAIM_KIND[c.kind]}</td>
                      <td className="nowrap">
                        <div className="row" style={{ gap: 4 }}>
                          <GradeChip grade={d.grade} />
                          <span className="mono small">{c.doc_id}</span>
                        </div>
                        <div className="sub">p.{c.page}</div>
                      </td>
                      <td className="nowrap">
                        <Chip tone={CLAIM_STATUS[c.status].tone}>{CLAIM_STATUS[c.status].label}</Chip>
                      </td>
                      <td className="small mono">{c.hypotheses.join(' ')}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Panel>
        <div className="stack" style={{ position: 'sticky', top: 64, alignSelf: 'start' }}>
          {selected ? (
            <Panel title={<span className="mono">{selected.id}</span>} sub={CLAIM_KIND[selected.kind]} actions={<Chip tone={CLAIM_STATUS[selected.status].tone}>{CLAIM_STATUS[selected.status].label}</Chip>}>
              <div className="stack">
                <p style={{ lineHeight: 1.65, fontWeight: 500 }}>{selected.text_ko}</p>
                {selected.quote && <div className="quote">“{selected.quote}”</div>}
                <KV
                  items={[
                    ['발화 주체', selected.speaker],
                    ['대상', selected.subject],
                    ['출처', <Link to={`/w/kz/documents`} className="accent mono">{selected.doc_id} · p.{selected.page}</Link>],
                    ['수치', selected.numbers.length ? selected.numbers.join(', ') : '—'],
                    ['상태 메모', selected.status_note],
                  ]}
                />
                <div>
                  <SectionLabel>확정에 필요한 1차 근거</SectionLabel>
                  <div className="small">{selected.primary_evidence}</div>
                </div>
                <div>
                  <SectionLabel>리포트 사용 규칙</SectionLabel>
                  <Callout tone={selected.status === 'conflicting' ? 'neg' : 'warn'}>{usageRule(selected)}</Callout>
                </div>
                {selected.related.length > 0 && (
                  <div>
                    <SectionLabel>관련 주장</SectionLabel>
                    <div className="tag-list">
                      {selected.related.map((r) => (
                        <button key={r} className="chip outline mono" onClick={() => setSel(r)}>
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {selected.hypotheses.length > 0 && (
                  <div>
                    <SectionLabel>연결된 가설</SectionLabel>
                    <div className="tag-list">
                      {selected.hypotheses.map((h) => (
                        <Link key={h} to={`/w/kz/hypotheses?focus=${h}`} className="chip accent mono">
                          {h}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
                <div className="row">
                  <Button size="sm" icon={<Send size={13} />} disabled>
                    1차 근거 수집 요청
                  </Button>
                  <span className="tiny muted">주석 {selected.annotator}</span>
                </div>
              </div>
            </Panel>
          ) : null}
          <Panel title="발화 주체별">
            <div className="stack tight">
              {speakers.map(([k, n]) => (
                <div key={k} className="row between small">
                  <span>{k}</span>
                  <span className="mono">{n}</span>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}
