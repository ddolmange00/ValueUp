import { GPU_LABEL, LICENSE_NOTES, MODELS } from '../../data/ai'
import { Callout, Chip, PageHeader, Panel } from '../../components/ui'

const STATUS_TONE = { '평가 중': 'info', '라이선스 검토': 'warn', 대기: 'neutral', 확정: 'pos' } as const
const LIC_TONE = { '확인 필요': 'warn', 조건부: 'info', '제외 검토': 'neg' } as const

function GpuBudget({ gpu }: { gpu: 'GPU0' | 'GPU1' }) {
  const ms = MODELS.filter((m) => m.gpu === gpu)
  const kv = gpu === 'GPU0' ? 24 : 0
  const train = gpu === 'GPU1' ? 32 : 0
  const used = gpu === 'GPU1' ? Math.max(ms.reduce((a, m) => a + m.vram, 0), train) : ms.reduce((a, m) => a + m.vram, 0) + kv
  const parts = [
    ...ms.map((m, i) => ({ label: m.id, gb: m.vram, tone: ['var(--accent)', 'var(--series-2)', 'var(--series-4)', 'var(--series-3)'][i % 4] })),
    ...(kv ? [{ label: 'KV 캐시', gb: kv, tone: 'var(--series-neutral)' }] : []),
    ...(train ? [{ label: '주말 QLoRA 학습(단독)', gb: train, tone: 'var(--warn)' }] : []),
  ]
  return (
    <div className="stack tight">
      <div className="row between small">
        <span className="strong">{GPU_LABEL[gpu]}</span>
        <span className="mono">
          {used.toFixed(1)} / 80 GB
        </span>
      </div>
      <div style={{ display: 'flex', height: 18, borderRadius: 4, overflow: 'hidden', background: 'var(--surface-3)' }}>
        {parts.map((p) => (
          <div key={p.label} style={{ width: `${(p.gb / 80) * 100}%`, background: p.tone }} title={`${p.label} ${p.gb}GB`} />
        ))}
      </div>
      <div className="chart-legend">
        {parts.map((p) => (
          <span key={p.label}>
            <i style={{ background: p.tone }} />
            {p.label} {p.gb}GB
          </span>
        ))}
      </div>
    </div>
  )
}

export default function Models() {
  return (
    <div className="page">
      <PageHeader
        eyebrow="AI 엔진"
        title="모델 레지스트리"
        desc="역할별 모델 후보와 배치 위치입니다. 라이선스 검토를 통과한 모델만 평가 세트에 들어가고, 같은 평가 세트에서 이긴 후보를 확정합니다."
        meta={
          <>
            <span>선정 순서: 라이선스 → 한국어·툴 호출 평가 → 지연·메모리</span>
          </>
        }
      />
      <Panel flush title="역할별 후보">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>ID</th>
                <th>역할</th>
                <th>후보</th>
                <th>규모 · 정밀도</th>
                <th className="num">VRAM</th>
                <th>배치</th>
                <th>상태</th>
                <th>메모</th>
              </tr>
            </thead>
            <tbody>
              {MODELS.map((m) => (
                <tr key={m.id}>
                  <td className="mono small nowrap">{m.id}</td>
                  <td className="strong">{m.role}</td>
                  <td className="small">{m.candidate}</td>
                  <td className="small nowrap">
                    {m.size} · {m.quant}
                  </td>
                  <td className="num">{m.vram}GB</td>
                  <td>
                    <Chip tone={m.gpu === 'GPU0' ? 'accent' : 'neutral'}>{GPU_LABEL[m.gpu]}</Chip>
                  </td>
                  <td>
                    <Chip tone={STATUS_TONE[m.status]}>{m.status}</Chip>
                  </td>
                  <td className="small ink2" style={{ maxWidth: 300 }}>
                    {m.note}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="grid g2">
        <Panel title="A100 80GB 1장 · 메모리 배분 (계획)" sub="한 장을 시간으로 나눈다: 주간 서빙 창 / 야간 배치 창(추출·평가 순차) / 주말 학습 창(단독) · 실측 후 조정">
          <div className="stack">
            <GpuBudget gpu="GPU0" />
            <GpuBudget gpu="GPU1" />
          </div>
        </Panel>
        <Panel flush title="라이선스 검토 메모" sub="공개 자료 기준 · 원문과 법무 확인 전">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>모델 계열</th>
                  <th>판단</th>
                  <th>메모</th>
                </tr>
              </thead>
              <tbody>
                {LICENSE_NOTES.map((l) => (
                  <tr key={l.family}>
                    <td className="strong">{l.family}</td>
                    <td>
                      <Chip tone={LIC_TONE[l.status]}>{l.status}</Chip>
                    </td>
                    <td className="small ink2">{l.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      <div className="grid g3">
        <Panel title="어댑터">
          <div className="stack small">
            {[
              ['adp-tools v0', '툴 호출 JSON·함수 선택', '학습 전'],
              ['adp-composer-ko v0', '보고서 문체·인용 규율', '학습 전'],
              ['adp-cite v0 (DPO)', '근거 없는 수치 억제', '조건부'],
            ].map(([a, b, c]) => (
              <div key={a} className="row between">
                <span>
                  <span className="mono">{a}</span> <span className="muted">· {b}</span>
                </span>
                <Chip>{c}</Chip>
              </div>
            ))}
            <div className="tiny muted">vLLM 다중 LoRA 서빙으로 베이스 하나에 어댑터를 요청별로 붙입니다.</div>
          </div>
        </Panel>
        <Callout tone="info">
          <b>왜 로컬 모델인가.</b> 계약 이후 들어올 고객 비공개 문서는 외부 API로 보내지 않습니다. 검색 인덱스와 어댑터도 워크스페이스별로 분리합니다.
        </Callout>
        <Callout>
          <b>교체 가능성.</b> 모델은 어댑터·프롬프트·평가 세트와 함께 버전으로 묶습니다. 더 나은 베이스가 나오면 같은 평가 세트를 다시 돌려 게이트를 통과할 때만 교체합니다.
        </Callout>
      </div>
    </div>
  )
}
