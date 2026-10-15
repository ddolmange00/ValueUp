import { CircleCheck, CircleX, Download, MessageSquare, Send, ShieldCheck } from 'lucide-react'
import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useShell } from '../app/context'
import { axCatalog, kz, s1 } from '../data'
import { buildKzFacts, buildS1Facts } from '../data/facts'
import { verifySentence, VERIFIER_VERSION, type Verdict } from '../engine/verifier'
import { Avatar, Button, Callout, Chip, Dot, GradeChip, PageHeader, Panel, SectionLabel } from '../components/ui'
import { bp, eok, jo, mult, pct, pp } from '../lib/format'

interface Block {
  kind: 'p' | 'list' | 'table' | 'note'
  sentences?: string[]
  table?: { head: string[]; rows: (string | ReactNode)[][] }
  note?: string
}
interface Section {
  id: string
  title: string
  status: '초안' | '검토 중' | '확정' | '데이터 대기' | '작성 전'
  blocks: Block[]
}

const won = (v: number) => eok(v) + '원'
const gap = (v: number) => pp(Math.abs(v)).replace('+', '')
const joWon = (v: number) => {
  const j = Math.floor(Math.abs(v) / 10000)
  const e = Math.round(Math.abs(v) % 10000)
  return `${v < 0 ? '−' : ''}${j}조 ${e.toLocaleString('ko-KR')}억원`
}

function s1Report(): Section[] {
  const H = s1.history
  const L = H[H.length - 1]
  const F = H[0]
  const r12 = s1.runs['RUN-261013-0412']
  const r15 = s1.runs['RUN-261013-0415']
  const r17 = s1.runs['RUN-261013-0417']
  const r19 = s1.runs['RUN-261013-0419']
  const energy = s1.segments.segments.find((x) => x.key === 'energy')!
  const precious = s1.segments.segments.find((x) => x.key === 'precious')!
  const capex5 = H.reduce((a, x) => a + x.capex, 0)
  const ret5 = H.reduce((a, x) => a + x.dividends + x.buybacks, 0)
  const coreCapex = axCatalog.usecases.filter((u) => r12.config.usecases.includes(u.id)).reduce((a, u) => a + u.capex[1], 0)
  return [
    {
      id: 's0',
      title: '요약',
      status: '검토 중',
      blocks: [
        {
          kind: 'list',
          sentences: [
            `DEMO-S1의 2025년 ROIC는 ${pct(L.roic)}로 WACC ${pct(L.wacc)}보다 ${gap(L.roic - L.wacc)} 낮고, 시장 PBR은 ${mult(L.pbr)}다 [FIN-2025].`,
            `AX 우선 과제 6개만 실행하면 런레이트 내재 PBR 중앙값은 ${mult(r12.summary.pbr_runrate.p50)}이고 1.0배 이상일 확률은 ${pct(r12.prob.pbr_ge_1, 0)}다 [RUN-261013-0412].`,
            `AX 전체에 비영업자산 현금화와 자본비용 ${bp(r17.config.wacc_bp)}를 더한 통합안에서는 중앙값이 ${mult(r17.summary.pbr_runrate.p50)}, 1.0배 이상 확률이 ${pct(r17.prob.pbr_ge_1, 0)}로 오른다 [RUN-261013-0417].`,
            `통합안의 가치 증분 중앙값은 ${won(r17.summary.d_equity_pv.p50!)}이며, 시세·TC 약세(영업이익률 ${pp(r19.config.margin_shift)})에서도 AX 프로그램 NPV가 양(+)일 확률은 ${pct(r19.prob.npv_positive, 0)}다 [RUN-261013-0417][RUN-261013-0419].`,
            '과제 효과는 모두 D등급 가정이므로 사업장 데이터로 보정하기 전까지 범위로만 인용한다.',
          ],
        },
      ],
    },
    {
      id: 's1',
      title: '1. 기업개요',
      status: '확정',
      blocks: [
        {
          kind: 'p',
          sentences: [
            'DEMO-S1은 아연·연 제련을 중심으로 귀금속·부산물, 동·기타 비철, 자원순환, 신에너지·소재의 5개 부문을 가진 가상 비철 제련사다.',
            `2025년 매출은 ${jo(L.revenue)}원, 영업이익률은 ${pct(L.op_margin)}다 [FIN-2025].`,
          ],
        },
      ],
    },
    {
      id: 's2',
      title: '2. 현황진단',
      status: '검토 중',
      blocks: [
        {
          kind: 'p',
          sentences: [
            `ROIC는 ${F.year}년 ${pct(F.roic)}에서 ${L.year}년 ${pct(L.roic)}로 낮아졌고, 5개 연도 모두 WACC를 밑돌았다 [FIN-2021][FIN-2025].`,
            `그 결과 2025년 경제적 이익은 ${won(L.eva)}이며, 이 상태에서는 성장 투자가 가치를 줄인다 [FIN-2025].`,
          ],
        },
        {
          kind: 'p',
          sentences: [
            `피어 10개사의 PBR–ROE 회귀로 본 적정 PBR은 ${mult(s1.peers.fit.implied_pbr)}로 시장 PBR ${mult(s1.peers.self.pbr)}보다 높다 [PEER-REG].`,
            `시가가 내재한 장기 ROIC는 ${pct(s1.valuation.reverse.implied_roic, 2)}로 현재 ${pct(s1.valuation.reverse.current_roic, 2)}보다 낮아, 시장은 수익성이 더 나빠진다고 보고 있다 [REV-DCF].`,
          ],
        },
        {
          kind: 'p',
          sentences: [
            `부문별로는 신에너지·소재의 경제적 이익이 ${won(energy.ep)}으로 가장 낮고, 귀금속·부산물만 ${won(precious.ep)}의 양(+)의 경제적 이익을 낸다 [SEG-2025].`,
            `최근 5년 설비투자는 ${joWon(capex5)}, 주주환원은 ${won(ret5)}이었다 [FIN-5Y].`,
          ],
        },
      ],
    },
    {
      id: 's3',
      title: '3. 목표설정',
      status: '초안',
      blocks: [
        {
          kind: 'p',
          sentences: [
            '1차 목표는 2028년까지 ROIC를 WACC 이상으로 올리는 것이다.',
            `통합안 계획(모든 과제 성공) 기준 런레이트 ROIC는 ${pct(r17.plan.roic)}, 내재 PBR은 ${mult(r17.plan.pbr)}다 [RUN-261013-0417].`,
            '목표는 중앙값이 아니라 범위와 확률로 공시하고, 분기마다 실측과 비교해 갱신한다.',
          ],
        },
      ],
    },
    {
      id: 's4',
      title: '4. 계획 및 이행평가',
      status: '초안',
      blocks: [
        {
          kind: 'p',
          sentences: [
            `우선 과제 6개의 최빈 투자비 합계는 ${won(coreCapex)}이다 [AX-CAT].`,
            `AX 전체 11개 과제의 프로그램 NPV 중앙값은 ${won(r15.summary.npv.p50!)}이다 [RUN-261013-0415].`,
          ],
        },
        {
          kind: 'table',
          table: {
            head: ['시나리오', '내재 PBR P50', 'PBR ≥ 1.0', '가치 증분 P50'],
            rows: s1.scenarios.map((sc) => [`${sc.id} ${sc.name}`, mult(sc.pbr_p50), pct(sc.p_pbr_ge_1, 0), eok(sc.d_equity_pv_p50)]),
          },
        },
        {
          kind: 'table',
          table: {
            head: ['이행 KPI', '측정 주기', '책임', '연결 과제'],
            rows: [
              ['전력 원단위(kWh/t-Zn)', '월', '생산', 'AX-03 · AX-09'],
              ['비계획 정지시간', '월', '설비', 'AX-04'],
              ['유가금속 회수율', '월', '생산', 'AX-05'],
              ['재고일수', '분기', '공급망', 'AX-07'],
              ['ROIC − WACC', '분기', '재무', '전체'],
            ],
          },
        },
      ],
    },
    {
      id: 's5',
      title: '5. 소통',
      status: '작성 전',
      blocks: [
        {
          kind: 'p',
          sentences: [
            '투자자 소통은 ROIC–WACC 격차를 줄이는 목표와 재투자 허들, 비영업자산 처분 원칙, 환원 정책을 중심으로 한다.',
            '수치 목표는 범위로 제시하고, 달성 경로의 가정을 함께 공개한다.',
          ],
        },
      ],
    },
    {
      id: 's6',
      title: '부록 · 가정·방법·한계',
      status: '검토 중',
      blocks: [
        {
          kind: 'note',
          note: `가치 동인 공식(EV = IC×(ROIC−g)/(WACC−g)), 몬테카를로 N=10,000(seed 42), 과제 성공 여부 베르누이 추출, 효과·투자비 삼각분포, 과제 간 독립. 비영업자산 인식률 ${pct(s1.base.nonop_recognition, 0)}(D). 데이터는 전부 합성(SYN)이다.`,
        },
      ],
    },
  ]
}

function kzReport(): Section[] {
  return [
    { id: 'k0', title: '요약', status: '작성 전', blocks: [{ kind: 'note', note: '진단·시나리오 결과가 나온 뒤 작성한다.' }] },
    { id: 'k1', title: '1. 기업개요', status: '데이터 대기', blocks: [{ kind: 'note', note: '사업보고서 연동 후 작성(사업 영역·부문 구성).' }] },
    { id: 'k2', title: '2. 현황진단 · 재무', status: '데이터 대기', blocks: [{ kind: 'note', note: 'OpenDART 재무 5개년 적재 후 자동 생성되는 표·차트 위에 서술한다.' }] },
    {
      id: 'k3',
      title: '2.4 현황진단 · 지배구조·자본배분 쟁점(주장 레지스터 기준)',
      status: '초안',
      blocks: [
        {
          kind: 'p',
          sentences: [
            '이 절은 공개된 당사자 자료와 보도에 나온 주장을 정리한 것이며, 1차 근거로 확인한 사실이 아니다.',
            '영풍·MBK파트너스 성명서는 국민연금이 최윤범 회장 재선임 안건에 찬성하지 않았고 회사 측 감사위원 후보 2명에 반대했다고 밝힌다 [CLM-006][CLM-009].',
            '발행 주체가 표기되지 않은 성명서는 회사 자금 약 800억원이 원아시아파트너스 운용 펀드를 거쳐 회장의 개인 투자 대상과 같은 회사들에 투자됐다고 주장한다 [CLM-002].',
            'KBS는 공정위가 해외 계열사를 이용한 순환출자 형성이 탈법 행위라는 잠정 결론을 내리고 심사보고서를 상정했다고 보도했다 [CLM-014].',
            'TMC 투자 금액은 출처마다 다르다. Iceberg Research는 8,500만 달러라고, CORI 보도자료는 약 1,800억원이라고 적는다 [CLM-017][CLM-021].',
            '회사 측 입장은 KBS와 CORI가 인용한 범위에서만 확보했으며, 나머지 사안의 반론은 수집하지 못했다 [CLM-016][CLM-023].',
          ],
        },
        {
          kind: 'note',
          note: '위 주장은 의결권 행사 내역, 출자 공시, 공정위 의결서 등 1차 근거를 확보하기 전까지 가설 H4·H5·H6·H8의 검증 입력으로만 쓴다.',
        },
      ],
    },
    { id: 'k4', title: '3. 목표설정', status: '작성 전', blocks: [] },
    { id: 'k5', title: '4. 계획 및 이행평가', status: '작성 전', blocks: [] },
    { id: 'k6', title: '5. 소통', status: '작성 전', blocks: [] },
  ]
}

const BLOCKED: Record<'kz' | 's1', { at: string; text: string; fixed: string }[]> = {
  s1: [
    {
      at: '요약 · v0.6',
      text: `통합안의 런레이트 PBR 중앙값은 0.90x다 [RUN-261013-0417].`,
      fixed: '실행 결과 값으로 재작성',
    },
  ],
  kz: [
    {
      at: '§2.4 · v0.1',
      text: '회사 자금 1,000억원 이상이 회장 개인 투자와 연결된 구조에 투입됐다 [CLM-004].',
      fixed: "발화 주체를 밝힌 '…라고 주장한다' 형식으로 재작성하거나 삭제",
    },
  ],
}

function Sentence({ text, verdict, wid }: { text: string; verdict: Verdict; wid: string }) {
  const parts = text.split(/(\[[A-Z]{1,5}-[0-9A-Z][0-9A-Z\-#.]*\])/g)
  return (
    <span>
      {parts.map((p, i) => {
        const m = p.match(/^\[(.+)\]$/)
        if (!m) return <Fragment key={i}>{p}</Fragment>
        const ref = m[1]
        const to = ref.startsWith('RUN-') ? `/w/${wid}/runs/${ref}` : ref.startsWith('CLM-') ? `/w/kz/claims?focus=${ref}` : ref.startsWith('FIN') ? `/w/${wid}/financials` : `/w/${wid}/diagnostics`
        return (
          <Link key={i} to={to} className="chip accent mono" style={{ margin: '0 2px', height: 18, fontSize: 10 }}>
            {ref}
          </Link>
        )
      })}
      <span title={verdict.ok ? `검증 통과 · 수치 ${verdict.mentions.length}개` : verdict.details.join(' / ')} style={{ marginLeft: 3, verticalAlign: -2, display: 'inline-flex' }}>
        {verdict.ok ? <CircleCheck size={12} color="var(--pos)" /> : <CircleX size={12} color="var(--neg)" />}
      </span>{' '}
    </span>
  )
}

export default function Report() {
  const { workspace } = useShell()
  const isKz = workspace.id === 'kz'
  const sections = useMemo(() => (isKz ? kzReport() : s1Report()), [isKz])
  const facts = useMemo(() => (isKz ? buildKzFacts() : buildS1Facts()), [isKz])
  const verdicts = useMemo(() => {
    const out: Record<string, Verdict> = {}
    for (const sec of sections) for (const b of sec.blocks) for (const s of b.sentences ?? []) out[s] = verifySentence(s, facts)
    return out
  }, [sections, facts])
  const all = Object.values(verdicts)
  const numeric = all.filter((v) => v.mentions.length)
  const failed = all.filter((v) => !v.ok)
  const [focus, setFocus] = useState(sections.find((s) => s.blocks.some((b) => b.sentences?.length))?.id ?? sections[0].id)
  const focusSec = sections.find((s) => s.id === focus) ?? sections[0]
  const stages = ['작성', '내부 검토', '품질 게이트', '승인']
  const stageIdx = isKz ? 0 : 1

  return (
    <div className="page">
      <PageHeader
        eyebrow={
          <>
            <span className="mono">{isKz ? 'RPT-KZ · v0.1' : 'RPT-S1 · v0.7'}</span>
            {!isKz && <GradeChip grade="SYN" />}
          </>
        }
        title={isKz ? '고려아연 기업가치 제고 진단 보고서' : 'DEMO-S1 기업가치 제고 진단 보고서'}
        desc="밸류업 공시의 일반 구성(기업개요 · 현황진단 · 목표설정 · 계획 및 이행평가 · 소통)을 따릅니다. 수치가 들어간 문장은 근거 ID가 있어야 하고, 검증기를 통과해야 저장됩니다."
        meta={
          <>
            <span className="row">
              <ShieldCheck size={13} /> {VERIFIER_VERSION}
            </span>
            <span>
              문장 {all.length} · 수치 문장 {numeric.length} · 통과 {all.length - failed.length} · 차단 {failed.length}
            </span>
            <span>의뢰자·목적 고지 포함</span>
          </>
        }
        actions={
          <>
            <Button icon={<Download size={14} />}>DOCX</Button>
            <Button icon={<Download size={14} />}>PDF</Button>
            <Button variant="primary" icon={<Send size={14} />} disabled={isKz || failed.length > 0}>
              품질 게이트 요청
            </Button>
          </>
        }
      />
      <div className="stepper">
        {stages.map((s, i) => (
          <div key={s} className={i < stageIdx ? 'step done' : i === stageIdx ? 'step current' : 'step'}>
            <span className="k">{String(i + 1).padStart(2, '0')}</span>
            <span className="t">{s}</span>
            <span className="s">{i < stageIdx ? '완료' : i === stageIdx ? '진행 중' : '대기'}</span>
          </div>
        ))}
      </div>
      <div className="grid" style={{ gridTemplateColumns: '220px minmax(0,1fr) 300px' }}>
        <Panel flush title="목차" style={{ alignSelf: 'start', position: 'sticky', top: 64 }}>
          <div className="list">
            {sections.map((s) => {
              const vs = s.blocks.flatMap((b) => b.sentences ?? []).map((t) => verdicts[t])
              const bad = vs.filter((v) => !v.ok).length
              return (
                <button
                  key={s.id}
                  className="list-item"
                  style={{ gridTemplateColumns: 'minmax(0,1fr) auto', textAlign: 'left', background: s.id === focus ? 'var(--accent-soft)' : 'transparent', border: 0, borderBottom: '1px solid var(--line)', cursor: 'pointer' }}
                  onClick={() => {
                    setFocus(s.id)
                    document.getElementById('sec-' + s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }}
                >
                  <span className="t small">{s.title}</span>
                  <span className="row" style={{ gap: 4 }}>
                    {vs.length > 0 && <span className={'mono tiny ' + (bad ? 'neg' : 'pos')}>{vs.length - bad}/{vs.length}</span>}
                    <Dot tone={s.status === '확정' ? 'pos' : s.status === '검토 중' ? 'accent' : s.status === '초안' ? 'info' : s.status === '데이터 대기' ? 'warn' : undefined} />
                  </span>
                </button>
              )
            })}
          </div>
        </Panel>

        <article className="panel" style={{ padding: '36px 44px', maxWidth: 820, justifySelf: 'center', width: '100%', lineHeight: 1.85, fontSize: 13.5 }}>
          <div className="stack tight" style={{ borderBottom: '1px solid var(--line)', paddingBottom: 16, marginBottom: 18 }}>
            <div className="tiny muted mono">{isKz ? 'ENG-26-007 · 초안 · 대외비' : 'DEMO-S1 · 시연용 · 합성 데이터'}</div>
            <h2 style={{ fontSize: 20, letterSpacing: '-0.02em' }}>{isKz ? '고려아연 기업가치 제고 진단' : 'DEMO-S1 기업가치 제고 진단'}</h2>
            <Callout tone={isKz ? 'warn' : 'info'}>
              <b>의뢰자·목적 고지.</b> 의뢰 {workspace.client} ({workspace.clientRelation}). 본 보고서는 경영 개선 분석이며 특정 증권의 매매를 권하지 않는다. 의뢰자에게 불리한 결과도 같은 방법론과 형식으로 기술한다.
            </Callout>
          </div>
          {sections.map((sec) => (
            <section key={sec.id} id={'sec-' + sec.id} style={{ marginBottom: 22, scrollMarginTop: 70 }} onMouseEnter={() => setFocus(sec.id)}>
              <h3 className="row" style={{ fontSize: 15, marginBottom: 8, gap: 8 }}>
                {sec.title}
                <Chip tone={sec.status === '확정' ? 'pos' : sec.status === '검토 중' ? 'accent' : sec.status === '데이터 대기' ? 'warn' : 'neutral'}>{sec.status}</Chip>
              </h3>
              {sec.blocks.length === 0 && <p className="muted small">작성 전</p>}
              {sec.blocks.map((b, i) => {
                if (b.kind === 'note')
                  return (
                    <p key={i} className="small ink2" style={{ background: 'var(--surface-2)', padding: '8px 12px', borderRadius: 6, marginBottom: 10 }}>
                      {b.note}
                    </p>
                  )
                if (b.kind === 'table' && b.table)
                  return (
                    <div key={i} className="tbl-wrap" style={{ margin: '8px 0 14px', border: '1px solid var(--line)', borderRadius: 6 }}>
                      <table className="tbl dense">
                        <thead>
                          <tr>
                            {b.table.head.map((h, j) => (
                              <th key={h} className={j > 0 ? 'num' : undefined}>
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {b.table.rows.map((row, j) => (
                            <tr key={j}>
                              {row.map((c, k) => (
                                <td key={k} className={k > 0 ? 'num' : undefined}>
                                  {c}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )
                if (b.kind === 'list')
                  return (
                    <ul key={i} style={{ paddingLeft: 18, marginBottom: 10, display: 'grid', gap: 4 }}>
                      {b.sentences!.map((s) => (
                        <li key={s}>
                          <Sentence text={s} verdict={verdicts[s]} wid={workspace.id} />
                        </li>
                      ))}
                    </ul>
                  )
                return (
                  <p key={i} style={{ marginBottom: 10 }}>
                    {b.sentences!.map((s) => (
                      <Sentence key={s} text={s} verdict={verdicts[s]} wid={workspace.id} />
                    ))}
                  </p>
                )
              })}
            </section>
          ))}
        </article>

        <div className="stack" style={{ alignSelf: 'start', position: 'sticky', top: 64 }}>
          <Panel title="검증" sub={focusSec.title}>
            <div className="stack tight">
              {focusSec.blocks
                .flatMap((b) => b.sentences ?? [])
                .map((s) => {
                  const v = verdicts[s]
                  return (
                    <div key={s} className="row small" style={{ alignItems: 'flex-start' }}>
                      {v.ok ? <CircleCheck size={13} color="var(--pos)" style={{ marginTop: 3 }} /> : <CircleX size={13} color="var(--neg)" style={{ marginTop: 3 }} />}
                      <span className="ink2">
                        {v.code === 'PASS' ? (v.mentions.length ? `수치 ${v.mentions.length}개 일치 · 인용 ${v.cites.length}` : v.cites.length ? `인용 ${v.cites.length} · 귀속 확인` : '수치·인용 없음') : v.details[0]}
                      </span>
                    </div>
                  )
                })}
              {!focusSec.blocks.some((b) => b.sentences?.length) && <span className="muted small">검증할 문장이 없습니다.</span>}
            </div>
          </Panel>
          <Panel title="차단 이력" sub="검증기가 막은 문장">
            <div className="stack">
              {BLOCKED[workspace.id].map((b) => {
                const v = verifySentence(b.text, facts)
                return (
                  <div key={b.text} className="stack tight">
                    <div className="row between tiny muted">
                      <span className="mono">{b.at}</span>
                      <Chip tone="neg">{v.code}</Chip>
                    </div>
                    <div className="small" style={{ textDecoration: 'line-through', color: 'var(--ink-3)' }}>
                      {b.text}
                    </div>
                    <div className="tiny neg">{v.details[0]}</div>
                    <div className="tiny" style={{ color: 'var(--accent-ink)' }}>→ {b.fixed}</div>
                  </div>
                )
              })}
            </div>
          </Panel>
          <Panel title="검토 의견" actions={<MessageSquare size={14} className="muted" />}>
            <div className="stack">
              {(isKz
                ? [
                    ['QR', '§2.4 회사 측 반론 수집 계획을 같은 절에 명시할 것.'],
                    ['JK', '의뢰자 고지 문구는 표지와 각 장 첫머리에 반복.'],
                  ]
                : [
                    ['QR', '§2 피어 선정 기준을 부록에 추가. 회귀 결과가 피어 구성에 민감함.'],
                    ['SY', '§4 시나리오 표에 P10–P90 범위 열 추가 검토.'],
                    ['DH', '비영업자산 인식률 60% 근거 사례 보강 예정.'],
                  ]
              ).map(([who, text]) => (
                <div key={text} className="row small" style={{ alignItems: 'flex-start' }}>
                  <Avatar initials={who} />
                  <span className="ink2">{text}</span>
                </div>
              ))}
            </div>
          </Panel>
          {isKz && (
            <Callout tone="info">
              <SectionLabel>주장 문장 규칙</SectionLabel>
              C등급 출처만 인용한 문장은 발화 주체가 드러나야 통과합니다. 문서 {kz.documents.length}건 중 {kz.documents.filter((d) => d.grade === 'C').length}건이 C등급입니다.
            </Callout>
          )}
        </div>
      </div>
    </div>
  )
}
