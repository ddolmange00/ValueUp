import { Link } from 'react-router-dom'
import { agmData, agmDefaults } from '../../app/agmStore'
import { MODULES, agmPack, OPEN_DECISIONS, PRINCIPLES, REPORT_TOC, RISKS_BIZ, ROADMAP, type Module, type StageState } from '../../data/agm'
import { impliedRoe, value } from '../../engine/rim'
import { Callout, Chip, Panel, SectionLabel, Stat } from '../../components/ui'
import { pct, pp } from '../../lib/format'
import { AgmPage, won } from './shared'

const STATE_CHIP: Record<StageState, { label: string; tone: 'pos' | 'accent' | 'neutral' | 'warn' }> = {
  done: { label: '완료', tone: 'pos' },
  doing: { label: '진행', tone: 'accent' },
  next: { label: '다음', tone: 'warn' },
  later: { label: '예정', tone: 'neutral' },
}

const MODULE_IMPL: Record<Module, { input: string; out: string; screen: string | null; state: string }> = {
  M1: { input: '사업보고서, 분기 실적, IR, 원자재 가격, 환율', out: '가치 동인 트리, 가격 민감도', screen: 'agm/tree', state: '화면 구현 · 데이터 원문 대조 전' },
  M2: { input: '①의 결과, 업계 벤치마크, 공정 AI 사례', out: '개선 항목별 기대 효과 범위(보수·기준·낙관)', screen: 'agm/battery', state: '2차전지·공정 AI 화면 구현' },
  M3: { input: '재무제표, 투자 계획, 배당·자사주 정책', out: '배당·차입 감축·투자 조합별 주주가치', screen: 'agm/engine', state: '엔진 구현 · 데모에선 1쪽' },
  M4: { input: '공장·자회사 운영 데이터', out: '주주 공개용 분기 KPI, 이사회 보고', screen: 'agm/plan', state: 'KPI 정의만 (인수 후)' },
  M5: { input: '공정 데이터, 설비 데이터', out: '100일 계획, 공장별 AI 파일럿, 3년 로드맵', screen: 'agm/process', state: '100일 계획 초안 (인수 후)' },
}

const SITUATION: [string, string][] = [
  ['지분', 'MBK·영풍 40% 이상'],
  ['이사회 (19명)', '최윤범 회장 측 12명, MBK·영풍 측 7명'],
  ['다음 분수령', '2027년 주총, 이사 13명 선임'],
  ['회사 측 논리', '실적. 2026년 1분기 매출 6조 720억원, 영업이익 7,461억원(분기 최대)'],
  ['MBK·영풍 측 논리', '재무·거버넌스 (차입 증가, 펀드 투자·이그니오 인수 문제 제기)'],
  ['빈자리', '실적 좋은 회사에 재무 비판만으로는 일반주주가 움직이지 않는다. "어디서 무엇을 얼마나 더 낫게"를 공개 숫자로 보여주는 운영 계획이 없다'],
]

export default function AgmOverview() {
  const base = value(agmDefaults, agmData)
  const ir = impliedRoe(agmData)
  return (
    <AgmPage
      title="제조업 포트폴리오 밸류업 엔진"
      desc="PEF와 상장 제조사가 '운영으로 기업가치를 얼마나 올릴 수 있는지'를 공정 데이터 기반으로 진단·계획·실행하는 범용 엔진입니다. 고려아연은 공개정보만 쓰는 첫 시연 사례이고, 첫 영업 대상은 MBK파트너스입니다. 기획서 v1(2026-10-10)과 교수님 리뷰를 반영한 설계입니다."
    >
      <div className="grid g3">
        <Panel title="상품" sub="트랙 A · 범용">
          <div className="small">제조 포트폴리오를 가진 PEF, 밸류업 공시·행동주의 대응이 필요한 상장 제조사. 진단(①~③) → 실행(④~⑤) → 연간 운영·재학습. 분쟁 결과와 관계없이 상품과 고객 관계가 남는다.</div>
        </Panel>
        <Panel title="데모" sub="트랙 B · 고려아연">
          <div className="small">공개정보만으로 ①~③을 수행한 20~25쪽 리포트. 본론은 2차전지 소재 진단(분석력), 차별점은 공정 AI 실행안(실행력). 2026년 말 완성.</div>
        </Panel>
        <Panel title="차별점" sub="첨단소재밸류업AX팀">
          <div className="small">보고서에서 끝나는 컨설팅과 달리 현장 실행까지. 세아창원특수강 공정 AI 4건(권취 품질, 산세 최적화, 열간 압출력, 제강 개재물 저감). 반복 매출은 ②·⑤의 공정 AI 실행에서.</div>
        </Panel>
      </div>

      <div className="grid g-7-5">
        <Panel flush title="배경 · 분쟁 구도와 빈자리" sub="2026년 9월 기준 보도 · 엔진은 특정 분쟁용이 아니라 이 빈자리를 채우는 범용 상품">
          <div className="tbl-wrap">
            <table className="tbl">
              <tbody>
                {SITUATION.map(([a, b]) => (
                  <tr key={a}>
                    <td className="small nowrap strong">{a}</td>
                    <td className="small">{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <div className="stack">
          <div className="stats">
            <Stat label="현재 주가" value={won(agmData.PX)} sub="엔진 입력값" />
            <Stat label="현 ROE 지속 시 내재가치" value={won(base.perShare)} sub={`ROE ${pct(base.ROE)}`} />
            <Stat label="주가가 전제하는 ROE" value={pct(ir)} sub={`격차 ${pp(ir - base.ROE)}`} />
          </div>
          <Callout tone="info">
            <SectionLabel>정직하게 볼 지점</SectionLabel>
            본업(아연·연 제련, 귀금속, 전략광물)은 회수율 향상과 전략광물 판매 확대로 성과가 좋다. 엔진은 개선 여지가 실제로 있는 곳(수익성이 부진한 신사업, 공정 원가의 좁은 영역, 자본 효율)에 집중해야 신뢰를 얻는다.
          </Callout>
        </div>
      </div>

      <Panel flush title="엔진 5개 모듈" sub="앞의 셋은 인수 전 설득, 뒤의 둘은 인수 후 실행">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>모듈</th>
                <th>단계</th>
                <th>입력</th>
                <th>산출물</th>
                <th>스튜디오 구현</th>
              </tr>
            </thead>
            <tbody>
              {(Object.keys(MODULES) as Module[]).map((k) => (
                <tr key={k}>
                  <td className="strong nowrap">
                    {['①', '②', '③', '④', '⑤'][+k.slice(1) - 1]} {MODULES[k].name}
                  </td>
                  <td>
                    <Chip tone={MODULES[k].stage === '인수 전' ? 'accent' : 'neutral'}>{MODULES[k].stage}</Chip>
                  </td>
                  <td className="small">{MODULE_IMPL[k].input}</td>
                  <td className="small">{MODULE_IMPL[k].out}</td>
                  <td className="small">
                    {MODULE_IMPL[k].screen && (
                      <Link to={`/w/kz/${MODULE_IMPL[k].screen}`} className="strong">
                        화면 열기
                      </Link>
                    )}
                    <div className="sub">{MODULE_IMPL[k].state}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid g2">
        <Panel flush title="데모 리포트 목차" sub="본문 20~25쪽 · 장마다 대응하는 화면">
          <div className="tbl-wrap">
            <table className="tbl">
              <tbody>
                {REPORT_TOC.map((r) => (
                  <tr key={r.ch}>
                    <td className="mono muted nowrap">{r.ch}장</td>
                    <td>
                      {r.page ? (
                        <Link to={`/w/kz/${r.page}`} className="strong">
                          {r.title}
                        </Link>
                      ) : (
                        <span className="strong">{r.title}</span>
                      )}
                      <div className="sub">{r.body}</div>
                    </td>
                    <td className="num mono">{r.share}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="분석 원칙" sub="데모 1장 · 모든 화면에 적용">
          <ul style={{ margin: 0, paddingLeft: 16, display: 'grid', gap: 5 }} className="small">
            <li>
              <b>공개정보만 쓴다.</b> 모든 숫자에 출처와 기준 시점. 내부 데이터가 필요한 판단은 "인수 후 검증 항목"으로 분리.
            </li>
            <li>
              <b>회사 발표와 주주 측 주장을 구분한다.</b> 주장은 등급 C로 표시하고 양측을 나란히 적는다. 소송·감리 사안은 위법 여부를 단정하지 않는다.
            </li>
            <li>
              <b>범위로 낸다.</b> 보수·기준·낙관. 가정은 화면에서 바꿀 수 있다.
            </li>
            <li>
              <b>잘하는 부분은 인정한다.</b> 인정이 있어야 비판이 믿어진다.
            </li>
            <li>
              <b>크루서블은 중립 변수.</b> 반대 논리가 아니라 수익성 조건과 위험 관리 방안으로.
            </li>
          </ul>
        </Panel>
      </div>

      <Panel flush title="교수님 리뷰 → 설계 원칙" sub="카톡 리뷰를 기획서와 맞춰 읽은 것">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th style={{ width: '32%' }}>리뷰 의견</th>
                <th>설계 원칙</th>
                <th>반영 위치</th>
              </tr>
            </thead>
            <tbody>
              {PRINCIPLES.map((p) => (
                <tr key={p.said}>
                  <td className="small muted">"{p.said}"</td>
                  <td className="small">{p.rule}</td>
                  <td className="small">{p.where}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="구현 구조" sub="엔진 코어 · 기업 팩 · 데이터 연결 · 화면">
        <div className="agm-arch" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
          <div>
            <span className="k">엔진 코어 · 기업 무관</span>
            <ul>
              <li>
                <span className="mono">engine/rim.ts</span> · <span className="mono">valueup/engine/rim.py</span>
              </li>
              <li>잔여이익모형, 순차 분해, 위험 연산</li>
              <li>2차전지 선택지, 램프업, 부산물 회수율</li>
              <li>프로토타입 기준 벡터로 ±1원 일치</li>
            </ul>
          </div>
          <div>
            <span className="k">기업 팩 · 고려아연</span>
            <ul>
              <li>
                <span className="mono">contracts/kz-agm-pack.json</span>
              </li>
              <li>
                입력 {agmPack.data.length}개(등급·출처), 레버 {agmPack.levers.length}개
              </li>
              <li>다른 기업·업종은 이 파일만 교체</li>
            </ul>
          </div>
          <div>
            <span className="k">데이터 연결 · stockbot-v3</span>
            <ul>
              <li>KIS: 일봉, 현재가 PER/PBR/EPS/BPS, 재무비율, 투자자별 수급</li>
              <li>OpenDART: 재무제표, 종속회사, 지분·자사주 공시</li>
              <li>SEC N-PORT: 고려아연·피어를 보유한 미국 펀드</li>
              <li>
                설계: <span className="mono">docs/data-integration-stockbot.md</span>
              </li>
            </ul>
          </div>
          <div>
            <span className="k">화면 · 스튜디오</span>
            <ul>
              <li>데모 목차 순서의 8개 화면</li>
              <li>한 시나리오를 모든 화면이 공유</li>
              <li>주장 레지스터·가설·리포트와 연결</li>
            </ul>
          </div>
        </div>
      </Panel>

      <div className="grid g-7-5">
        <Panel flush title="로드맵" sub="2027년 주총 전 의사결정 시점에 맞추려면 데모를 2026년 말까지">
          <div className="tbl-wrap">
            <table className="tbl">
              <tbody>
                {ROADMAP.map((r) => (
                  <tr key={r.id}>
                    <td className="nowrap">
                      <span className="mono muted">{r.id}</span> <span className="strong">{r.name}</span>
                      <div className="sub">{r.when}</div>
                    </td>
                    <td className="small">{r.what}</td>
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
          <Panel flush title="사업 위험과 대응">
            <div className="tbl-wrap">
              <table className="tbl">
                <tbody>
                  {RISKS_BIZ.map((r) => (
                    <tr key={r.risk}>
                      <td className="small strong">{r.risk}</td>
                      <td className="small">{r.resp}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <Callout tone="warn">
            <SectionLabel>바로 정할 것</SectionLabel>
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
