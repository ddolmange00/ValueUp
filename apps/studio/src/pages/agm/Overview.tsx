import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { agmData, agmDefaults, useAgm } from '../../app/agmStore'
import { AGM_TREE, OPEN_DECISIONS, PRINCIPLES, ROADMAP, tier, type StageState } from '../../data/agm'
import { impliedRoe, value } from '../../engine/rim'
import { Callout, Chip, Panel, SectionLabel, Stat } from '../../components/ui'
import { pct, pp } from '../../lib/format'
import { AgmPage, won, wonS } from './shared'

const STATE_CHIP: Record<StageState, { label: string; tone: 'pos' | 'accent' | 'neutral' | 'warn' }> = {
  done: { label: '완료', tone: 'pos' },
  doing: { label: '진행', tone: 'accent' },
  next: { label: '다음', tone: 'warn' },
  later: { label: '예정', tone: 'neutral' },
}

const FLOW = [
  { to: 'agm/tree', k: '①', t: '가치 동인 트리', s: '선별 기준표로 동인을 고른다' },
  { to: 'agm/engine', k: '②', t: '밸류업 엔진', s: '레버 → 주당가치·ROE·브리지' },
  { to: 'agm/compare', k: '③', t: '공정 비교', s: '같은 가정에서 회사안 vs MBK안' },
  { to: 'agm/risks', k: '④', t: '리스크 대장', s: '훼손 위험과 막는 장치' },
  { to: 'agm/pledges', k: '⑤', t: '공약 카드', s: 'KPI·목표·일정·책임' },
  { to: 'report', k: '⑥', t: '리포트', s: '검증기 통과 문장만 저장' },
]

const PATHS = [
  ['ΔNI 지속 순이익', '유출 축소, 재고 회수 이자, AX, 금속 가격, Pedalpoint ROIC'],
  ['ΔB 자기자본', '비핵심 자산 매각, 공사비 초과'],
  ['Δshares 주식 수', '자사주 소각, 신주 발행'],
  ['Δr 할인율', '지배구조, 이익 변동성(고부가 비중)'],
  ['ΔV 일회성 가치', '크루서블 NPV, 신규 투자 NPV, 할인 발행 가치 이전, 보증'],
]

const MBK_ISSUES = [
  { t: '본업 무관 투자·펀드 출자 성과', c: ['CLM-002', 'CLM-005', 'CLM-019'], d: '③ 영업외 누수 · ④ 비핵심 매각' },
  { t: '자사주 매입 후 유상증자, 상호주 구조', c: ['CLM-010', 'CLM-013'], d: '③ 차입 자사주 · ⑤ 신주·우호 지분' },
  { t: '이사회·감사위원 독립성 (국민연금·자문사 판단)', c: ['CLM-006', 'CLM-009', 'CLM-011'], d: '⑥ 이사회 독립성' },
  { t: '주요 전략 투자의 의사결정 절차', c: ['CLM-010', 'CLM-017', 'CLM-021'], d: '④ 투자 허들레이트' },
]

export default function AgmOverview() {
  const { state } = useAgm()
  const base = value(agmDefaults, agmData)
  const cur = value(state, agmData)
  const ir = impliedRoe(agmData)
  const core = AGM_TREE.filter((n) => tier(n)?.label === '주총 핵심').length
  const fresh = AGM_TREE.filter((n) => n.status === 'new').length
  return (
    <AgmPage
      title="주총 밸류업 모듈 · 개요와 설계"
      desc="교수님이 만든 밸류업 엔진·가치 동인 트리 초안을 스튜디오 안으로 옮기고, 리뷰 의견에 맞춰 다시 설계한 모듈입니다. 개별 회사 주가는 가치 동인으로 움직이고, 동인이 사라지거나 대주주·경영자가 딴짓을 하면 떨어진다는 논리를 주총에서 '어떻게 운영하겠다'는 약속으로 바꾸는 것이 목표입니다."
    >
      <div className="stats">
        <Stat label="현재 주가" value={won(agmData.PX)} sub="엔진 입력값" />
        <Stat label="현상 유지 내재가치" value={won(base.perShare)} sub={`ROE ${pct(base.ROE)}가 계속될 때`} />
        <Stat label="시장 내재 ROE" value={pct(ir)} sub={`자본비용 ${agmData.COE}% · 성장 ${agmData.G}%`} />
        <Stat label="메워야 할 ROE 격차" value={pp(ir - base.ROE)} sub="트리의 모든 갈래는 이 격차를 줄이거나 넓힌다" />
        <Stat label="현재 시나리오" value={won(cur.perShare)} sub={'현상 유지 대비 ' + wonS(cur.perShare - base.perShare)} />
      </div>

      <Panel title="흐름" sub="동인 선별에서 주총 약속까지. 각 화면은 같은 엔진과 같은 시나리오를 공유한다">
        <div className="stepper">
          {FLOW.map((f) => (
            <Link key={f.to} to={`/w/kz/${f.to}`} className="step" style={{ textDecoration: 'none', color: 'inherit', position: 'relative' }}>
              <span className="k">{f.k}</span>
              <span className="t">{f.t}</span>
              <span className="s">{f.s}</span>
            </Link>
          ))}
        </div>
      </Panel>

      <Panel flush title="교수님 리뷰 → 설계 원칙" sub="2026년 10월 가치 동인 트리 초안 리뷰">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th style={{ width: '34%' }}>리뷰 의견</th>
                <th>설계 원칙</th>
                <th>반영 위치</th>
              </tr>
            </thead>
            <tbody>
              {PRINCIPLES.map((p) => (
                <tr key={p.said}>
                  <td className="small muted">"{p.said}"</td>
                  <td className="small">{p.rule}</td>
                  <td className="small nowrap">{p.where}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="구현 구조" sub="한 번 만들면 다른 기업에도 쓸 수 있도록 엔진·기업 데이터·화면을 나눴다">
        <div className="agm-arch">
          <div>
            <span className="k">엔진 코어 · 기업 무관</span>
            <strong>잔여이익모형 + 레버 + 분해</strong>
            <ul>
              <li>
                <span className="mono">apps/studio/src/engine/rim.ts</span> 브라우저
              </li>
              <li>
                <span className="mono">services/valueup/engine/rim.py</span> 서버·정식 실행
              </li>
              <li>순차 분해(chain), 위험 연산(applyOps), 가치 이전, 내재 ROE</li>
              <li>프로토타입에서 뽑은 기준 벡터로 세 구현을 ±1원 이내 일치 확인</li>
            </ul>
          </div>
          <div>
            <span className="k">기업 팩 · 고려아연</span>
            <strong>데이터 + 레버 + 위험 + 계획안</strong>
            <ul>
              <li>
                <span className="mono">contracts/kz-agm-pack.json</span>
              </li>
              <li>입력 35개마다 등급(A/B/C/D)·출처</li>
              <li>레버 27개, 프리셋 7개, 위험 5개(연산 목록), 회사안·MBK안</li>
              <li>
                기준 벡터 <span className="mono">contracts/kz-agm-vectors.json</span>
              </li>
            </ul>
          </div>
          <div>
            <span className="k">화면 · 스튜디오</span>
            <strong>주총 밸류업 6개 화면</strong>
            <ul>
              <li>트리 v0.3: 선별 점수, MBK 표시, 청중, 주장·가설 연결</li>
              <li>엔진·공정 비교·리스크는 시나리오 하나를 공유</li>
              <li>공약 카드: 동인 → KPI·목표·일정·책임</li>
              <li>기존 주장 레지스터·이슈 가설·리포트·감사 추적과 연결</li>
            </ul>
          </div>
        </div>
        <div className="grid g2" style={{ marginTop: 14 }}>
          <div>
            <SectionLabel>레버 공통 인터페이스: 다섯 경로 중 하나로만 주당가치에 들어간다</SectionLabel>
            <table className="tbl">
              <tbody>
                {PATHS.map(([a, b]) => (
                  <tr key={a}>
                    <td className="mono small nowrap">{a}</td>
                    <td className="small">{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <SectionLabel>기존 스튜디오와 연결</SectionLabel>
            <table className="tbl">
              <tbody>
                <tr>
                  <td className="small nowrap">주장·근거 레지스터</td>
                  <td className="small">MBK·영풍 측 주장(C등급)을 동인에 연결. 1차 근거 확인 전까지 사실로 쓰지 않음</td>
                </tr>
                <tr>
                  <td className="small nowrap">이슈·가설</td>
                  <td className="small">H2 신사업, H4 지배구조, H6 투자 성과, H7 환원 → 트리 갈래와 1:1 연결</td>
                </tr>
                <tr>
                  <td className="small nowrap">재무 데이터</td>
                  <td className="small">OpenDART 적재 후 기업 팩의 B등급 입력을 A등급으로 교체</td>
                </tr>
                <tr>
                  <td className="small nowrap">리포트·감사 추적</td>
                  <td className="small">공약 카드 문장을 밸류업 공시 구성의 '계획 및 이행평가'에 넣고 검증기를 통과시킴</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </Panel>

      <div className="grid g-7-5">
        <Panel flush title="로드맵" sub="하나씩 만들고 단계마다 교수님 리뷰">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>단계</th>
                  <th>내용</th>
                  <th>완료 기준</th>
                  <th>상태</th>
                </tr>
              </thead>
              <tbody>
                {ROADMAP.map((r) => (
                  <tr key={r.id}>
                    <td className="nowrap">
                      <span className="mono muted">{r.id}</span> <span className="strong">{r.name}</span>
                    </td>
                    <td className="small">
                      {r.what}
                      <div className="sub mono">{r.out}</div>
                    </td>
                    <td className="small">{r.gate}</td>
                    <td>
                      <Chip tone={STATE_CHIP[r.state].tone}>{STATE_CHIP[r.state].label}</Chip>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <div className="stack">
          <Panel title="MBK 관점" sub="주장 레지스터 기준 · 발화 주체가 당사자인 C등급이라 검증 전">
            <div className="stack" style={{ gap: 10 }}>
              {MBK_ISSUES.map((m) => (
                <div key={m.t} className="stack" style={{ gap: 3 }}>
                  <div className="small strong">{m.t}</div>
                  <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                    {m.c.map((c) => (
                      <Link key={c} to="/w/kz/claims" className="chip mono outline">
                        {c}
                      </Link>
                    ))}
                    <span className="tiny muted">
                      <ArrowRight size={11} style={{ verticalAlign: -1 }} /> {m.d}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="지금 트리 상태">
            <div className="stats">
              <Stat label="주총 핵심 동인" value={core} sub="선별 점수 20점 이상" />
              <Stat label="신규 동인" value={fresh} sub="약점·리스크 중심" />
            </div>
          </Panel>
          <Callout tone="warn">
            <SectionLabel>팀이 정할 것</SectionLabel>
            <ul style={{ margin: 0, paddingLeft: 16, display: 'grid', gap: 3 }}>
              {OPEN_DECISIONS.map((d) => (
                <li key={d} className="small">
                  {d}
                </li>
              ))}
            </ul>
          </Callout>
        </div>
      </div>
    </AgmPage>
  )
}
