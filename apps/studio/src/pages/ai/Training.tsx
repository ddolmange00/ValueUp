import { kz } from '../../data'
import { DATASETS, LOSS_MOCK, TRAINING_RUNS } from '../../data/ai'
import { Lines } from '../../components/charts'
import { Callout, Chip, PageHeader, Panel } from '../../components/ui'
import { num } from '../../lib/format'

const LADDER = [
  { n: 0, t: '기준선', s: '프롬프트 + 툴 호출 + RAG, 튜닝 없음', st: '측정 준비', tone: 'accent' as const },
  { n: 1, t: '임베딩·리랭커', s: 'Recall@10, MRR · 필요할 때만 미세조정', st: '평가 세트 라벨링', tone: 'accent' as const },
  { n: 2, t: 'SFT (QLoRA)', s: '문체·툴 호출·인용 규율', st: '데이터 구축 중', tone: 'neutral' as const },
  { n: 3, t: '선호 최적화 (DPO)', s: '근거 없는 수치·과도한 확신 억제', st: '조건부', tone: 'neutral' as const },
  { n: 4, t: '지속 사전학습', s: '도메인 어휘 보강 · 비용 큼', st: '후순위', tone: 'neutral' as const },
]

export default function Training() {
  const excluded = kz.documents.filter((d) => d.routing.includes('exclude-from-training'))
  return (
    <div className="page">
      <PageHeader
        eyebrow="AI 엔진"
        title="튜닝 작업"
        desc="튜닝은 사실을 넣는 작업이 아니라 행동을 고치는 작업입니다. 앞 단계 효과를 평가 세트로 확인한 뒤에만 다음 단계로 넘어갑니다."
      />
      <Panel title="튜닝 사다리">
        <div className="grid g5">
          {LADDER.map((l) => (
            <div key={l.n} className="panel" style={{ padding: 12, display: 'grid', gap: 4, alignContent: 'start', borderColor: l.tone === 'accent' ? 'var(--accent-line)' : undefined }}>
              <div className="row between">
                <span className="mono muted">단계 {l.n}</span>
                <Chip tone={l.tone}>{l.st}</Chip>
              </div>
              <div className="strong">{l.t}</div>
              <div className="small ink2">{l.s}</div>
            </div>
          ))}
        </div>
      </Panel>
      <div className="grid g-7-5">
        <Panel flush title="데이터셋">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>내용</th>
                  <th className="num">규모</th>
                  <th>출처</th>
                  <th>상태</th>
                </tr>
              </thead>
              <tbody>
                {DATASETS.map((d) => (
                  <tr key={d.id}>
                    <td className="mono small nowrap">{d.id}</td>
                    <td>
                      <div className="strong">{d.name}</div>
                      <div className="sub">{d.note}</div>
                    </td>
                    <td className="num">{d.n}</td>
                    <td className="small">{d.source}</td>
                    <td>
                      <Chip tone={d.tone}>{d.status}</Chip>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <div className="stack">
          <Panel title="학습 데이터 제외 목록" sub="파이프라인 고지 탐지 결과에서 자동 생성">
            <div className="stack tight">
              {excluded.map((d) => (
                <div key={d.id} className="row between small">
                  <span>
                    <span className="mono">{d.id}</span> {d.publisher}
                  </span>
                  <Chip tone="neg">AI 학습 금지 고지</Chip>
                </div>
              ))}
              <div className="tiny muted">C등급 당사자 자료는 학습 문장으로 쓰지 않고 평가 문항(귀속 규칙)으로만 씁니다.</div>
            </div>
          </Panel>
          <Callout>
            <b>합성 데이터 규칙.</b> 질문은 모델로 늘리되 정답 수치는 항상 코드로 계산해 채웁니다. 다른 모델의 출력을 학습에 쓸 때는 그 모델 라이선스의 출력 사용 조건을 확인합니다.
          </Callout>
        </div>
      </div>
      <Panel flush title="학습 실행">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>ID</th>
                <th>어댑터</th>
                <th>베이스</th>
                <th>방법</th>
                <th>설정</th>
                <th>데이터</th>
                <th>상태</th>
              </tr>
            </thead>
            <tbody>
              {TRAINING_RUNS.map((r) => (
                <tr key={r.id}>
                  <td className="mono small nowrap">{r.id}</td>
                  <td className="mono small nowrap">{r.adapter}</td>
                  <td className="small">{r.base}</td>
                  <td className="small">{r.method}</td>
                  <td className="mono tiny">{r.config}</td>
                  <td className="small ink2">{r.data}</td>
                  <td>
                    <Chip tone={r.tone}>{r.status}</Chip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="grid g2">
        <Panel title="손실 곡선 화면" sub="예시 곡선 · 학습 실행 전" actions={<Chip tone="warn">예시</Chip>}>
          <Lines
            labels={LOSS_MOCK.steps.map((s) => String(s))}
            format={(v) => num(v, 2)}
            series={[
              { name: '학습 손실', values: LOSS_MOCK.train, color: 'var(--accent)', emphasis: true },
              { name: '검증 손실', values: LOSS_MOCK.val, color: 'var(--warn)', dashed: true },
            ]}
          />
        </Panel>
        <Panel title="조기 종료·승격 규칙">
          <div className="stack small">
            <div>검증 손실이 3회 연속 오르면 학습을 멈추고 가장 낮은 체크포인트를 남깁니다.</div>
            <div>체크포인트마다 평가 세트를 돌려 게이트 7개를 모두 통과한 것만 승격 후보가 됩니다.</div>
            <div>승격 시 베이스 해시, 어댑터 해시, 데이터 버전, 하이퍼파라미터, 점수를 함께 기록합니다.</div>
            <div className="divider" />
            <div className="ink2">예시 곡선처럼 검증 손실이 700 스텝 이후 다시 오르면 700 스텝 체크포인트를 씁니다.</div>
          </div>
        </Panel>
      </div>
    </div>
  )
}
