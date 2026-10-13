import { CircleCheck, CircleX } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TRACES, type Span } from '../../data/ai'
import { buildKzFacts, buildS1Facts } from '../../data/facts'
import { verifySentence } from '../../engine/verifier'
import { Callout, Chip, KV, PageHeader, Panel, SectionLabel, Stat } from '../../components/ui'
import { dt, ms, num } from '../../lib/format'

const STATUS_TONE: Record<Span['status'], 'pos' | 'warn' | 'neg'> = { ok: 'pos', retry: 'warn', blocked: 'neg' }
const STATUS_LABEL: Record<Span['status'], string> = { ok: '정상', retry: '재작성 필요', blocked: '차단' }

export default function Traces() {
  const [params, setParams] = useSearchParams()
  const id = params.get('id') ?? TRACES[0].id
  const trace = TRACES.find((t) => t.id === id) ?? TRACES[0]
  const [spanId, setSpanId] = useState<string>('g')
  const span = trace.spans.find((s) => s.id === spanId) ?? trace.spans[0]
  const facts = useMemo(() => (trace.workspace === 's1' ? buildS1Facts() : buildKzFacts()), [trace.workspace])
  const sentences = (span.payload ?? '')
    .split('\n')
    .map((l) => l.replace(/←.*$/, '').trim())
    .filter((l) => /\[[A-Z]{1,5}-/.test(l))
  return (
    <div className="page">
      <PageHeader
        eyebrow={
          <>
            AI 엔진 <Chip tone="warn">시안 데이터 · 로컬 모델 연결 전</Chip>
          </>
        }
        title="실행 추적"
        desc="한 번의 질의가 거친 단계, 걸린 시간, 툴 입출력, 검증 결과를 그대로 기록합니다. 검증 판정은 이 화면에서 검증기 규칙으로 다시 계산합니다."
      />
      <Panel flush title="최근 추적">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>추적 ID</th>
                <th>질문</th>
                <th>워크스페이스</th>
                <th className="num">총 시간</th>
                <th className="num">토큰 입/출</th>
                <th>검증</th>
                <th>시각</th>
              </tr>
            </thead>
            <tbody>
              {TRACES.map((t) => (
                <tr key={t.id} className={'clickable' + (t.id === trace.id ? ' selected' : '')} onClick={() => setParams({ id: t.id })}>
                  <td className="mono small nowrap">{t.id}</td>
                  <td>{t.question}</td>
                  <td className="mono small">{t.workspace === 'kz' ? 'ENG-26-007' : 'DEMO-S1'}</td>
                  <td className="num">{ms(t.total)}</td>
                  <td className="num">
                    {num(t.tokensIn)} / {num(t.tokensOut)}
                  </td>
                  <td className="small">{t.verdict}</td>
                  <td className="mono small">{dt(t.at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="stats">
        <Stat label="총 시간" value={ms(trace.total)} />
        <Stat label="단계" value={trace.spans.length} sub={`재작성 ${trace.spans.filter((s) => s.status !== 'ok').length ? 1 : 0}회`} />
        <Stat label="토큰" value={`${num(trace.tokensIn)} / ${num(trace.tokensOut)}`} sub="입력 / 출력" />
        <Stat label="모델 구성" value={<span style={{ fontSize: 13 }}>{trace.model}</span>} />
      </div>
      <div className="grid g-7-5">
        <Panel title="단계 타임라인" sub={trace.question}>
          <div className="stack tight">
            {trace.spans.map((s) => (
              <button
                key={s.id}
                onClick={() => setSpanId(s.id)}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '180px minmax(0,1fr) 64px',
                  gap: 10,
                  alignItems: 'center',
                  background: s.id === span.id ? 'var(--accent-soft)' : 'transparent',
                  border: 0,
                  borderRadius: 4,
                  padding: '4px 6px',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <span className="small" style={{ paddingLeft: s.depth * 14 }}>
                  <span className="mono tiny muted">{s.stage}</span> {s.name}
                </span>
                <span style={{ position: 'relative', height: 12 }}>
                  <span style={{ position: 'absolute', inset: '5px 0', background: 'var(--surface-3)', borderRadius: 2 }} />
                  <span
                    style={{
                      position: 'absolute',
                      top: 1,
                      height: 10,
                      left: `${(s.start / trace.total) * 100}%`,
                      width: `${Math.max(0.6, (s.dur / trace.total) * 100)}%`,
                      background: s.status === 'ok' ? 'var(--accent)' : s.status === 'retry' ? 'var(--warn)' : 'var(--neg)',
                      borderRadius: 2,
                    }}
                  />
                </span>
                <span className="mono tiny muted" style={{ textAlign: 'right' }}>
                  {ms(s.dur)}
                </span>
              </button>
            ))}
          </div>
        </Panel>
        <Panel title={`${span.stage} ${span.name}`} actions={<Chip tone={STATUS_TONE[span.status]}>{STATUS_LABEL[span.status]}</Chip>}>
          <div className="stack">
            <KV
              items={[
                ['시작', `+${ms(span.start)}`],
                ['소요', ms(span.dur)],
                ['내용', span.detail],
              ]}
            />
            {span.payload && (
              <div>
                <SectionLabel>입출력</SectionLabel>
                <pre className="code" style={{ whiteSpace: 'pre-wrap' }}>
                  {span.payload}
                </pre>
              </div>
            )}
            {sentences.length > 0 && (
              <div>
                <SectionLabel>검증기 재계산</SectionLabel>
                <div className="stack tight">
                  {sentences.map((s) => {
                    const v = verifySentence(s, facts)
                    return (
                      <div key={s} className="row small" style={{ alignItems: 'flex-start' }}>
                        {v.ok ? <CircleCheck size={13} color="var(--pos)" style={{ marginTop: 3 }} /> : <CircleX size={13} color="var(--neg)" style={{ marginTop: 3 }} />}
                        <span>
                          <span className="mono tiny">{v.code}</span> <span className="ink2">{v.ok ? `수치 ${v.mentions.length}개 일치` : v.details[0]}</span>
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </Panel>
      </div>
      <Callout>
        추적은 질의 원문, 검색 결과 집합의 해시, 모델·어댑터·프롬프트 버전, 툴 입출력, 검증 판정을 함께 남깁니다. 같은 입력으로 같은 답이 나오는지 재현할 때 이 기록을 씁니다.
      </Callout>
    </div>
  )
}
