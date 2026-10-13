import { ChevronDown, Link2, ShieldCheck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useShell } from '../app/context'
import { kz, s1 } from '../data'
import { AUDIT, verifyChain, type AuditEvent } from '../data/audit'
import { dt, mult, shortHash } from '../lib/format'
import { Callout, Chip, Dot, PageHeader, Panel, Segmented, Stat } from '../components/ui'

const KIND_LABEL: Record<AuditEvent['actorKind'], string> = { user: '사람', system: '시스템', model: '모델' }

function Lineage({ wid }: { wid: 'kz' | 's1' }) {
  const steps =
    wid === 's1'
      ? [
          { k: '리포트 문장', v: `RPT-S1 v0.7 §요약 · "통합안 중앙값 ${mult(s1.runs['RUN-261013-0417'].summary.pbr_runrate.p50)}"`, s: '검증기 통과 · 수치 1개 일치' },
          { k: '실행', v: 'RUN-261013-0417 · summary.pbr_runrate.p50', s: 'engine-0.4.1 · N=10,000 · seed 42' },
          { k: '입력: 과제', v: 'contracts/ax-catalog.json · ax-catalog-0.3', s: '효과 계수 D등급 11개' },
          { k: '입력: 기준선', v: 'contracts/demo-s1-base.json · SNAP-SYN-0003', s: 'WACC는 CAPM 구성에서 산출' },
          { k: '원천', v: '합성 재무 생성기 · services/scripts/build_fixtures.py', s: '정합성 검사 14/14' },
        ]
      : (() => {
          const d = kz.documents.find((x) => x.id === 'DOC-C1E473')!
          return [
            { k: '리포트 문장', v: 'RPT-KZ v0.1 §2.4 · "Iceberg Research는 8,500만 달러라고…"', s: '검증기 통과 · 귀속 표현 확인' },
            { k: '주장', v: 'CLM-017 · 상충(CLM-021과 금액 불일치)', s: '주석 kz-gold-0.1' },
            { k: '문서', v: `${d.id} p.1 · ${d.publisher}`, s: `등급 ${d.grade} · 공매도 포지션 고지` },
            { k: '처리', v: `${kz.run.id} · ${kz.run.pipeline_version}`, s: `${dt(kz.run.finished_at)}` },
            { k: '원본', v: `sha256 ${shortHash(d.sha256, 16)}…`, s: '로컬 저장소 data/raw/kz' },
          ]
        })()
  return (
    <Panel title="수치 계보" sub="한 숫자가 어디서 왔는지 끝까지 따라갑니다">
      <ol className="timeline">
        {steps.map((st, i) => (
          <li key={st.k} className="tl-item">
            <Dot tone={i === 0 ? 'accent' : undefined} />
            <div>
              <div className="tiny muted">{st.k}</div>
              <div className="t">{st.v}</div>
              <div className="s">{st.s}</div>
              {i < steps.length - 1 && <ChevronDown size={12} className="faint" />}
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  )
}

export default function Audit() {
  const { workspace } = useShell()
  const events = AUDIT[workspace.id]
  const [kind, setKind] = useState<'all' | AuditEvent['actorKind']>('all')
  const broken = useMemo(() => verifyChain(events), [events])
  const rows = events.filter((e) => kind === 'all' || e.actorKind === kind)
  return (
    <div className="page">
      <PageHeader
        eyebrow={<span className="mono">{workspace.code}</span>}
        title="감사 추적"
        desc="데이터 수신부터 실행, 리포트 편집, 검증기 차단까지 모든 변경을 시간순으로 남깁니다. 각 기록은 직전 기록의 해시를 포함해 사후 수정이 드러납니다."
      />
      <div className="stats">
        <Stat label="기록" value={events.length} />
        <Stat label="사람 · 시스템 · 모델" value={`${events.filter((e) => e.actorKind === 'user').length} · ${events.filter((e) => e.actorKind === 'system').length} · ${events.filter((e) => e.actorKind === 'model').length}`} />
        <Stat label="검증기 차단" value={events.filter((e) => e.action === '문장 차단').length} />
        <Stat
          label="체인 무결성"
          value={broken === -1 ? <span className="pos">통과</span> : <span className="neg">불일치</span>}
          sub={<span className="row" style={{ gap: 4 }}><ShieldCheck size={12} /> FNV-1a 64 · 브라우저에서 재계산</span>}
        />
      </div>
      <div className="grid g-main-side">
        <Panel
          flush
          title={
            <Segmented
              value={kind}
              onChange={setKind}
              options={[
                { id: 'all', label: '전체' },
                { id: 'user', label: '사람' },
                { id: 'system', label: '시스템' },
                { id: 'model', label: '모델' },
              ]}
            />
          }
        >
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>시각 (KST)</th>
                  <th>주체</th>
                  <th>작업 · 대상</th>
                  <th>내용</th>
                  <th>해시</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.id}>
                    <td className="mono small nowrap">{dt(e.at)}</td>
                    <td className="nowrap">
                      <div className="row" style={{ gap: 6 }}>
                        <Dot tone={e.tone} />
                        {e.actor}
                      </div>
                      <div className="sub">{KIND_LABEL[e.actorKind]}</div>
                    </td>
                    <td>
                      <div className="strong">{e.action}</div>
                      <div className="sub mono">{e.object}</div>
                    </td>
                    <td className="small ink2" style={{ maxWidth: 320 }}>
                      {e.detail}
                    </td>
                    <td className="mono tiny nowrap">
                      <div title={e.hash}>{e.hash.slice(0, 10)}</div>
                      <div className="faint row" style={{ gap: 3 }} title={e.prev}>
                        <Link2 size={10} />
                        {e.prev.slice(0, 10)}
                      </div>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="muted small" style={{ textAlign: 'center', padding: 24 }}>
                      해당 주체의 기록이 없습니다{kind === 'model' ? ' · 로컬 모델 연결 전' : ''}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
        <div className="stack">
          <Lineage wid={workspace.id} />
          <Callout>
            <b>보존.</b> 감사 기록은 워크스페이스가 보관 처리된 뒤에도 계약 기간 + 5년 보존합니다. 고객 원본 파일 파기와 별개입니다.
          </Callout>
          <Chip outline mono>
            {events[events.length - 1]?.id} … {events[0]?.id}
          </Chip>
        </div>
      </div>
    </div>
  )
}
