import { RotateCcw } from 'lucide-react'
import { agmActions, agmData, useAgm } from '../../app/agmStore'
import { agmPack } from '../../data/agm'
import { chain, planState, value } from '../../engine/rim'
import { Button, Callout, Panel, SectionLabel, Stat } from '../../components/ui'
import { pct } from '../../lib/format'
import { AgmPage, tone, won, wonS } from './shared'

const NF = new Intl.NumberFormat('ko-KR')

export function fairCompare(state: Record<string, number>, plans: Record<'co' | 'mbk', Record<string, number>>) {
  const co = planState(state, agmPack, 'co', plans.co)
  const mb = planState(state, agmPack, 'mbk', plans.mbk)
  const vc = value(co, agmData)
  const vm = value(mb, agmData)
  const steps = agmPack.steps.filter((s) => agmPack.planKeys.some((p) => p.k === s.k))
  const rows = chain(co, mb, steps, agmData).rows.filter((r) => Math.abs(r.dps) >= 1)
  const vm2 = value({ ...mb, cprob: co.cprob }, agmData)
  const probDiff = vm.perShare - vm2.perShare
  const cps = (vm.cr.npv * 1e8) / vm.sh
  const v0 = value({ ...mb, cprob: 0 }, agmData).perShare
  const breakeven = cps > 0 ? ((vc.perShare - v0) / cps) * 100 : null
  return { vc, vm, rows, probDiff, diff: vm.perShare - vc.perShare, cps, breakeven }
}

export default function AgmCompare() {
  const { state, plans } = useAgm()
  const f = fairCompare(state, plans)
  const lead =
    f.diff >= 0
      ? `같은 시장·프로젝트 가정에서 운영 개선 시나리오가 주당 ${NF.format(Math.round(f.diff))}원(${pct(f.diff / f.vc.perShare)}) 높습니다.`
      : `같은 시장·프로젝트 가정에서 현재 계획이 주당 ${NF.format(Math.round(-f.diff))}원(${pct(-f.diff / f.vm.perShare)}) 높습니다.`
  const be =
    f.cps <= 0
      ? '현재 가정에서 크루서블은 주주가치를 줄이므로, 실행 확률이 낮아질수록 오히려 가치가 올라갑니다. 프로젝트 수익률 가정을 먼저 점검해야 합니다.'
      : f.breakeven! <= 0
        ? '크루서블 실행 여부와 관계없이 운영 개선 시나리오가 앞섭니다.'
        : f.breakeven! > 100
          ? '두 시나리오의 크루서블 가정이 같아 실행 확률은 차이를 바꾸지 않습니다.'
          : `크루서블 실행 확률을 다르게 두면, 운영 개선 시나리오는 실행 확률이 ${pct(f.breakeven! / 100, 0)} 이상일 때 앞섭니다.`

  return (
    <AgmPage
      title="시나리오 비교"
      desc="시장 가정과 크루서블 가정은 엔진의 현재 값을 양쪽에 똑같이 두고, 운영으로 바꿀 수 있는 레버만 다르게 합니다. 왼쪽은 회사가 발표한 계획을 유리하게 읽은 값(추가 희석 0, 자본비용 변화 0), 오른쪽은 2차전지 개선·공정 AI·자본 효율을 더한 예시 시나리오입니다. 남는 차이는 운영 방식에서만 나옵니다."
      actions={
        <Button icon={<RotateCcw size={14} />} onClick={() => agmActions.resetPlans()}>
          계획 초기화
        </Button>
      }
    >
      <div className="stats">
        <Stat label={agmPack.plans.co.label} value={won(f.vc.perShare)} sub={`ROE ${pct(f.vc.ROE)} · 자본비용 ${pct(f.vc.r)}`} />
        <Stat label={agmPack.plans.mbk.label} value={won(f.vm.perShare)} sub={`ROE ${pct(f.vm.ROE)} · 자본비용 ${pct(f.vm.r)}`} />
        <Stat label="차이 (개선 − 현재)" value={<span className={tone(f.diff)}>{wonS(f.diff)}</span>} sub="같은 엔진 · 같은 외부 가정" />
      </div>
      <Callout tone="accent">
        <div>{lead}</div>
        <div style={{ marginTop: 4 }}>{be}</div>
      </Callout>
      <div className="grid g-7-5">
        <Panel flush title="계획 입력" sub="값을 바로 고칠 수 있습니다. KPI·실행 계획 카드의 숫자와 맞춰 두는 것이 원칙">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>레버</th>
                  <th className="num">현재 계획</th>
                  <th className="num">개선 시나리오</th>
                </tr>
              </thead>
              <tbody>
                {agmPack.planKeys.map(({ k, label }) => (
                  <tr key={k}>
                    <td className="small">{label}</td>
                    {(['co', 'mbk'] as const).map((p) => (
                      <td key={p} className="num">
                        <input
                          className="input mono"
                          style={{ width: 110, textAlign: 'right' }}
                          type="number"
                          step="any"
                          value={plans[p][k]}
                          aria-label={`${p === 'co' ? '현재 계획' : '개선 시나리오'} ${label}`}
                          onChange={(e) => {
                            const v = Number(e.target.value)
                            if (e.target.value !== '' && !Number.isNaN(v)) agmActions.setPlan(p, k, v)
                          }}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel flush title="차이의 원천" sub="현재 계획에서 개선 시나리오로 레버를 차례로 옮긴 증분 (주당)">
          <div className="tbl-wrap">
            <table className="tbl">
              <tbody>
                {f.rows.map((r) => (
                  <tr key={r.step.k}>
                    <td>{r.step.name}</td>
                    <td className={`num ${tone(r.dps)}`}>{wonS(r.dps)}</td>
                  </tr>
                ))}
                {Math.abs(f.probDiff) >= 1 && (
                  <tr>
                    <td>크루서블 실행 확률 차이</td>
                    <td className={`num ${tone(f.probDiff)}`}>{wonS(f.probDiff)}</td>
                  </tr>
                )}
                <tr>
                  <td className="strong">합계 (개선 − 현재)</td>
                  <td className={`num strong ${tone(f.diff)}`}>{wonS(f.diff)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      <Callout>
        <SectionLabel>읽는 법</SectionLabel>
        은 가격·크루서블처럼 누구도 통제할 수 없는 값은 똑같이 두었으므로, 남는 차이는 운영 방식에서만 나옵니다. 자본비용 하락 같은 논쟁적 가정은 기본값에서 양쪽 모두 0입니다. 특정 편의 공개 캠페인 자료로 쓰지 않습니다.
      </Callout>
    </AgmPage>
  )
}
