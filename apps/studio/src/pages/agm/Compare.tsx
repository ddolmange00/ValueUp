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
      ? `같은 시장·프로젝트 가정에서 MBK 측 안이 주당 ${NF.format(Math.round(f.diff))}원(${pct(f.diff / f.vc.perShare)}) 높습니다.`
      : `같은 시장·프로젝트 가정에서 회사 측 안이 주당 ${NF.format(Math.round(-f.diff))}원(${pct(-f.diff / f.vm.perShare)}) 높습니다.`
  const be =
    f.cps <= 0
      ? '현재 가정에서 크루서블은 주주가치를 줄이므로, 실행 확률이 낮아질수록 오히려 가치가 올라갑니다. 프로젝트 수익률 가정을 먼저 점검해야 합니다.'
      : f.breakeven! <= 0
        ? '크루서블이 중단되더라도 MBK 측 안이 앞섭니다.'
        : f.breakeven! > 100
          ? '크루서블을 100% 실행해도 MBK 측 안이 회사 측을 넘지 못합니다.'
          : `MBK 측 안은 크루서블 실행 확률이 ${pct(f.breakeven! / 100, 0)} 이상이면 회사 측 안보다 앞섭니다. 경영진 교체가 미국 파트너십을 깰 위험을 이 숫자와 비교하면 됩니다.`

  return (
    <AgmPage
      title="공정 비교"
      desc="시장 가정과 크루서블 가정은 밸류업 엔진의 현재 값을 양쪽에 똑같이 두고, 통제 가능한 레버만 다르게 합니다. 회사 측 칸은 회사에 가장 유리한 값(추가 희석 0, 지배구조 할인 축소 0)에서 시작합니다. MBK 측 칸은 예시값이며, 공개 공약이 확인되면 그 값으로 바꿉니다."
      actions={
        <Button icon={<RotateCcw size={14} />} onClick={() => agmActions.resetPlans()}>
          계획 초기화
        </Button>
      }
    >
      <div className="stats">
        <Stat label={agmPack.plans.co.label} value={won(f.vc.perShare)} sub={`ROE ${pct(f.vc.ROE)} · 자본비용 ${pct(f.vc.r)}`} />
        <Stat label={agmPack.plans.mbk.label} value={won(f.vm.perShare)} sub={`ROE ${pct(f.vm.ROE)} · 자본비용 ${pct(f.vm.r)}`} />
        <Stat label="차이 (MBK − 회사)" value={<span className={tone(f.diff)}>{wonS(f.diff)}</span>} sub="같은 엔진 · 같은 외부 가정" />
      </div>
      <Callout tone="accent">
        <div>{lead}</div>
        <div style={{ marginTop: 4 }}>{be}</div>
      </Callout>
      <div className="grid g-7-5">
        <Panel flush title="계획 입력" sub="값을 바로 고칠 수 있습니다. 공약 카드의 숫자와 맞춰 두는 것이 원칙">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>레버</th>
                  <th className="num">회사 측</th>
                  <th className="num">MBK 측</th>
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
                          aria-label={`${p === 'co' ? '회사' : 'MBK'} ${label}`}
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
        <Panel flush title="차이의 원천" sub="회사안에서 MBK안으로 레버를 차례로 옮긴 증분 (주당)">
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
                  <td className="strong">합계 (MBK − 회사)</td>
                  <td className={`num strong ${tone(f.diff)}`}>{wonS(f.diff)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      <Callout>
        <SectionLabel>주총에서 쓰는 법</SectionLabel>
        "같은 엔진, 같은 가정에서 우리 안이 더 높다"는 주장의 근거 화면입니다. 은 가격·크루서블·소재 전환 목표처럼 양쪽이 통제할 수 없는 값은 똑같이 두었으므로, 남는 차이는 운영 방식에서만 나옵니다. 지배구조에 따른 자본비용 하락은 논쟁적이라 기본값에서 양쪽 모두 0입니다.
      </Callout>
    </AgmPage>
  )
}
