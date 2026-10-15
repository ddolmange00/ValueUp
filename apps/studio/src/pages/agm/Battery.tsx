import { useNavigate } from 'react-router-dom'
import { agmActions, agmData, agmDefaults, useAgm } from '../../app/agmStore'
import { BATTERY_FACTS, OPTIONS, agmPack } from '../../data/agm'
import { sensitivity, value, type AgmState } from '../../engine/rim'
import { Button, Callout, GradeChip, Panel, SectionLabel, Stat } from '../../components/ui'
import { eok, pct } from '../../lib/format'
import { AgmPage, man, tone, wonS } from './shared'

const BAT_KEYS = ['batU', 'batM', 'batSell', 'batPB', 'batExit', 'batSalv']
const NF = new Intl.NumberFormat('ko-KR')

/** Current scenario with the battery levers back at their defaults, so options compare from the same start. */
function neutral(state: AgmState): AgmState {
  const s = { ...state }
  for (const k of BAT_KEYS) s[k] = agmDefaults[k]
  return s
}

function opAt(util: number, margin: number, fixed: number): number {
  return agmData.BATCAP * util * margin - fixed
}

export default function AgmBattery() {
  const { state } = useAgm()
  const nav = useNavigate()
  const s0 = neutral(state)
  const b = value(state, agmData).bat
  const f = BATTERY_FACTS
  const maxRev = f.target2025
  const maxLoss = Math.max(...f.ni.map(Math.abs))
  const utils = [0.4, 0.5, 0.6, 0.7, 0.8]
  const margins = [0.1, 0.12, 0.14, 0.16]
  const opts = OPTIONS.map((o) => ({
    o,
    lo: sensitivity(s0, o.sets.lo, agmData),
    base: sensitivity(s0, o.sets.base, agmData),
    hi: sensitivity(s0, o.sets.hi, agmData),
  }))
  const best = opts.reduce((a, x) => (x.base > a.base ? x : a), opts[0])
  const batData = agmPack.data.filter((x) => x.id.startsWith('BAT'))

  return (
    <AgmPage
      title="2차전지 소재 수익성 진단"
      desc="데모 리포트 3장(본론). 공개정보로 보면 운영 개선 여지가 가장 큰 곳은 실적이 좋은 본업이 아니라 목표에 못 미친 2차전지 소재입니다. 목표와 실적의 차이, 손익분기 조건, 그리고 개선 · 파트너 유치 · 단계적 축소 중 어느 쪽이 주주가치에 유리한지를 같은 엔진으로 비교합니다."
    >
      <div className="stats">
        <Stat label="2025 매출 · 목표 대비" value={pct(f.actual2025 / f.target2025, 0)} sub={`실적 ${eok(f.actual2025)} / 목표 ${eok(f.target2025)} (2023년 IR)`} grade="B" />
        <Stat label="영업손실 2023→2025" value={<span className="neg">{f.op.map((v) => NF.format(v)).join(' → ')}</span>} sub="억원 · 순손실 −1,704 → −869 → −160억" grade="B" />
        <Stat label="현재 가동률 (추정)" value={pct(b.util0, 0)} sub="매출 ÷ 완전 가동 매출 1.2조(가정)" grade="D" />
        <Stat label="손익분기 가동률" value={pct(b.beUtil, 0)} sub={`공헌이익률 ${pct(b.margin, 1)} · 고정비 ${eok(b.fixed)}`} grade="D" />
      </div>

      <div className="grid g2">
        <Panel title="목표와 실적의 차이" sub="억원 · 언론에 보도된 공시·회사 발표 기준, 사업보고서 원문 대조 전">
          <div className="stack" style={{ gap: 10 }}>
            {[
              ['2025 매출 목표 (2023년 IR)', f.target2025, 'var(--ink-4)'],
              ['2025 매출 실적 (켐코 + 한국전구체)', f.actual2025, 'var(--accent)'],
              ['한국전구체 설립 당시 2025 예상', 4000, 'var(--ink-4)'],
              ['한국전구체 2025 실적', 1930, 'var(--accent)'],
            ].map(([l, v, c]) => (
              <div key={l as string}>
                <div className="row between small">
                  <span>{l}</span>
                  <span className="mono">{NF.format(v as number)}</span>
                </div>
                <div style={{ height: 10, background: 'var(--surface-2)', borderRadius: 2 }}>
                  <div style={{ width: `${((v as number) / maxRev) * 100}%`, height: '100%', background: c as string, borderRadius: 2 }} />
                </div>
              </div>
            ))}
            <SectionLabel>연도별 손실</SectionLabel>
            <table className="tbl">
              <thead>
                <tr>
                  <th />
                  {f.years.map((y) => (
                    <th key={y} className="num">
                      {y}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  ['영업이익', f.op],
                  ['순이익', f.ni],
                ].map(([l, arr]) => (
                  <tr key={l as string}>
                    <td className="small">{l}</td>
                    {(arr as number[]).map((v, i) => (
                      <td key={i} className="num">
                        <span className="neg mono">{NF.format(v)}</span>
                        <div style={{ height: 4, marginTop: 2, background: 'var(--neg)', opacity: 0.5, width: `${(Math.abs(v) / maxLoss) * 100}%`, marginLeft: 'auto' }} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="사업 구조와 자회사" sub="고려아연 제련 기술 → 양극재까지의 공급 사슬">
          <div className="stepper" style={{ marginBottom: 12 }}>
            {f.chain.map((c, i) => (
              <div key={c} className="step">
                <span className="k">{i + 1}</span>
                <span className="t">{c.split(' (')[0]}</span>
                <span className="s">{c.includes('(') ? c.split('(')[1].replace(')', '') : ''}</span>
              </div>
            ))}
          </div>
          <table className="tbl">
            <thead>
              <tr>
                <th>자회사</th>
                <th className="num">2025 매출</th>
                <th>메모</th>
              </tr>
            </thead>
            <tbody>
              {f.subs.map((x) => (
                <tr key={x.name}>
                  <td>
                    <div className="strong">{x.name}</div>
                    <div className="sub">{x.what}</div>
                  </td>
                  <td className="num mono">{x.rev2025 != null ? eok(x.rev2025) : '—'}</td>
                  <td className="small">{x.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Callout>
            <SectionLabel>LG화학과의 관계</SectionLabel>
            {f.lg}
          </Callout>
        </Panel>
      </div>

      <div className="grid g-7-5">
        <Panel flush title="손익분기 조건" sub="가동률 × 공헌이익률별 연 영업이익(억원). 고정비는 2025년 실적(매출 4,827억, 영업손실 318억)에 맞춰 역산한 값이라 D 가정">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>공헌이익률 \ 가동률</th>
                  {utils.map((u) => (
                    <th key={u} className="num">
                      {pct(u, 0)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {margins.map((m) => (
                  <tr key={m}>
                    <td className="mono small">{pct(m, 0)}</td>
                    {utils.map((u) => {
                      const v = opAt(u, m, b.fixed)
                      return (
                        <td key={u} className={`num mono ${v >= 0 ? 'pos' : 'neg'}`}>
                          {NF.format(Math.round(v))}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="panel-body small muted">
            다음 단계: 니켈·리튬·전구체 시장 가격과 경쟁사 가공 마진으로 공헌이익률을, 종속회사 요약재무로 고정비를 바꾼다. 한국전구체는 LG화학 단일 고객이라 계약 물량이 가동률의 상한이다.
          </div>
        </Panel>
        <Panel title="원인 가설" sub="시장 요인과 운영 요인을 나눠야 '누가 경영하면 달라지는가'에 답할 수 있다">
          <div className="stack" style={{ gap: 8 }}>
            <div>
              <SectionLabel>시장 요인 (누가 경영해도 같음)</SectionLabel>
              <div className="small">니켈·리튬 가격 하락, LFP 확산에 따른 하이니켈 수요 둔화, 전방 양극재 업황</div>
            </div>
            <div>
              <SectionLabel>운영 요인 (개선 가능)</SectionLabel>
              <div className="small">공정 수율, 가동률, 원가, 고객 다변화, 투자 집행 속도와 성과 게이트 부재</div>
            </div>
            <Callout tone="info">시장 요인으로 설명되는 몫은 시나리오 비교에서 양쪽에 똑같이 두고, 운영 요인만 개선 레버로 쓴다.</Callout>
          </div>
        </Panel>
      </div>

      <Panel
        flush
        title="선택지 비교 · 주당가치"
        sub="현재 시나리오에서 2차전지 레버만 바꾼 값(보수 · 기준 · 낙관). 기준값은 '손실이 지금 수준으로 이어질 때' 대비"
      >
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>선택지</th>
                <th>내용</th>
                <th className="num">보수</th>
                <th className="num">기준</th>
                <th className="num">낙관</th>
                <th>엔진에 적용</th>
              </tr>
            </thead>
            <tbody>
              {opts.map(({ o, lo, base, hi }) => (
                <tr key={o.id}>
                  <td className="strong nowrap">
                    {o.name}
                    {o.id === best.o.id && <div className="sub pos">현재 가정에서 기준값 최대</div>}
                  </td>
                  <td className="small">{o.desc}</td>
                  <td className={`num ${tone(lo)}`}>{wonS(lo)}</td>
                  <td className={`num strong ${tone(base)}`}>{wonS(base)}</td>
                  <td className={`num ${tone(hi)}`}>{wonS(hi)}</td>
                  <td>
                    <Button
                      size="sm"
                      onClick={() => {
                        agmActions.replace({ ...s0, ...o.sets.base })
                        nav('/w/kz/agm/engine')
                      }}
                    >
                      기준안
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="panel-body small muted">
          선택지별 차이는 투하자본·고정비·매각 가격 같은 D 가정에 크게 기댑니다. 결론은 "어느 쪽이 맞다"가 아니라 "이 조건이면 이쪽이 낫다"는 손익분기 형태로 제시합니다. 현재 시나리오의 2차전지 기여는 {man(b.dV * 1e8 / value(state, agmData).sh)}입니다.
        </div>
      </Panel>

      <div className="grid g2">
        <Callout tone="accent">
          <SectionLabel>공정하게 보기 · 자원순환</SectionLabel>
          신사업 전체를 실패로 묶지 않는다. 페달포인트는 2025년 상반기 영업이익 약 70억원으로 첫 흑자를 냈고, 신사업 매출 비중은 29%까지 올라왔다. 자원순환은 확대 후보로 따로 평가한다. 성과를 인정해야 2차전지 소재 분석의 설득력이 올라간다.
        </Callout>
        <Panel title="인수 후 검증 항목" sub="내부 데이터가 있어야 판단할 수 있는 질문">
          <ul style={{ margin: 0, paddingLeft: 16, display: 'grid', gap: 3 }} className="small">
            {f.postDeal.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel flush title="가정과 출처" sub="contracts/kz-agm-pack.json · D는 사업보고서 종속회사 요약재무로 교체할 대상">
        <div className="tbl-wrap">
          <table className="tbl">
            <tbody>
              {batData.map((x) => (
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
    </AgmPage>
  )
}
