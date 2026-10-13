import { ArrowRight, FileText, Play, ScrollText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useShell } from '../app/context'
import { kz, s1 } from '../data'
import { PHASES } from '../data/workspaces'
import { AUDIT } from '../data/audit'
import { HYPOTHESES } from '../data/hypotheses'
import { CLAIM_STATUS } from '../data/labels'
import { dt, eok, mult, pct, pp } from '../lib/format'
import { Avatar, Button, Callout, Chip, Dot, GradeChip, PageHeader, Panel, Progress, Stat } from '../components/ui'
import type { Grade } from '../domain/types'

function Flow({ steps }: { steps: { k: string; v: string; s: string; to?: string }[] }) {
  return (
    <div className="flow">
      {steps.map((st) => (
        <Link key={st.k} to={st.to ?? '#'} className="flow-step">
          <span className="k">{st.k}</span>
          <span className="v">{st.v}</span>
          <span className="s">{st.s}</span>
        </Link>
      ))}
    </div>
  )
}

export default function Home() {
  const { workspace: ws } = useShell()
  const isKz = ws.id === 'kz'
  const base = `/w/${ws.id}`
  const hyps = HYPOTHESES[ws.id]
  const last = s1.history[s1.history.length - 1]
  const full = s1.runs['RUN-261013-0417']

  const flow = isKz
    ? [
        { k: '데이터 소스', v: '8', s: '연동 1 · 대기 7', to: `${base}/sources` },
        { k: '문서', v: String(kz.documents.length), s: `C등급 ${kz.documents.filter((d) => d.grade === 'C').length}건`, to: `${base}/documents` },
        { k: '청크', v: String(kz.run.chunks), s: `평균 ${Math.round(kz.run.chunk_chars_mean)}자`, to: `${base}/pipeline` },
        { k: '주장', v: String(kz.claims.length), s: '확인됨 0 · 상충 2', to: `${base}/claims` },
        { k: '가설', v: String(hyps.length), s: '데이터 대기 3', to: `${base}/hypotheses` },
        { k: '시뮬레이션', v: '0', s: '재무 연동 후', to: `${base}/scenarios` },
        { k: '리포트', v: '1/7', s: '섹션 초안', to: `${base}/report` },
      ]
    : [
        { k: '데이터 소스', v: '4', s: '합성', to: `${base}/sources` },
        { k: '재무', v: '5Y', s: '2021–2025', to: `${base}/financials` },
        { k: '피어', v: '10', s: `R² ${s1.peers.fit.r2.toFixed(2)}`, to: `${base}/diagnostics` },
        { k: 'AX 과제', v: '11', s: '효과 계수 D', to: `${base}/scenarios` },
        { k: '가설', v: String(hyps.length), s: `채택 ${hyps.filter((h) => h.status === '채택').length}`, to: `${base}/hypotheses` },
        { k: '시뮬레이션', v: String(s1.scenarios.length), s: 'N=10,000 × 4', to: `${base}/runs/RUN-261013-0417` },
        { k: '리포트', v: '7/7', s: '품질 게이트 대기', to: `${base}/report` },
      ]

  const gradeCount = (g: Grade) => kz.documents.filter((d) => d.grade === g).length
  const statusCount = Object.keys(CLAIM_STATUS).map((k) => ({ k, n: kz.claims.filter((c) => c.status === k).length })).filter((x) => x.n > 0)

  return (
    <div className="page">
      <PageHeader
        eyebrow={
          <>
            <span className="mono">{ws.code}</span>
            <Chip tone={isKz ? 'warn' : 'neutral'}>{ws.clientRelation}</Chip>
          </>
        }
        title={ws.name}
        desc={ws.purpose}
        meta={
          <>
            <span>대상 {ws.target}</span>
            <span>의뢰 {ws.client}</span>
            <span className="mono">
              {ws.snapshot} · {dt(ws.snapshotAt)}
            </span>
          </>
        }
        actions={
          <>
            <Link to={`${base}/report`} className="btn">
              <ScrollText size={14} /> 리포트
            </Link>
            {isKz ? (
              <Link to={`${base}/documents`} className="btn primary">
                <FileText size={14} /> 문서 처리 결과
              </Link>
            ) : (
              <Link to={`${base}/scenarios`} className="btn primary">
                <Play size={14} /> 시나리오 실행
              </Link>
            )}
          </>
        }
      />

      <div className="stepper">
        {PHASES.map((p, i) => (
          <div key={p} className={i < ws.phase ? 'step done' : i === ws.phase ? 'step current' : 'step'}>
            <span className="k">{String(i + 1).padStart(2, '0')}</span>
            <span className="t">{p}</span>
            <span className="s">{i < ws.phase ? '완료' : i === ws.phase ? '진행 중' : '예정'}</span>
          </div>
        ))}
      </div>

      <div className="grid g-8-4">
        <Panel title="핵심 질문" sub="모든 가설·시나리오·권고는 이 질문에 대한 답으로 정리한다">
          <p style={{ fontSize: 15, lineHeight: 1.6, fontWeight: 500, maxWidth: '72ch' }}>{ws.keyQuestion}</p>
        </Panel>
        <Callout tone={isKz ? 'warn' : 'info'}>
          <b>의뢰자·목적 고지.</b> 의뢰 {ws.client} ({ws.clientRelation}). {isKz ? '불리한 결과도 같은 방법론으로 보고하며, 결과물은 경영 개선 분석에 한정한다.' : '시연용 가상 기업. 실제 의사결정에 사용하지 않는다.'}
        </Callout>
      </div>

      <Flow steps={flow} />

      {!isKz && (
        <div className="stats">
          <Stat label="시장 PBR (2025)" value={mult(last.pbr)} sub={<>장부 자기자본 {eok(last.book_equity)}</>} grade="SYN" />
          <Stat label="ROIC − WACC" value={pp(last.roic - last.wacc)} sub={<>ROIC {pct(last.roic)} · WACC {pct(last.wacc)}</>} grade="SYN" />
          <Stat label="경제적 이익(EVA)" value={eok(last.eva)} sub="2025 기말 IC 기준" grade="SYN" />
          <Stat label="통합안 내재 PBR P50" value={mult(full.summary.pbr_runrate.p50)} sub={<>1.0x 이상 확률 {pct(full.prob.pbr_ge_1, 0)}</>} grade="D" />
          <Stat label="통합안 가치 증분 P50" value={eok(full.summary.d_equity_pv.p50)} sub="AX NPV + 자본배분·자본비용" grade="D" />
        </div>
      )}

      <div className="grid g-7-5">
        <Panel flush title="워크스트림" sub={`${ws.workstreams.length}개`}>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>워크스트림</th>
                  <th>담당</th>
                  <th style={{ width: 160 }}>진척</th>
                  <th>다음 작업</th>
                </tr>
              </thead>
              <tbody>
                {ws.workstreams.map((w) => (
                  <tr key={w.id}>
                    <td className="mono small nowrap">{w.id}</td>
                    <td>
                      <div className="strong">{w.name}</div>
                      <div className="sub">{w.status}</div>
                    </td>
                    <td>
                      <Avatar initials={w.owner} />
                    </td>
                    <td>
                      <div className="row small" style={{ justifyContent: 'space-between' }}>
                        <span className="mono">{Math.round(w.progress * 100)}%</span>
                      </div>
                      <Progress value={w.progress} tone={w.tone === 'warn' ? 'warn' : w.tone === 'pos' ? 'pos' : w.tone === 'neutral' ? 'neutral' : undefined} />
                    </td>
                    <td className="small">{w.next}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="데이터 준비도" sub={isKz ? '정량 분석은 공시 재무 연동이 선행 조건' : '합성 데이터 세트'}>
          <div className="stack">
            {ws.readiness.map((r) => (
              <div key={r.source} className="stack tight">
                <div className="row between small">
                  <span className="strong">{r.source}</span>
                  <span className="mono muted">{r.have}</span>
                </div>
                <Progress value={Math.max(r.value, 0.02)} tone={r.tone === 'pos' ? 'pos' : r.tone === 'warn' ? 'warn' : r.tone === 'neg' ? 'neg' : 'neutral'} />
                <div className="tiny muted">{r.need}</div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="grid g3">
        {isKz ? (
          <Panel title="문서 등급 · 주장 상태" sub={`${kz.run.id}`} actions={<Link to={`${base}/claims`} className="btn ghost sm">레지스터 <ArrowRight size={13} /></Link>}>
            <div className="stack">
              <div className="row wrap" style={{ gap: 14 }}>
                {(['A', 'B', 'C', 'D'] as Grade[]).map((g) => (
                  <span key={g} className="row small">
                    <GradeChip grade={g} /> <span className="mono">{gradeCount(g)}</span>
                  </span>
                ))}
              </div>
              <div className="divider" />
              {statusCount.map(({ k, n }) => (
                <div key={k} className="row between small">
                  <span className="row">
                    <Dot tone={CLAIM_STATUS[k as keyof typeof CLAIM_STATUS].tone} />
                    {CLAIM_STATUS[k as keyof typeof CLAIM_STATUS].label}
                  </span>
                  <span className="mono">{n}</span>
                </div>
              ))}
            </div>
          </Panel>
        ) : (
          <Panel title="시나리오 요약" sub="N=10,000 · seed 42" actions={<Link to={`${base}/scenarios`} className="btn ghost sm">전체 <ArrowRight size={13} /></Link>}>
            <div className="stack">
              {s1.scenarios.map((sc) => (
                <Link key={sc.id} to={`${base}/runs/${sc.run_id}`} className="row between small">
                  <span>
                    <span className="mono muted">{sc.id}</span> {sc.name}
                  </span>
                  <span className="mono">
                    {mult(sc.pbr_p50)} · {pct(sc.p_pbr_ge_1, 0)}
                  </span>
                </Link>
              ))}
            </div>
          </Panel>
        )}
        <Panel title="리스크·유의사항">
          <div className="stack">
            {ws.risks.map((r) => (
              <div key={r.title} className="stack tight">
                <div className="row small strong">
                  <Dot tone={r.tone === 'neg' ? 'neg' : r.tone === 'warn' ? 'warn' : 'info'} />
                  {r.title}
                </div>
                <div className="small ink2">{r.body}</div>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="최근 활동" actions={<Link to={`${base}/audit`} className="btn ghost sm">감사 추적 <ArrowRight size={13} /></Link>}>
          <ul className="timeline">
            {AUDIT[ws.id].slice(0, 5).map((e) => (
              <li key={e.id} className="tl-item">
                <Dot tone={e.tone} />
                <div>
                  <div className="t">{e.action}</div>
                  <div className="s">
                    <span className="mono">{dt(e.at)}</span> · {e.actor}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      {isKz && (
        <div className="row">
          <Button variant="ghost" size="sm" disabled>
            팀 구성 {ws.members.length}명 · 권한 설정은 워크스페이스 설정에서
          </Button>
        </div>
      )}
    </div>
  )
}
