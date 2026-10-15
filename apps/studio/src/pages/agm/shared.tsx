import { ArrowUpRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useShell } from '../../app/context'
import { agmPack } from '../../data/agm'
import { Chip, Empty, GradeChip, PageHeader } from '../../components/ui'
import type { Grade } from '../../domain/types'

const NF = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })
const MINUS = '−'

/** Per-share won with sign: +39,998원 */
export function wonS(v: number): string {
  const r = Math.round(v)
  return (r > 0 ? '+' : r < 0 ? MINUS : '') + NF.format(Math.abs(r)) + '원'
}
export function won(v: number): string {
  return NF.format(Math.round(v)) + '원'
}
/** Compact per-share: +4.0만원 */
export function man(v: number): string {
  const r = Math.round(v / 1000) / 10
  return (r > 0 ? '+' : r < 0 ? MINUS : '') + Math.abs(r).toFixed(1) + '만원'
}
export function tone(v: number): 'pos' | 'neg' | '' {
  return v > 0.5 ? 'pos' : v < -0.5 ? 'neg' : ''
}

export const AGM_PAGES = [
  { to: 'agm', label: '개요·설계', end: true },
  { to: 'agm/tree', label: '가치 구조' },
  { to: 'agm/battery', label: '2차전지 진단' },
  { to: 'agm/process', label: '공정 AI 실행안' },
  { to: 'agm/engine', label: '자본배분 시뮬레이션' },
  { to: 'agm/compare', label: '시나리오 비교' },
  { to: 'agm/risks', label: '리스크' },
  { to: 'agm/plan', label: 'KPI·실행 계획' },
]

export function AgmTabs() {
  const { workspace } = useShell()
  return (
    <nav className="tabs" aria-label="밸류업 엔진 화면">
      {AGM_PAGES.map((p) => (
        <NavLink key={p.to} to={`/w/${workspace.id}/${p.to}`} end={p.end} className="tab">
          {p.label}
        </NavLink>
      ))}
    </nav>
  )
}

/** Header shared by all AGM pages; renders an empty state outside the 고려아연 workspace. */
export function AgmPage({ title, desc, actions, children }: { title: string; desc: ReactNode; actions?: ReactNode; children: ReactNode }) {
  const { workspace } = useShell()
  if (workspace.id !== 'kz')
    return (
      <div className="page">
        <PageHeader eyebrow={<span className="mono">{workspace.code}</span>} title={title} />
        <Empty
          title="밸류업 엔진 데모는 고려아연 워크스페이스에 있습니다"
          actions={
            <Link to="/w/kz/agm" className="btn primary">
              고려아연에서 열기 <ArrowUpRight size={13} />
            </Link>
          }
        >
          <p>기업 팩(contracts/*-agm-pack.json)을 만들면 다른 워크스페이스에서도 같은 화면을 씁니다.</p>
        </Empty>
      </div>
    )
  return (
    <div className="page">
      <PageHeader
        eyebrow={
          <>
            <span className="mono">{workspace.code}</span>
            <span>밸류업 엔진 · 고려아연 데모 · 공개정보만</span>
            <Chip tone="warn" title={agmPack.note}>
              프로토타입 입력 · 원문 대조 전
            </Chip>
            <span className="mono tiny muted">{agmPack.version}</span>
          </>
        }
        title={title}
        desc={desc}
        actions={actions}
      />
      <AgmTabs />
      {children}
    </div>
  )
}

export function GradeOf({ g }: { g?: string }) {
  if (!g) return null
  if (g === 'A' || g === 'B' || g === 'C' || g === 'D') return <GradeChip grade={g as Grade} />
  if (g.includes('/'))
    return (
      <span className="row" style={{ gap: 3, display: 'inline-flex' }}>
        {g.split('/').map((x) => (
          <GradeChip key={x} grade={x as Grade} />
        ))}
      </span>
    )
  return <Chip tone="warn">{g}</Chip>
}
