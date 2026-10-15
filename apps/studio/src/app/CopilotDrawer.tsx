import { ArrowUpRight, CircleCheck, CornerDownRight, Send, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { s1 } from '../data'
import { mult, pct } from '../lib/format'
import { Chip, Drawer } from '../components/ui'
import { useShell } from './context'

interface Turn {
  q: string
  a: ReactNode
  cites: { id: string; to: string }[]
  checks: string[]
  trace: string
}

function Cite({ id, to }: { id: string; to: string }) {
  return (
    <Link to={to} className="chip accent mono" style={{ margin: '0 2px' }}>
      {id}
    </Link>
  )
}

function threads(): Record<'kz' | 's1', Turn[]> {
  const core = s1.runs['RUN-261013-0412']
  const full = s1.runs['RUN-261013-0417']
  const r1 = '/w/s1/runs/RUN-261013-0412'
  const r3 = '/w/s1/runs/RUN-261013-0417'
  return {
    s1: [
      {
        q: 'AX 우선 과제 6개만으로 PBR 1.0배에 도달할 수 있나?',
        a: (
          <>
            <p>
              어렵습니다. 우선 과제 6개만 실행하면 런레이트 내재 PBR 중앙값은 <b className="tnum">{mult(core.summary.pbr_runrate.p50)}</b>이고 1.0배 이상일 확률은{' '}
              <b className="tnum">{pct(core.prob.pbr_ge_1, 0)}</b>입니다 <Cite id="RUN-261013-0412" to={r1} />.
            </p>
            <p>
              AX 전체에 비영업자산 4,000억원 현금화와 자본비용 −40bp를 더한 통합안에서는 중앙값이 <b className="tnum">{mult(full.summary.pbr_runrate.p50)}</b>, 1.0배 이상 확률이{' '}
              <b className="tnum">{pct(full.prob.pbr_ge_1, 0)}</b>로 올라갑니다 <Cite id="RUN-261013-0417" to={r3} />.
            </p>
            <p className="muted small">AX 효과 범위는 전부 D등급 가정입니다. 사업장 데이터로 보정하기 전에는 범위로만 인용하십시오.</p>
          </>
        ),
        cites: [
          { id: 'RUN-261013-0412', to: r1 },
          { id: 'RUN-261013-0417', to: r3 },
        ],
        checks: ['수치 4개 모두 실행 결과와 일치', '인용 2건 모두 등록된 실행 ID', '투자 권유 표현 없음'],
        trace: 'TR-8f2a41',
      },
    ],
    kz: [
      {
        q: 'TMC 투자 금액이 자료마다 다른데 어떻게 처리했나?',
        a: (
          <>
            <p>
              두 출처의 금액이 다릅니다. Iceberg Research는 TMC의 8-K를 인용해 8,500만 달러라고 쓰고 <Cite id="CLM-017" to="/w/kz/claims?focus=CLM-017" />, CORI 보도자료는 약 1,800억원이라고 씁니다{' '}
              <Cite id="CLM-021" to="/w/kz/claims?focus=CLM-021" />.
            </p>
            <p>
              차이가 생긴 이유는 아직 확인하지 못했습니다. 두 주장을 '상충' 상태로 두었고, 고려아연의 타법인 주식 취득 공시와 TMC 8-K 원문을 1차 근거로 수집 요청했습니다. 그 전까지 이 금액은 분석 입력으로 쓰지 않습니다.
            </p>
          </>
        ),
        cites: [
          { id: 'CLM-017', to: '/w/kz/claims?focus=CLM-017' },
          { id: 'CLM-021', to: '/w/kz/claims?focus=CLM-021' },
        ],
        checks: ['C등급 출처 문장에 발화 주체 명시', '상충 상태 주장을 사실로 쓰지 않음', '수치 2개 모두 주장 원문 수치와 일치'],
        trace: 'TR-3c90d7',
      },
      {
        q: '국민연금 의결 내용은 사실로 써도 되나?',
        a: (
          <>
            <p>
              아직은 안 됩니다. 이 내용은 영풍·MBK파트너스 성명서(C등급)에 나온 것입니다 <Cite id="CLM-006" to="/w/kz/claims?focus=CLM-006" />. 국민연금 의결권 행사 내역 공시로 확인하기 전까지는 '성명서에 따르면'
              형식으로만 쓸 수 있습니다.
            </p>
            <p>
              성명서가 의결을 '사실상 부정적 평가'로 읽은 부분은 당사자의 해석이라 리포트에 인용하지 않습니다 <Cite id="CLM-007" to="/w/kz/claims?focus=CLM-007" />.
            </p>
          </>
        ),
        cites: [
          { id: 'CLM-006', to: '/w/kz/claims?focus=CLM-006' },
          { id: 'CLM-007', to: '/w/kz/claims?focus=CLM-007' },
        ],
        checks: ['해석 문장과 사실 문장을 분리', '1차 근거 요건 제시'],
        trace: 'TR-51be02',
      },
    ],
  }
}

export function CopilotDrawer() {
  const { copilotOpen, setCopilotOpen, workspace } = useShell()
  const turns = threads()[workspace.id]
  return (
    <Drawer
      open={copilotOpen}
      onClose={() => setCopilotOpen(false)}
      eyebrow={<>분석 어시스턴트 · {workspace.code}</>}
      title="근거가 연결된 답변만 표시합니다"
      footer={
        <div className="stack" style={{ width: '100%', gap: 6 }}>
          <div className="row">
            <input className="input" style={{ flex: 1 }} disabled placeholder="로컬 모델 서버(A100 서빙 창) 연결 후 질문할 수 있습니다" />
            <button className="btn primary icon" disabled aria-label="보내기">
              <Send size={14} />
            </button>
          </div>
          <div className="tiny muted">수치는 계산 엔진 실행 결과에서만 가져오고, 문장마다 검증기를 통과해야 표시됩니다.</div>
        </div>
      }
    >
      {turns.map((t, i) => (
        <div key={i} className="stack" style={{ gap: 10 }}>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <span className="avatar">DH</span>
            <div style={{ fontWeight: 600, paddingTop: 3 }}>{t.q}</div>
          </div>
          <div className="panel" style={{ padding: 12, display: 'grid', gap: 8, lineHeight: 1.65 }}>
            {t.a}
            <div className="divider" />
            <div className="stack tight">
              {t.checks.map((c) => (
                <div key={c} className="row small" style={{ color: 'var(--pos)' }}>
                  <CircleCheck size={13} /> {c}
                </div>
              ))}
            </div>
            <div className="row wrap small muted" style={{ gap: 6 }}>
              <ShieldCheck size={13} /> 검증기 verifier-0.2.0 통과
              <span>·</span>
              <Chip mono outline>
                prompt v0.3
              </Chip>
              <Link to={`/ai/traces?id=${t.trace}`} className="row accent" style={{ gap: 3 }}>
                <CornerDownRight size={12} />
                실행 추적 {t.trace}
                <ArrowUpRight size={12} />
              </Link>
            </div>
          </div>
        </div>
      ))}
    </Drawer>
  )
}
