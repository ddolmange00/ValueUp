import { ArrowRight, Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { kz, s1 } from '../data'
import { PHASES, WORKSPACES } from '../data/workspaces'
import { dt, mult } from '../lib/format'
import { Button, Callout, Chip, Panel, PageHeader, Progress } from '../components/ui'
import { useShell } from '../app/context'

export default function Engagements() {
  const nav = useNavigate()
  const { setWorkspaceId } = useShell()
  const rows = [
    {
      ws: WORKSPACES.kz,
      data: `문서 ${kz.documents.length} · 주장 ${kz.claims.length} · 재무 대기`,
      last: kz.run.finished_at,
      lastWhat: `${kz.run.id} 문서 처리`,
      headline: '재무 연동 전',
    },
    {
      ws: WORKSPACES.s1,
      data: `합성 재무 5Y · 실행 ${s1.scenarios.length}건`,
      last: '2026-10-13T04:19:00Z',
      lastWhat: 'RUN-261013-0419 하방 점검',
      headline: `통합안 PBR P50 ${mult(s1.runs['RUN-261013-0417'].summary.pbr_runrate.p50)}`,
    },
  ]
  return (
    <div className="page">
      <PageHeader
        eyebrow="ValueUp Studio"
        title="엔게이지먼트"
        desc="워크스페이스마다 데이터, 모델 실행, 리포트가 분리됩니다. 고객 자료는 해당 워크스페이스 밖으로 나가지 않습니다."
        actions={
          <Button variant="primary" icon={<Plus size={14} />} disabled title="권한: 파트너">
            새 엔게이지먼트
          </Button>
        }
      />
      <Panel flush title="진행 중" sub="2건">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>코드</th>
                <th>엔게이지먼트</th>
                <th>의뢰 · 관계</th>
                <th style={{ width: 220 }}>단계</th>
                <th>데이터</th>
                <th>최근 활동</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ ws, data, last, lastWhat, headline }) => (
                <tr
                  key={ws.id}
                  className="clickable"
                  onClick={() => {
                    setWorkspaceId(ws.id)
                    nav(`/w/${ws.id}`)
                  }}
                >
                  <td className="mono small">{ws.code}</td>
                  <td>
                    <div className="strong">{ws.name}</div>
                    <div className="sub">{ws.target}</div>
                  </td>
                  <td>
                    <div>{ws.client}</div>
                    <div className="sub">{ws.clientRelation}</div>
                  </td>
                  <td>
                    <div className="row small" style={{ justifyContent: 'space-between' }}>
                      <span>{PHASES[ws.phase]}</span>
                      <span className="mono muted">
                        {ws.phase + 1}/{PHASES.length}
                      </span>
                    </div>
                    <Progress value={(ws.phase + 1) / PHASES.length} />
                  </td>
                  <td>
                    <div className="row wrap" style={{ gap: 4 }}>
                      {ws.mode === 'synthetic' ? <Chip tone="warn">합성 데이터</Chip> : <Chip tone="accent">실데이터</Chip>}
                      <span className="small">{data}</span>
                    </div>
                    <div className="sub">{headline}</div>
                  </td>
                  <td>
                    <div className="small">{lastWhat}</div>
                    <div className="sub mono">{dt(last)}</div>
                  </td>
                  <td>
                    <Link to={`/w/${ws.id}`} className="btn ghost sm" onClick={(e) => e.stopPropagation()}>
                      열기 <ArrowRight size={13} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="grid g2">
        <Callout tone="info">
          <b>독립성 정책.</b> 의뢰자가 분석 대상에 이해관계가 있으면 산출물 첫 장에 의뢰자와 목적을 적고, 의뢰자에게 불리한 결과도 같은 방법론과 형식으로 보고합니다. 결과물은 경영 개선 분석으로 한정하며 증권 매매를 권하지
          않습니다.
        </Callout>
        <Callout>
          <b>데이터 격리.</b> 고객 비공개 자료는 계약 이후 워크스페이스별 저장소에만 들어가며 모델 학습에 쓰지 않습니다. 계약 종료 시 인덱스·캐시·어댑터를 함께 파기합니다.
        </Callout>
      </div>
    </div>
  )
}
