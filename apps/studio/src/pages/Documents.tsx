import { ArrowUpRight, ExternalLink, Search, ShieldAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useShell } from '../app/context'
import { kz } from '../data'
import { CLAIM_KIND, CLAIM_STATUS, DOC_TYPE, LANG, PUBLISHER_TYPE, ROUTING, STAGE_LABEL } from '../data/labels'
import type { DocumentRecord, Grade } from '../domain/types'
import { bytes, date, dt, ms, num } from '../lib/format'
import { Callout, Chip, Dot, Drawer, GradeChip, KV, PageHeader, Panel, SectionLabel, Segmented, Stat } from '../components/ui'

const S1_DOCS = [
  { id: 'SYN-D01', title: 'DEMO-S1 2025 사업보고서', type: '공시', pages: 412, grade: 'SYN' as Grade, chunks: 1210, claims: 0, status: '처리 완료' },
  { id: 'SYN-D02', title: 'DEMO-S1 2024 사업보고서', type: '공시', pages: 398, grade: 'SYN' as Grade, chunks: 1164, claims: 0, status: '처리 완료' },
  { id: 'SYN-D03', title: 'DEMO-S1 2025.4Q 실적 발표', type: 'IR 자료', pages: 28, grade: 'SYN' as Grade, chunks: 61, claims: 2, status: '처리 완료' },
  { id: 'SYN-D04', title: 'DEMO-S1 지속가능경영보고서 2025', type: '지속가능경영보고서', pages: 156, grade: 'SYN' as Grade, chunks: 402, claims: 1, status: '처리 완료' },
  { id: 'SYN-D05', title: '아연 제련 마진 전망(가상 증권사)', type: '리서치 보고서', pages: 22, grade: 'SYN' as Grade, chunks: 48, claims: 2, status: '처리 완료' },
  { id: 'SYN-D06', title: 'DEMO-S1 기업가치 제고 계획', type: '공시', pages: 18, grade: 'SYN' as Grade, chunks: 37, claims: 0, status: '처리 완료' },
]

function StageBars({ doc }: { doc: DocumentRecord }) {
  const max = Math.max(...doc.stages.map((s) => s.ms), 1)
  return (
    <div className="stack tight">
      {doc.stages.map((s) => (
        <div key={s.stage} className="mini-bar" title={`${s.impl} · ${s.detail}`}>
          <div style={{ display: 'grid', gridTemplateColumns: '92px minmax(0,1fr)', gap: 8, alignItems: 'center' }}>
            <span className="small row" style={{ gap: 6 }}>
              <Dot tone={s.status === 'ok' ? 'pos' : s.status === 'pending' ? 'warn' : s.status === 'skipped' ? undefined : 'neg'} />
              {STAGE_LABEL[s.stage] ?? s.stage}
            </span>
            <div className="prog neutral" style={{ height: 8 }}>
              <i style={{ width: s.status === 'ok' ? `${Math.max(2, (s.ms / max) * 100)}%` : '0%' }} />
            </div>
          </div>
          <span className="mono tiny muted" style={{ width: 120, textAlign: 'right' }}>
            {s.status === 'ok' ? ms(s.ms) : s.status === 'pending' ? 'GPU 서버 대기' : '건너뜀'}
          </span>
        </div>
      ))}
    </div>
  )
}

function DocDrawer({ doc, onClose }: { doc: DocumentRecord | null; onClose: () => void }) {
  if (!doc) return null
  const claims = kz.claims.filter((c) => c.doc_id === doc.id)
  const total = doc.stages.reduce((a, s) => a + s.ms, 0)
  return (
    <Drawer
      open={!!doc}
      onClose={onClose}
      wide
      eyebrow={
        <>
          <span className="mono">{doc.id}</span>
          <GradeChip grade={doc.grade} />
          <Chip>{DOC_TYPE[doc.doc_type]}</Chip>
        </>
      }
      title={doc.title_ko ?? doc.title}
    >
      <div className="stack tight">
        <div className="small muted">원제: {doc.title}</div>
        {doc.summary_ko && <p style={{ lineHeight: 1.65 }}>{doc.summary_ko}</p>}
        {doc.counterpart && (
          <div className="row small">
            <Dot tone={doc.counterpart.includes('미수집') ? 'warn' : 'info'} />
            반론·상대 입장: {doc.counterpart}
          </div>
        )}
      </div>
      <div className="grid g2">
        <div>
          <SectionLabel>메타데이터</SectionLabel>
          <KV
            items={[
              ['발행 주체', <>{doc.publisher} <span className="muted">· {PUBLISHER_TYPE[doc.publisher_type]}</span></>],
              ['게시일', <>{date(doc.published_at)} <span className="muted">· {doc.published_at_source}</span></>],
              ['수집 시각', doc.retrieved_at ? dt(doc.retrieved_at) : '파일 메타데이터 없음'],
              ['언어', LANG[doc.lang] ?? doc.lang],
              ['분량', `${doc.pages}쪽 · ${bytes(doc.bytes)} · ${num(doc.chars)}자`],
              ['원문 위치', doc.source_url ? <a href={doc.source_url} target="_blank" rel="noreferrer" className="accent row" style={{ gap: 4 }}>{new URL(doc.source_url).host} <ExternalLink size={12} /></a> : '문서 내 표기 없음'],
              ['SHA-256', <span className="mono tiny wrap-anywhere">{doc.sha256}</span>],
            ]}
          />
        </div>
        <div className="stack">
          <div>
            <SectionLabel>등급 판정</SectionLabel>
            <div className="row" style={{ marginBottom: 6 }}>
              <GradeChip grade={doc.grade} />
              <span className="small">evidence-policy-v0.3</span>
            </div>
            <ul style={{ paddingLeft: 16, display: 'grid', gap: 2 }} className="small ink2">
              {doc.grade_reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
          <div>
            <SectionLabel>라우팅</SectionLabel>
            <div className="tag-list">
              {doc.routing.map((r) => (
                <Chip key={r} tone={ROUTING[r]?.tone}>
                  {ROUTING[r]?.label ?? r}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      </div>
      {doc.disclosures.length > 0 && (
        <div>
          <SectionLabel>
            <ShieldAlert size={13} /> 탐지된 고지·이용 조건 {doc.disclosures.length}건
          </SectionLabel>
          <div className="stack tight">
            {doc.disclosures.map((d) => (
              <div key={d.kind} className="panel" style={{ padding: 10, display: 'grid', gap: 4 }}>
                <div className="row between">
                  <span className="strong small">{d.label}</span>
                  <span className="mono tiny muted">p.{d.page}</span>
                </div>
                <div className="quote">{d.evidence}</div>
                <div className="tiny" style={{ color: 'var(--accent-ink)' }}>
                  → {d.effect}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <div>
        <SectionLabel right={<span className="mono tiny">합계 {ms(total)} · {doc.chunks} chunks</span>}>처리 단계</SectionLabel>
        <StageBars doc={doc} />
      </div>
      <div>
        <SectionLabel>개체</SectionLabel>
        <div className="tag-list">
          {doc.entities.map((e) => (
            <Chip key={e.kind + e.value} outline>
              <span className="muted tiny">{e.kind}</span> {e.value} <span className="mono tiny muted">×{e.count}</span>
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <SectionLabel right={<Link to={`/w/kz/claims?doc=${doc.id}`} className="accent small row" style={{ gap: 3 }}>레지스터에서 보기 <ArrowUpRight size={12} /></Link>}>추출된 주장 {claims.length}건</SectionLabel>
        <div className="stack tight">
          {claims.map((c) => (
            <Link key={c.id} to={`/w/kz/claims?focus=${c.id}`} className="list-item panel" style={{ gridTemplateColumns: 'auto minmax(0,1fr) auto', padding: '8px 10px' }}>
              <span className="mono tiny muted">{c.id}</span>
              <span className="small">{c.text_ko}</span>
              <span className="row" style={{ gap: 4 }}>
                <Chip>{CLAIM_KIND[c.kind]}</Chip>
                <Chip tone={CLAIM_STATUS[c.status].tone}>{CLAIM_STATUS[c.status].label}</Chip>
              </span>
            </Link>
          ))}
        </div>
      </div>
      <Callout>
        원문 파일은 로컬 저장소에만 있습니다. 화면에는 메타데이터, 짧은 인용, 요지만 표시합니다.
      </Callout>
    </Drawer>
  )
}

export default function Documents() {
  const { workspace } = useShell()
  const [grade, setGrade] = useState<'all' | Grade>('all')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<DocumentRecord | null>(null)
  const docs = useMemo(
    () =>
      kz.documents.filter(
        (d) => (grade === 'all' || d.grade === grade) && (!q || (d.title + (d.title_ko ?? '') + d.publisher).toLowerCase().includes(q.toLowerCase())),
      ),
    [grade, q],
  )

  if (workspace.id === 's1')
    return (
      <div className="page">
        <PageHeader eyebrow={<><span className="mono">{workspace.code}</span><GradeChip grade="SYN" /></>} title="문서 라이브러리" desc="합성 문서 목록입니다. 실제 문서 처리 결과는 ENG-26-007 워크스페이스에서 확인할 수 있습니다." />
        <Panel flush>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>문서</th>
                  <th>유형</th>
                  <th className="num">쪽</th>
                  <th>등급</th>
                  <th className="num">청크</th>
                  <th className="num">주장</th>
                  <th>상태</th>
                </tr>
              </thead>
              <tbody>
                {S1_DOCS.map((d) => (
                  <tr key={d.id}>
                    <td className="mono small nowrap">{d.id}</td>
                    <td className="strong">{d.title}</td>
                    <td className="small">{d.type}</td>
                    <td className="num">{d.pages}</td>
                    <td>
                      <GradeChip grade={d.grade} />
                    </td>
                    <td className="num">{num(d.chunks)}</td>
                    <td className="num">{d.claims}</td>
                    <td>
                      <Chip tone="pos">{d.status}</Chip>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Link to="/w/kz/documents" className="btn" style={{ justifySelf: 'start' }}>
          실제 문서 처리 결과 보기 <ArrowUpRight size={13} />
        </Link>
      </div>
    )

  const cCount = kz.documents.filter((d) => d.grade === 'C').length
  return (
    <div className="page">
      <PageHeader
        eyebrow={<span className="mono">{workspace.code}</span>}
        title="문서 라이브러리"
        desc="수집한 모든 문서의 발행 주체, 등급, 이용 조건, 처리 결과입니다. 등급 C 문서의 수치는 사실로 쓰지 않고 주장 레지스터로만 들어갑니다."
        meta={
          <>
            <span className="mono">{kz.run.id}</span>
            <span>{kz.run.pipeline_version}</span>
            <span>처리 {dt(kz.run.finished_at)}</span>
          </>
        }
      />
      <div className="stats">
        <Stat label="문서" value={kz.documents.length} sub={`${kz.documents.reduce((a, d) => a + d.pages, 0)}쪽`} />
        <Stat label="등급 C 비중" value={`${cCount}/${kz.documents.length}`} sub="분쟁 당사자·옹호 단체·공매도 리서치" />
        <Stat label="이용 조건 고지" value={kz.documents.filter((d) => d.disclosures.some((x) => x.kind !== 'forward_looking')).length} sub={`학습 제외 ${kz.documents.filter((d) => d.routing.includes('exclude-from-training')).length}건`} />
        <Stat label="청크" value={kz.run.chunks} sub={`평균 ${Math.round(kz.run.chunk_chars_mean)}자 · 임베딩 대기`} />
        <Stat label="추출 주장" value={kz.claims.length} sub="골드 주석 kz-gold-0.1" />
      </div>
      <Panel
        flush
        title={
          <div className="row wrap" style={{ gap: 10 }}>
            <Segmented
              value={grade}
              onChange={setGrade}
              options={[
                { id: 'all', label: '전체' },
                { id: 'A', label: 'A' },
                { id: 'B', label: 'B' },
                { id: 'C', label: 'C' },
              ]}
            />
            <label className="search" style={{ minWidth: 240, background: 'var(--surface)' }}>
              <Search size={14} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="제목·발행 주체" style={{ border: 0, outline: 0, background: 'transparent', width: '100%' }} />
            </label>
          </div>
        }
        footer={<>행을 누르면 처리 단계, 고지, 추출 주장을 볼 수 있습니다.</>}
      >
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>문서</th>
                <th>발행 주체</th>
                <th>게시일</th>
                <th>등급</th>
                <th>고지·조건</th>
                <th>라우팅</th>
                <th className="num">쪽</th>
                <th className="num">청크</th>
                <th className="num">주장</th>
                <th>처리</th>
              </tr>
            </thead>
            <tbody>
              {docs.map((d) => {
                const done = d.stages.filter((s) => s.status === 'ok' || s.status === 'skipped').length
                return (
                  <tr key={d.id} className="clickable" onClick={() => setOpen(d)}>
                    <td style={{ maxWidth: 380 }}>
                      <div className="strong">{d.title_ko ?? d.title}</div>
                      <div className="sub">
                        <span className="mono">{d.id}</span> · {DOC_TYPE[d.doc_type]} · {LANG[d.lang]}
                      </div>
                    </td>
                    <td>
                      <div>{d.publisher}</div>
                      <div className="sub">{PUBLISHER_TYPE[d.publisher_type]}</div>
                    </td>
                    <td className="nowrap">
                      <div className="mono small">{date(d.published_at)}</div>
                      <div className="sub">{d.published_at_source.replace('(추정)', '')}</div>
                    </td>
                    <td>
                      <GradeChip grade={d.grade} />
                    </td>
                    <td>
                      <div className="tag-list">
                        {d.disclosures
                          .filter((x) => ['short_position', 'ai_training_prohibited', 'republication_prohibited', 'opinion_not_fact'].includes(x.kind))
                          .map((x) => (
                            <Chip key={x.kind} tone={x.kind === 'short_position' || x.kind === 'ai_training_prohibited' ? 'neg' : 'neutral'}>
                              {x.label.replace(' 고지', '').replace('발행자 ', '')}
                            </Chip>
                          ))}
                        {d.disclosures.length === 0 && <span className="muted small">없음</span>}
                      </div>
                    </td>
                    <td>
                      <div className="tag-list">
                        {d.routing.map((r) => (
                          <Chip key={r} tone={ROUTING[r]?.tone}>
                            {ROUTING[r]?.label}
                          </Chip>
                        ))}
                      </div>
                    </td>
                    <td className="num">{d.pages}</td>
                    <td className="num">{d.chunks}</td>
                    <td className="num">{d.claims}</td>
                    <td className="nowrap">
                      <span className="row small" style={{ gap: 6 }}>
                        <Dot tone="pos" />
                        {done}/{d.stages.length}
                      </span>
                      <div className="sub">임베딩·색인 대기</div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Panel>
      <DocDrawer doc={open} onClose={() => setOpen(null)} />
    </div>
  )
}
