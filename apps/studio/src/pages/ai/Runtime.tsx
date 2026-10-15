import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { RUNTIME, type RuntimeStage, GPU_LABEL } from '../../data/ai'
import { useWidth } from '../../components/charts/scale'
import { Callout, Chip, PageHeader, Panel } from '../../components/ui'
import { ms } from '../../lib/format'

const LANES: { key: RuntimeStage['where']; label: string }[] = [
  { key: 'CPU', label: '24h 서버 · CPU' },
  { key: 'GPU0', label: 'A100 · 서빙 창' },
]

function LaneDiagram() {
  const [ref, w] = useWidth<HTMLDivElement>()
  const width = Math.max(w, 1080)
  const laneH = 92
  const top = 26
  const height = top + LANES.length * laneH + 46
  const colW = (width - 130) / RUNTIME.length
  const boxW = Math.min(104, colW - 12)
  const x = (i: number) => 130 + i * colW + (colW - boxW) / 2
  const laneIdx = (s: RuntimeStage) => Math.max(0, LANES.findIndex((l) => l.key === s.where))
  const y = (s: RuntimeStage) => top + laneIdx(s) * laneH + 20
  const i6 = RUNTIME.findIndex((s) => s.id === 'S6')
  const i7 = RUNTIME.findIndex((s) => s.id === 'S7')
  return (
    <div ref={ref} style={{ overflowX: 'auto' }}>
      {w > 0 && (
        <svg width={width} height={height} className="chart" role="img" aria-label="런타임 단계 흐름">
          <defs>
            <marker id="arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0 0 L8 4 L0 8 z" fill="var(--ink-4)" />
            </marker>
            <marker id="arr-neg" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0 0 L8 4 L0 8 z" fill="var(--neg)" />
            </marker>
          </defs>
          {LANES.map((l, i) => (
            <g key={l.key}>
              <rect x={0} y={top + i * laneH} width={width} height={laneH} fill={i % 2 ? 'var(--surface-2)' : 'var(--surface)'} />
              <text x={12} y={top + i * laneH + laneH / 2 + 4} style={{ fontWeight: 600, fill: 'var(--ink-2)' }}>
                {l.label}
              </text>
            </g>
          ))}
          {RUNTIME.slice(0, -1).map((s, i) => {
            const n = RUNTIME[i + 1]
            const x1 = x(i) + boxW
            const y1 = y(s) + 22
            const x2 = x(i + 1)
            const y2 = y(n) + 22
            const mx = (x1 + x2) / 2
            return <path key={s.id} d={`M${x1} ${y1} C${mx} ${y1}, ${mx} ${y2}, ${x2 - 2} ${y2}`} fill="none" stroke="var(--ink-4)" strokeWidth={1.2} markerEnd="url(#arr)" />
          })}
          {i6 >= 0 && i7 >= 0 && (
            <g>
              <path
                d={`M${x(i7) + boxW / 2} ${y(RUNTIME[i7]) + 46} C${x(i7) + boxW / 2} ${height - 6}, ${x(i6) + boxW / 2} ${height - 6}, ${x(i6) + boxW / 2} ${y(RUNTIME[i6]) + 48}`}
                fill="none"
                stroke="var(--neg)"
                strokeWidth={1.3}
                strokeDasharray="4 3"
                markerEnd="url(#arr-neg)"
              />
              <text x={(x(i6) + x(i7)) / 2 + boxW / 2} y={height - 10} textAnchor="middle" style={{ fill: 'var(--neg)', fontSize: 10.5 }}>
                실패 문장만 재작성 · 최대 2회
              </text>
            </g>
          )}
          {RUNTIME.map((s, i) => (
            <g key={s.id}>
              <rect x={x(i)} y={y(s)} width={boxW} height={46} rx={6} fill={s.id === 'S7' ? 'var(--accent-soft)' : 'var(--surface)'} stroke={s.id === 'S7' ? 'var(--accent)' : 'var(--line-strong)'} />
              <text x={x(i) + 8} y={y(s) + 17} className="tnum" style={{ fontSize: 10, fill: 'var(--ink-4)' }}>
                {s.id}
              </text>
              <text x={x(i) + 8} y={y(s) + 34} style={{ fontSize: 11.5, fontWeight: 600, fill: 'var(--ink)' }}>
                {s.name}
              </text>
              <title>{s.role}</title>
            </g>
          ))}
        </svg>
      )}
    </div>
  )
}

export default function Runtime() {
  const p50 = RUNTIME.reduce((a, s) => a + s.budgetMs[0], 0)
  const p95 = RUNTIME.reduce((a, s) => a + s.budgetMs[1], 0)
  const max = Math.max(...RUNTIME.map((s) => s.budgetMs[1]))
  return (
    <div className="page">
      <PageHeader
        eyebrow="AI 엔진"
        title="LLM 작동 원리"
        desc="질문 하나가 답이 되기까지의 10단계입니다. 숫자는 계산 엔진만 만들고, 언어 모델은 계획·검색·작성을 맡으며, 모든 문장은 검증기를 통과해야 사용자에게 갑니다."
        meta={
          <>
            <span>prompt v0.3</span>
            <span>verifier-0.2.0</span>
            <span>
              지연 예산 p50 {ms(p50)} · p95 {ms(p95)}
            </span>
          </>
        }
        actions={
          <Link to="/ai/traces" className="btn">
            실제 추적 보기 <ArrowRight size={13} />
          </Link>
        }
      />
      <div className="grid g4">
        {[
          ['숫자는 엔진에서만', '모델은 숫자를 계산하거나 기억하지 않는다. 계산 엔진의 실행 ID가 붙은 값만 문장에 들어간다.'],
          ['사실은 검색, 행동은 튜닝', '재무·공시 사실은 검색으로 공급한다. 튜닝은 문체·툴 호출·인용 습관에만 쓴다.'],
          ['문장마다 근거', '수치나 사실이 있는 문장은 근거 ID가 붙어야 하고, 검증기가 값을 대조한다.'],
          ["막히면 '확인 불가'", '근거가 없으면 추정하지 않는다. 무엇이 있어야 답할 수 있는지를 대신 적는다.'],
        ].map(([t, s]) => (
          <div key={t} className="panel" style={{ padding: 14, display: 'grid', gap: 4 }}>
            <div className="strong">{t}</div>
            <div className="small ink2">{s}</div>
          </div>
        ))}
      </div>
      <Panel title="단계 흐름" sub="노드에 마우스를 올리면 역할이 보입니다 · 검증 실패 시 해당 문장만 작성 단계로 되돌아갑니다">
        <LaneDiagram />
      </Panel>
      <Panel flush title="단계 명세">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>단계</th>
                <th>역할</th>
                <th>입력 → 출력</th>
                <th>구현 · 위치</th>
                <th style={{ width: 170 }}>지연 예산 p50 / p95</th>
                <th>실패 시</th>
              </tr>
            </thead>
            <tbody>
              {RUNTIME.map((s) => (
                <tr key={s.id}>
                  <td className="nowrap">
                    <span className="mono muted small">{s.id}</span> <span className="strong">{s.name}</span>
                  </td>
                  <td className="small" style={{ maxWidth: 300 }}>
                    {s.role}
                  </td>
                  <td className="small ink2">{s.io}</td>
                  <td className="small">
                    <div>{s.impl}</div>
                    <Chip tone={s.where === 'GPU0' ? 'accent' : 'neutral'}>{GPU_LABEL[s.where] ?? s.where}</Chip>
                  </td>
                  <td>
                    <div style={{ position: 'relative', height: 8, background: 'var(--surface-3)', borderRadius: 4 }}>
                      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.max(1.5, (Math.log10(s.budgetMs[1] + 1) / Math.log10(max + 1)) * 100)}%`, background: 'var(--accent-line)', borderRadius: 4 }} />
                      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.max(1.5, (Math.log10(s.budgetMs[0] + 1) / Math.log10(max + 1)) * 100)}%`, background: 'var(--accent)', borderRadius: 4 }} />
                    </div>
                    <div className="mono tiny muted" style={{ marginTop: 3 }}>
                      {ms(s.budgetMs[0])} / {ms(s.budgetMs[1])}
                    </div>
                  </td>
                  <td className="small ink2" style={{ maxWidth: 260 }}>
                    {s.onFail}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="grid g2">
        <Panel flush title="무엇을 어디에 맡기는가">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>내용</th>
                  <th>담당</th>
                  <th>이유</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['재무 수치·공시 내용', '검색(RAG) + 정형 DB', '바뀌는 사실이고 출처를 추적해야 한다'],
                  ['계산·시뮬레이션', '계산 엔진(Python)', '재현 가능해야 하고 단위 테스트가 가능하다'],
                  ['문체·보고서 구조', 'LoRA 어댑터', '형식은 학습으로 안정된다'],
                  ['툴 호출 형식', 'LoRA 어댑터 + 스키마 제약', 'JSON 유효성을 높인다'],
                  ['정책(권유 금지 등)', '규칙 + 분류기', '모델 판단에 맡기지 않는다'],
                  ['최종 승인', '사람(컨설턴트)', '리포트 서명 책임'],
                ].map(([a, b, c]) => (
                  <tr key={a}>
                    <td className="strong small">{a}</td>
                    <td className="small">{b}</td>
                    <td className="small ink2">{c}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Callout tone="info">
          <b>검색 설계.</b> 문서를 쪽 경계와 문단 단위로 나눈 청크(평균 약 550자)를 BM25와 임베딩으로 각각 찾고, 상위 40개를 리랭커로 8개까지 줄입니다. 워크스페이스·등급·기간 필터는 검색 전에 걸려 다른 고객의 자료가 섞일 수
          없습니다. 사실 질문에는 B등급 이상만 근거로 쓰고, C등급은 주장으로만 인용합니다.
        </Callout>
      </div>
    </div>
  )
}
