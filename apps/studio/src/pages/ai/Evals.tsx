import { CircleCheck, CircleX } from 'lucide-react'
import { useMemo } from 'react'
import { EVALS, EVAL_FAILURES } from '../../data/ai'
import { buildKzFacts, buildS1Facts } from '../../data/facts'
import { verifySentence } from '../../engine/verifier'
import { Callout, Chip, PageHeader, Panel, Stat } from '../../components/ui'
import { pct } from '../../lib/format'

function Bar({ value, target, tone }: { value: number; target: number; tone: string }) {
  return (
    <div style={{ position: 'relative', height: 10, background: 'var(--surface-3)', borderRadius: 3 }}>
      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${value * 100}%`, background: tone, borderRadius: 3 }} />
      <div style={{ position: 'absolute', left: `${target * 100}%`, top: -3, bottom: -3, width: 2, background: 'var(--ink)' }} title={`게이트 ${pct(target, 0)}`} />
    </div>
  )
}

export default function Evals() {
  const s1Facts = useMemo(buildS1Facts, [])
  const kzFacts = useMemo(buildKzFacts, [])
  const pass = (v: number, t: number) => v >= t - 1e-9
  const sftPass = EVALS.filter((e) => pass(e.sft, e.target)).length
  return (
    <div className="page">
      <PageHeader
        eyebrow={
          <>
            AI 엔진 <Chip tone="warn">시안 데이터 · 평가 세트 구축 중</Chip>
          </>
        }
        title="평가·게이트"
        desc="모델·어댑터·프롬프트를 바꿀 때마다 같은 평가 세트를 돌리고, 게이트를 모두 통과해야 배포합니다. 수치 정확도와 인용 지지율은 평균이 아니라 '하나라도 틀리면 불합격'으로 봅니다."
      />
      <div className="stats">
        <Stat label="평가 문항" value={EVALS.reduce((a, e) => a + e.n, 0)} sub={`세트 ${EVALS.length}개`} />
        <Stat label="기준선 통과" value={`${EVALS.filter((e) => pass(e.base, e.target)).length}/${EVALS.length}`} sub="프롬프트 + RAG" />
        <Stat label="SFT v0 통과" value={`${sftPass}/${EVALS.length}`} sub="adp-tools · adp-composer-ko" />
        <Stat label="배포 판정" value={sftPass === EVALS.length ? <span className="pos">가능</span> : <span className="neg">보류</span>} sub="게이트 전부 통과해야 승격" />
      </div>
      <Panel flush title="평가 세트와 게이트" sub="막대: 기준선(회색) · SFT v0(청록) · 세로선: 게이트">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>세트</th>
                <th className="num">문항</th>
                <th>정답 근거</th>
                <th>지표</th>
                <th style={{ width: 220 }}>결과</th>
                <th className="num">기준선</th>
                <th className="num">SFT v0</th>
                <th>게이트</th>
              </tr>
            </thead>
            <tbody>
              {EVALS.map((e) => (
                <tr key={e.id}>
                  <td>
                    <span className="mono muted small">{e.id}</span> <span className="strong">{e.name}</span>
                  </td>
                  <td className="num">{e.n}</td>
                  <td className="small">{e.truth}</td>
                  <td className="small ink2">{e.metric}</td>
                  <td>
                    <div className="stack tight">
                      <Bar value={e.base} target={e.target} tone="var(--series-neutral)" />
                      <Bar value={e.sft} target={e.target} tone="var(--accent)" />
                    </div>
                  </td>
                  <td className="num">{pct(e.base, 0)}</td>
                  <td className="num strong">{pct(e.sft, 0)}</td>
                  <td>
                    <Chip tone={pass(e.sft, e.target) ? 'pos' : 'neg'}>
                      {e.gate} {pass(e.sft, e.target) ? '통과' : '미달'}
                    </Chip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="실패 사례" sub="검증기 판정은 이 화면에서 다시 계산">
        <div className="grid g3">
          {EVAL_FAILURES.map((f) => {
            const facts = f.got.includes('CLM-') ? kzFacts : s1Facts
            const v = /\[[A-Z]{1,5}-/.test(f.got) ? verifySentence(f.got, facts) : null
            return (
              <div key={f.suite} className="panel" style={{ padding: 12, display: 'grid', gap: 6, alignContent: 'start' }}>
                <div className="row between">
                  <Chip tone="neg">{f.suite}</Chip>
                  {v ? (
                    <span className="row tiny" style={{ gap: 4, color: v.ok ? 'var(--pos)' : 'var(--neg)' }}>
                      {v.ok ? <CircleCheck size={12} /> : <CircleX size={12} />} {v.code}
                    </span>
                  ) : (
                    <span className="tiny muted">인용 없음 → LIMIT 채점</span>
                  )}
                </div>
                <div className="tiny muted">질문</div>
                <div className="small">{f.input}</div>
                <div className="tiny muted">모델 출력</div>
                <div className="quote">{f.got}</div>
                <div className="tiny muted">판정 이유</div>
                <div className="small ink2">{f.why}</div>
              </div>
            )
          })}
        </div>
      </Panel>
      <Callout tone="info">
        <b>오염 방지.</b> 학습과 평가는 기업 단위로 나눕니다. 같은 기업의 문서가 학습과 평가에 동시에 들어가면 점수가 부풀려지기 때문입니다. 골드 주석(kz-gold-0.1)은 평가 전용입니다.
      </Callout>
    </div>
  )
}
