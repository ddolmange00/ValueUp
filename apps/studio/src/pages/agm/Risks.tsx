import { useNavigate } from 'react-router-dom'
import { agmActions, agmData, useAgm } from '../../app/agmStore'
import { agmPack } from '../../data/agm'
import { applyOps, transferOf, value } from '../../engine/rim'
import { Button, Callout, Panel, SectionLabel } from '../../components/ui'
import { eok } from '../../lib/format'
import { AgmPage, man, tone, wonS } from './shared'
import { guaranteePerShare } from './Tree'

const NF = new Intl.NumberFormat('ko-KR')

export default function AgmRisks() {
  const { state } = useAgm()
  const nav = useNavigate()
  const base = value(state, agmData).perShare
  const rows = agmPack.risks.map((rk) => {
    const a = applyOps(state, rk.ops, agmData)
    const m = applyOps(state, rk.mitOps, agmData)
    return { rk, a, m, dv: value(a, agmData).perShare - base, dm: value(m, agmData).perShare - base, ta: transferOf(state, a, agmData) / 1e8 }
  })
  const MAX = Math.max(1, ...rows.map((r) => Math.abs(r.dv)))
  const g = guaranteePerShare()

  return (
    <AgmPage
      title="리스크 대장"
      desc="밸류업 엔진에서 정한 시나리오 위에 가치 훼손 위험을 하나씩 얹었을 때 주당가치가 얼마나 줄어드는지, 계획안의 막는 장치가 있으면 얼마로 줄어드는지 비교합니다. 막는 장치가 곧 주총에서 약속할 정관·이사회 규정입니다."
    >
      <Panel title="위험 발생 vs 막는 장치 적용" sub="주당 내재가치 변화 · 빨강 위험 발생 · 청록 장치 적용">
        <div className="stack" style={{ gap: 10 }}>
          {rows.map((r) => (
            <div key={r.rk.id} className="grid" style={{ gridTemplateColumns: 'minmax(120px, 190px) minmax(0,1fr)', gap: 10, alignItems: 'center' }}>
              <div className="small strong">{r.rk.name}</div>
              <div className="stack" style={{ gap: 3 }}>
                {[
                  [r.dv, 'var(--neg)'],
                  [r.dm, 'var(--accent)'],
                ].map(([v, c], i) => {
                  const w = (Math.abs(v as number) / MAX) * 80
                  return (
                    <div key={i} className="agm-bar" style={{ height: 16 }}>
                      <div className="b" style={{ left: `${(v as number) < 0 ? 85 - w : 85}%`, width: `${Math.max(w, 0.3)}%`, background: c as string, top: 2 }} />
                      <span className="v" style={{ right: `${16 + w}%`, top: 0 }}>
                        {man(v as number)}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </Panel>
      <Panel flush title="시나리오별 내용과 막는 장치">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>위험</th>
                <th>엔진에 반영한 내용</th>
                <th className="num">위험 발생 시</th>
                <th className="num">장치 적용 시</th>
                <th className="num">시장가 기준 가치 이전</th>
                <th>막는 장치 (공약)</th>
                <th>엔진에 적용</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.rk.id}>
                  <td className="strong">{r.rk.name}</td>
                  <td className="small">
                    {r.rk.how}
                    <div className="sub">장치 적용 시: {r.rk.mitHow}</div>
                  </td>
                  <td className={`num ${tone(r.dv)}`}>{wonS(r.dv)}</td>
                  <td className={`num ${tone(r.dm)}`}>{wonS(r.dm)}</td>
                  <td className="num">
                    {r.ta > 0 ? eok(r.ta) : '—'}
                    {r.ta > 0 && <div className="sub">주당 {NF.format(Math.round((r.ta * 1e8) / (agmData.SH * 1e4)))}원</div>}
                  </td>
                  <td className="small">{r.rk.guard}</td>
                  <td>
                    <div className="row" style={{ gap: 4 }}>
                      {(
                        [
                          ['위험', r.a],
                          ['장치', r.m],
                        ] as const
                      ).map(([lab, s]) => (
                        <Button
                          key={lab}
                          size="sm"
                          aria-label={`${r.rk.name} ${lab} 상태를 엔진에 적용`}
                          onClick={() => {
                            agmActions.replace(s)
                            nav('/w/kz/agm/engine')
                          }}
                        >
                          {lab}
                        </Button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Callout tone="neg">
        <SectionLabel>꼬리위험 (확률 미반영)</SectionLabel>
        크루서블이 크게 실패해 고려아연 보증(최대 ${(agmData.GUAR / 10).toFixed(1)}B)이 전액 실행되면 약 {(Math.round(((agmData.GUAR * 1e8 * agmData.FX0) / 1e12) * 10) / 10).toFixed(1)}조원, 주당 최대{' '}
        <b>{wonS(g)}</b>의 부담이 생깁니다. 가능성은 낮지만 영향이 매우 커서 위 비교와 따로 표시합니다.
      </Callout>
      <Callout>
        <SectionLabel>다음 단계에 추가할 위험</SectionLabel>
        안전·환경 사고에 따른 가동 중단, 신사업 손상차손(Pedalpoint·신재생), TC 추가 하락. 위험은 contracts/kz-agm-pack.json의 risks에 연산 목록(add·min·max·scale·issue)으로 정의하므로 코드 수정 없이 늘릴 수 있습니다.
      </Callout>
    </AgmPage>
  )
}
