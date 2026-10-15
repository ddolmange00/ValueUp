import { RotateCcw } from 'lucide-react'
import { useMemo } from 'react'
import { agmActions, agmData, agmDefaults, useAgm } from '../../app/agmStore'
import { agmPack } from '../../data/agm'
import { chain, impliedRoe, value, type AgmLever } from '../../engine/rim'
import { Waterfall, type WaterfallItem } from '../../components/charts'
import { Button, Callout, GradeChip, Panel, SectionLabel, Stat } from '../../components/ui'
import { eok, pct, pp } from '../../lib/format'
import { AgmPage, tone, won, wonS } from './shared'

const NF = new Intl.NumberFormat('ko-KR')

export function fmtLever(l: AgmLever, v: number): string {
  if (l.unit === '억원') return NF.format(v) + '억원'
  if (l.unit === '$/oz') return '$' + v
  if (l.unit === '$/t') return '$' + NF.format(v)
  if (l.unit === '원') return NF.format(v) + '원'
  return v + l.unit
}

const leverGroup = (k: string) => agmPack.levers.find((l) => l.id === k)?.group

export default function AgmEngine() {
  const { state, preset } = useAgm()
  const r = useMemo(() => {
    const c = chain({ ...agmDefaults, pfk: 0 }, state, agmPack.steps, agmData)
    return { ...c, ir: impliedRoe(agmData) }
  }, [state])
  const { base, final, rows, ir } = r
  const up = final.perShare / agmData.PX - 1
  const gap = ir - final.ROE
  const prem = agmData.PX - final.perShare

  const bridge: WaterfallItem[] = [
    { label: '현상 유지', value: base.perShare / 10000, kind: 'total' },
    ...rows
      .filter((x) => Math.abs(x.dps) >= 1)
      .map((x) => {
        const g = leverGroup(x.step.k)
        return { label: x.step.name, value: x.dps / 10000, kind: (g === 'market' ? 'market' : g === 'capital' || g === 'gov' ? 'capital' : 'delta') as WaterfallItem['kind'] }
      }),
    { label: '시나리오', value: final.perShare / 10000, kind: 'total' },
  ]

  const cr = final.cr
  const pf = final.pf
  const noK = value({ ...state, pfk: 0 }, agmData)

  return (
    <AgmPage
      title="자본배분 시뮬레이션"
      desc="모듈 ③이자 엔진의 계산 화면. 같은 자로 모든 안을 잽니다. 레버를 움직이면 잔여이익모형으로 주당 내재가치를 다시 계산하고, 현상 유지 대비 차이가 어디서 오는지 단계별로 보여줍니다. 데모에서는 1쪽 소개, 상세 자본배분은 2단계 유료 작업으로 제안합니다. 여기서 정한 시나리오를 다른 화면이 함께 씁니다."
      actions={
        <Button icon={<RotateCcw size={14} />} onClick={() => agmActions.applyPreset('base')}>
          현상 유지로
        </Button>
      }
    >
      <div className="stats">
        <Stat label="주당 내재가치" value={won(final.perShare)} delta={{ text: '현상 유지 대비 ' + wonS(final.perShare - base.perShare), dir: final.perShare > base.perShare + 0.5 ? 'up' : final.perShare < base.perShare - 0.5 ? 'down' : 'flat' }} />
        <Stat label="현재 주가 대비" value={pct(up, 1, { signed: true })} sub={'현재 주가 ' + won(agmData.PX)} />
        <Stat label="시나리오 ROE" value={pct(final.ROE)} sub={`자본비용 ${pct(final.r)} · 순이익 ${eok(final.NI)}`} />
        <Stat label="시장 내재 ROE" value={pct(ir)} sub="현재 주가가 요구하는 지속 ROE" />
      </div>
      <Callout tone={gap > 0 ? 'warn' : 'accent'}>
        {gap > 0
          ? `이 시나리오의 ROE ${pct(final.ROE)}는 현재 주가가 요구하는 ${pct(ir)}에 ${pp(gap)} 못 미칩니다.`
          : `이 시나리오의 ROE ${pct(final.ROE)}는 현재 주가가 요구하는 ${pct(ir)}를 넘어섭니다.`}{' '}
        내재가치는 주가보다 {pct(Math.abs(up))} {up >= 0 ? '높' : '낮'}습니다.
        {prem > 0 && ` 차이 주당 ${NF.format(Math.round(prem))}원은 이 모델이 담지 않는 전략적 가치와 경영권 분쟁 프리미엄이 설명하는 몫입니다.`}
      </Callout>

      <div className="grid g-side-main">
        <div className="stack">
          <Panel title="시나리오 프리셋 (예시)">
            <div className="tag-list">
              {agmPack.presets.map((p) => (
                <Button key={p.id} size="sm" variant={preset === p.id ? 'primary' : 'secondary'} onClick={() => agmActions.applyPreset(p.id)}>
                  {p.label}
                </Button>
              ))}
            </div>
          </Panel>
          {agmPack.groups.map((g) => (
            <Panel key={g.id} title={g.label}>
              <div className="stack">
                {agmPack.levers
                  .filter((l) => l.group === g.id)
                  .map((l) => (
                    <div key={l.id} className="agm-lever">
                      <label className="row between small" htmlFor={'lv-' + l.id}>
                        <span>
                          {l.label} <GradeChip grade={l.grade} />
                        </span>
                        <span className="mono">{fmtLever(l, state[l.id])}</span>
                      </label>
                      <input id={'lv-' + l.id} type="range" min={l.min} max={l.max} step={l.step} value={state[l.id]} onChange={(e) => agmActions.setLever(l.id, Number(e.target.value))} />
                      <span className="hint">{l.hint}</span>
                    </div>
                  ))}
              </div>
            </Panel>
          ))}
        </div>

        <div className="stack">
          <Panel title="현상 유지에서 이 시나리오까지" sub="주당 내재가치(만원)의 단계별 변화. 레버를 위에서부터 차례로 적용한 증분이라 순서에 따라 조금 달라집니다 · 청록 경영 레버 · 청색 자본·지배구조 · 황토 시장">
            <Waterfall items={bridge} format={(v) => (Math.abs(v) >= 1 ? v.toFixed(1) : v.toFixed(2))} height={270} />
          </Panel>
          <div className="grid g2">
            <Panel title="크루서블이 주주가치를 만들려면" sub="총투자 10조원 중 차입 6.8조원(고려아연 보증), 보조금 3,100억원, 나머지 증자 대금 가정">
              <div className="stats">
                <Stat label="주당 가치 기여" value={<span className={tone(cr.npv)}>{wonS((cr.npv * 1e8) / final.sh)}</span>} sub={'주주 몫 NPV ' + eok(cr.npv, { signed: true })} />
                <Stat label="손익분기 ROIC" value={pct(cr.be / 100)} sub="지연·공사비 초과 반영" />
              </div>
            </Panel>
            <Panel title="사업 포트폴리오 전환" sub={`목표 연도 ${agmData.PFY}년 · 고부가 이익 비중 ${pct(pf.sh0)} → ${pct(pf.sh1)}`}>
              <div className="stats">
                <Stat label="필요 투자" value={eok(pf.I)} sub={`목표 연도 ROE ${pct(final.roeT)}`} />
                <Stat label="할인율 하락 기여" value={<span className={tone(final.perShare - noK.perShare)}>{wonS(final.perShare - noK.perShare)}</span>} sub={`자본비용 ${pp(pf.dr, 2)} 하락`} />
              </div>
            </Panel>
          </div>
          <Panel flush title="레버별 기여와 근거" sub="B 공시·IR·언론(원문 대조 전) · D 엔진 가정(바꿔 가며 결론이 유지되는지 확인할 대상)">
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>단계</th>
                    <th className="num">주당 변화</th>
                    <th className="num">순이익 영향</th>
                    <th>계산 방식</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((x) => (
                    <tr key={x.step.k}>
                      <td className="strong nowrap">{x.step.name}</td>
                      <td className={`num ${tone(x.dps)}`}>{wonS(x.dps)}</td>
                      <td className="num">{Math.abs(x.dni) < 1 ? '—' : eok(x.dni, { signed: true })}</td>
                      <td className="small">{x.step.how}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel flush title="기업 데이터 (기업 팩)" sub={`contracts/kz-agm-pack.json · 기준 ${agmPack.asof} · 다른 기업은 이 파일만 바꾼다`}>
            <div className="tbl-wrap" style={{ maxHeight: 320 }}>
              <table className="tbl">
                <thead>
                  <tr>
                    <th>항목</th>
                    <th className="num">값</th>
                    <th>등급</th>
                    <th>출처</th>
                  </tr>
                </thead>
                <tbody>
                  {agmPack.data.map((x) => (
                    <tr key={x.id}>
                      <td className="small">
                        <span className="mono muted tiny">{x.id}</span> {x.label}
                      </td>
                      <td className="num mono">{NF.format(x.v)}</td>
                      <td>
                        <GradeChip grade={x.grade} />
                      </td>
                      <td className="small muted">{x.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <Callout>
            <SectionLabel>계산 방식</SectionLabel>
            가치 = 자기자본 + 향후 10년 잔여이익의 현재가치 + 그 이후 잔여이익의 영구가치. 잔여이익은 (ROE − 자본비용) × 기초 자기자본이고, 자기자본은 순이익 중 유보분만큼 늘어납니다. 크루서블·소재 전환·추가 투자는 별도 NPV로 더하고, 할인 발행으로 넘어간 가치는 뺍니다. 같은 식이 브라우저(engine/rim.ts)와 서버(valueup/engine/rim.py)에 있고, 프로토타입에서 뽑은 기준 벡터로 서로 맞춥니다.
          </Callout>
        </div>
      </div>
    </AgmPage>
  )
}
