import {
  Activity,
  BadgeCheck,
  BatteryCharging,
  Factory,
  Calculator,
  GitCompareArrows,
  ShieldAlert,
  Target,
  Boxes,
  ChevronRight,
  Cpu,
  Database,
  FileText,
  FingerprintPattern,
  FlaskConical,
  Gauge,
  GitBranch,
  LayoutDashboard,
  Layers,
  MessageSquareText,
  Moon,
  Network,
  Play,
  Quote,
  Scale,
  ScrollText,
  Search,
  Server,
  Settings,
  SlidersHorizontal,
  Sun,
  Table2,
  Waypoints,
  Workflow,
} from 'lucide-react'
import { useEffect, useLayoutEffect, type ReactNode } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useParams } from 'react-router-dom'
import { kz, s1 } from '../data'
import { WORKSPACES, type WorkspaceId } from '../data/workspaces'
import { useShell } from './context'
import { Avatar, Button, cx } from '../components/ui'
import { CopilotDrawer } from './CopilotDrawer'

interface NavItem {
  to: string
  label: string
  icon: ReactNode
  count?: string | number
  alert?: boolean
}

function Mark() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <rect x="0.75" y="0.75" width="20.5" height="20.5" rx="5" fill="none" stroke="var(--ink)" strokeWidth="1.5" />
      <path d="M5 7h5v8h7M10 11h4" fill="none" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="5" cy="7" r="1.6" fill="var(--ink)" />
      <circle cx="17" cy="15" r="1.6" fill="var(--accent)" />
    </svg>
  )
}

function useWorkspaceNav(wid: WorkspaceId): { label: string; items: NavItem[] }[] {
  const base = `/w/${wid}`
  const isKz = wid === 'kz'
  const claimsOpen = kz.claims.filter((c) => c.status !== 'confirmed' && c.status !== 'not_verifiable').length
  return [
    {
      label: '개요',
      items: [{ to: base, label: '엔게이지먼트 홈', icon: <LayoutDashboard size={15} /> }],
    },
    {
      label: '데이터',
      items: [
        { to: `${base}/sources`, label: '데이터 소스', icon: <Database size={15} />, count: isKz ? 8 : 4 },
        { to: `${base}/financials`, label: '재무 데이터', icon: <Table2 size={15} />, count: isKz ? '대기' : '5Y', alert: isKz },
        { to: `${base}/documents`, label: '문서 라이브러리', icon: <FileText size={15} />, count: isKz ? kz.documents.length : 6 },
        { to: `${base}/pipeline`, label: '처리 파이프라인', icon: <Workflow size={15} /> },
        { to: `${base}/claims`, label: '주장·근거 레지스터', icon: <Quote size={15} />, count: isKz ? claimsOpen : 5, alert: isKz },
      ],
    },
    {
      label: '분석',
      items: [
        { to: `${base}/ontology`, label: '온톨로지', icon: <Network size={15} /> },
        { to: `${base}/diagnostics`, label: '가치 진단', icon: <Gauge size={15} /> },
        { to: `${base}/hypotheses`, label: '이슈·가설', icon: <GitBranch size={15} />, count: 8 },
        { to: `${base}/scenarios`, label: 'AX 시나리오', icon: <SlidersHorizontal size={15} />, count: isKz ? undefined : s1.scenarios.length },
      ],
    },
    ...(isKz
      ? [
          {
            label: '밸류업 엔진 데모',
            items: [
              { to: `${base}/agm`, label: '개요·설계', icon: <Target size={15} /> },
              { to: `${base}/agm/tree`, label: '가치 구조', icon: <GitBranch size={15} /> },
              { to: `${base}/agm/battery`, label: '2차전지 진단', icon: <BatteryCharging size={15} />, count: '본론' },
              { to: `${base}/agm/process`, label: '공정 AI 실행안', icon: <Factory size={15} />, count: '차별점' },
              { to: `${base}/agm/engine`, label: '자본배분 시뮬레이션', icon: <Calculator size={15} /> },
              { to: `${base}/agm/compare`, label: '시나리오 비교', icon: <GitCompareArrows size={15} /> },
              { to: `${base}/agm/risks`, label: '리스크', icon: <ShieldAlert size={15} /> },
              { to: `${base}/agm/plan`, label: 'KPI·실행 계획', icon: <BadgeCheck size={15} /> },
            ],
          },
        ]
      : []),
    {
      label: '산출물',
      items: [
        { to: `${base}/report`, label: '리포트', icon: <ScrollText size={15} /> },
        { to: `${base}/audit`, label: '감사 추적', icon: <FingerprintPattern size={15} /> },
        { to: `${base}/settings`, label: '워크스페이스 설정', icon: <Settings size={15} /> },
      ],
    },
  ]
}

const AI_NAV: NavItem[] = [
  { to: '/ai/runtime', label: 'LLM 작동 원리', icon: <Waypoints size={15} /> },
  { to: '/ai/traces', label: '실행 추적', icon: <Activity size={15} /> },
  { to: '/ai/models', label: '모델 레지스트리', icon: <Boxes size={15} /> },
  { to: '/ai/evals', label: '평가·게이트', icon: <FlaskConical size={15} /> },
  { to: '/ai/training', label: '튜닝 작업', icon: <Layers size={15} /> },
  { to: '/ai/policies', label: '프롬프트·정책', icon: <Scale size={15} /> },
  { to: '/system/infra', label: '인프라', icon: <Server size={15} /> },
]

function Sidebar() {
  const { workspace, setWorkspaceId } = useShell()
  const groups = useWorkspaceNav(workspace.id)
  const other: WorkspaceId = workspace.id === 'kz' ? 's1' : 'kz'
  return (
    <aside className="sidebar">
      <div className="sb-brand">
        <Mark />
        <span className="name">ValueUp Studio</span>
        <span className="env" title="배포 환경">LOCAL</span>
      </div>
      <Link to={`/w/${other}`} className="sb-ws" onClick={() => setWorkspaceId(other)} title="다른 워크스페이스로 전환">
        <span className="id">
          <span>{workspace.code}</span>
          <span>전환 ⇄</span>
        </span>
        <span className="nm">{workspace.name}</span>
        <span className="tg">{workspace.target}</span>
      </Link>
      <nav className="sb-nav" aria-label="주 메뉴">
        {groups.map((g) => (
          <div className="sb-group" key={g.label}>
            <div className="sb-group-label">{g.label}</div>
            {g.items.map((it) => (
              <NavLink key={it.to} to={it.to} end={it.to.split('/').length === 3 || it.to.endsWith('/agm')} className={({ isActive }) => cx('sb-item', isActive && 'active')} title={it.label}>
                {it.icon}
                <span>{it.label}</span>
                {it.count != null && <span className={cx('count', it.alert && 'alert')}>{it.count}</span>}
              </NavLink>
            ))}
          </div>
        ))}
        <div className="sb-group">
          <div className="sb-group-label">AI 엔진 · 시스템</div>
          {AI_NAV.map((it) => (
            <NavLink key={it.to} to={it.to} className={({ isActive }) => cx('sb-item', isActive && 'active')} title={it.label}>
              {it.icon}
              <span>{it.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
      <div className="sb-foot">
        <Link to="/system/infra" className="sb-sys" title="인프라 상세(시안 데이터)">
          {(
            [
              ['GPU0', 0.62],
              ['GPU1', 0.38],
              ['24h', 0.21],
            ] as const
          ).map(([k, v]) => (
            <div className="sb-sys-row" key={k}>
              <span>{k}</span>
              <span className="mono">{Math.round(v * 100)}%</span>
              <span className="bar">
                <i style={{ width: `${v * 100}%` }} />
              </span>
            </div>
          ))}
        </Link>
        <div className="sb-user">
          <Avatar initials="DH" />
          <div>
            <div>애널리스트 · 재무</div>
            <div className="role">편집 권한 · {workspace.code}</div>
          </div>
        </div>
      </div>
    </aside>
  )
}

const LABELS: Record<string, string> = {
  sources: '데이터 소스',
  financials: '재무 데이터',
  documents: '문서 라이브러리',
  pipeline: '처리 파이프라인',
  claims: '주장·근거 레지스터',
  ontology: '온톨로지',
  diagnostics: '가치 진단',
  hypotheses: '이슈·가설',
  scenarios: 'AX 시나리오',
  runs: '시뮬레이션 결과',
  report: '리포트',
  audit: '감사 추적',
  settings: '워크스페이스 설정',
  ai: 'AI 엔진',
  runtime: 'LLM 작동 원리',
  traces: '실행 추적',
  models: '모델 레지스트리',
  evals: '평가·게이트',
  training: '튜닝 작업',
  policies: '프롬프트·정책',
  system: '시스템',
  infra: '인프라',
}

function Topbar() {
  const { workspace, setCopilotOpen, theme, setTheme } = useShell()
  const loc = useLocation()
  const parts = loc.pathname.split('/').filter(Boolean)
  const crumbs: string[] = []
  if (parts[0] === 'w') {
    crumbs.push(workspace.code)
    crumbs.push(parts[2] ? LABELS[parts[2]] ?? parts[2] : '엔게이지먼트 홈')
    if (parts[3]) crumbs.push(parts[3])
  } else if (parts.length) {
    parts.forEach((p) => crumbs.push(LABELS[p] ?? p))
  } else {
    crumbs.push('엔게이지먼트')
  }
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  return (
    <header className="topbar">
      <nav className="crumbs" aria-label="현재 위치">
        <Link to="/">ValueUp</Link>
        {crumbs.map((c, i) => (
          <span key={i} className="row" style={{ gap: 6 }}>
            <ChevronRight size={13} />
            <span className={i === crumbs.length - 1 ? 'cur' : undefined}>{c}</span>
          </span>
        ))}
      </nav>
      <div className="spacer" />
      <div className="search" role="search">
        <Search size={14} />
        <span>문서·주장·지표 검색</span>
        <kbd>⌘K</kbd>
      </div>
      <span className="chip outline mono" title="현재 분석 스냅샷">
        {workspace.snapshot}
      </span>
      <Button
        variant="ghost"
        size="sm"
        icon={dark ? <Sun size={15} /> : <Moon size={15} />}
        onClick={() => setTheme(dark ? 'light' : 'dark')}
        aria-label="테마 전환"
      />
      <Button variant="primary" size="sm" icon={<MessageSquareText size={14} />} onClick={() => setCopilotOpen(true)}>
        분석 어시스턴트
      </Button>
    </header>
  )
}

function ModeBanner() {
  const { workspace } = useShell()
  const loc = useLocation()
  if (!loc.pathname.startsWith('/w/')) return null
  if (workspace.mode === 'synthetic')
    return (
      <div className="mode-banner">
        <Play size={13} />
        <span>
          <b>합성 데이터 워크스페이스.</b> DEMO-S1은 가상 기업이며 화면의 재무·시장 수치는 실제 기업과 무관합니다.
        </span>
        <Link to="/w/kz">ENG-26-007로 이동</Link>
      </div>
    )
  return (
    <div className="mode-banner real">
      <Cpu size={13} />
      <span>
        <b>실데이터 · 문서 {kz.documents.length}건 처리.</b> 재무·시세 연동 전이라 정량 화면은 비어 있습니다. 같은 화면의 완성 형태는 DEMO-S1(합성)에서 확인할 수 있습니다.
      </span>
      <Link to="/w/s1">DEMO-S1 열기</Link>
    </div>
  )
}

export function WorkspaceSync() {
  const { wid } = useParams()
  const { setWorkspaceId, workspace } = useShell()
  const known = !!wid && wid in WORKSPACES
  useLayoutEffect(() => {
    if (known && wid !== workspace.id) setWorkspaceId(wid as WorkspaceId)
  }, [known, wid, workspace.id, setWorkspaceId])
  if (!known) return <Navigate to="/" replace />
  // Pages read the workspace from context; hold them until it matches the URL,
  // and remount on switch so per-workspace UI state never carries over.
  if (wid !== workspace.id) return null
  return <Outlet key={wid} />
}

export function AppShell() {
  const loc = useLocation()
  useEffect(() => {
    document.querySelector('.main')?.scrollTo?.({ top: 0 })
    window.scrollTo({ top: 0 })
    // The nav scrolls on short screens; keep the current page's entry in view.
    document.querySelector('.sb-item.active')?.scrollIntoView?.({ block: 'nearest' })
  }, [loc.pathname])
  return (
    <div className="app">
      <Sidebar />
      <div className="main">
        <Topbar />
        <ModeBanner />
        <main className="content">
          <Outlet />
        </main>
      </div>
      <CopilotDrawer />
    </div>
  )
}
