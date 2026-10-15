import { X, Info, TriangleAlert, CircleCheck, CircleAlert } from 'lucide-react'
import { useEffect, type ReactNode, type ButtonHTMLAttributes, type CSSProperties } from 'react'
import type { Grade } from '../domain/types'

type Tone = 'neutral' | 'accent' | 'pos' | 'neg' | 'warn' | 'info'

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ')
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost'
  size?: 'sm' | 'md'
  icon?: ReactNode
}) {
  return (
    <button
      type="button"
      className={cx('btn', variant !== 'secondary' && variant, size === 'sm' && 'sm', !children && 'icon', className)}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
}

export function Chip({ tone = 'neutral', mono, outline, children, title }: { tone?: Tone; mono?: boolean; outline?: boolean; children: ReactNode; title?: string }) {
  return (
    <span className={cx('chip', tone !== 'neutral' && tone, mono && 'mono', outline && 'outline')} title={title}>
      {children}
    </span>
  )
}

const GRADE_TITLE: Record<Grade, string> = {
  A: 'A · 1차 공식 출처(공시·규제기관·감사 재무)',
  B: 'B · 신뢰 가능한 2차 출처(언론·데이터 벤더·증권사)',
  C: 'C · 이해관계 출처(분쟁 당사자·옹호 단체·공매도 리서치·자체 미감사)',
  D: 'D · 팀의 가정·추정',
  SYN: '합성 · 시연용 합성 데이터(실제 기업 수치 아님)',
}

export function GradeChip({ grade }: { grade: Grade }) {
  return (
    <span className={`grade grade-${grade}`} title={GRADE_TITLE[grade]}>
      {grade === 'SYN' ? '합성' : grade}
    </span>
  )
}

export function Dot({ tone, pulse }: { tone?: Tone; pulse?: boolean }) {
  return <span className={cx('dot', tone && tone !== 'neutral' && tone, pulse && 'pulse')} />
}

export function Panel({
  title,
  sub,
  actions,
  children,
  flush,
  footer,
  className,
  style,
}: {
  title?: ReactNode
  sub?: ReactNode
  actions?: ReactNode
  children: ReactNode
  flush?: boolean
  footer?: ReactNode
  className?: string
  style?: CSSProperties
}) {
  return (
    <section className={cx('panel', className)} style={style}>
      {(title || actions) && (
        <header className="panel-head">
          <div style={{ minWidth: 0 }}>
            {title && <h3 className="panel-title">{title}</h3>}
            {sub && <div className="panel-sub">{sub}</div>}
          </div>
          {actions && <div className="panel-actions">{actions}</div>}
        </header>
      )}
      <div className={cx('panel-body', flush && 'flush')}>{children}</div>
      {footer && <footer className="panel-foot">{footer}</footer>}
    </section>
  )
}

export function Stat({
  label,
  value,
  unit,
  sub,
  delta,
  deltaGood = 'up',
  grade,
}: {
  label: ReactNode
  value: ReactNode
  unit?: string
  sub?: ReactNode
  delta?: { text: string; dir: 'up' | 'down' | 'flat' }
  deltaGood?: 'up' | 'down'
  grade?: Grade
}) {
  const good = delta && delta.dir !== 'flat' ? delta.dir === deltaGood : null
  return (
    <div className="stat">
      <div className="stat-label">
        {label}
        {grade && <GradeChip grade={grade} />}
      </div>
      <div className="stat-value">
        {value}
        {unit && <span className="unit">{unit}</span>}
      </div>
      {(sub || delta) && (
        <div className="stat-sub">
          {delta && <span className={cx('delta', good === true && 'up', good === false && 'down')}>{delta.text}</span>}
          {sub}
        </div>
      )}
    </div>
  )
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: ReactNode; count?: number }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" className="tab" aria-selected={t.id === value} onClick={() => onChange(t.id)}>
          {t.label}
          {t.count != null && <span className="count">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: ReactNode }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o.id} aria-pressed={o.id === value} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ on, onChange, disabled, label }: { on: boolean; onChange?: (v: boolean) => void; disabled?: boolean; label: string }) {
  return <button type="button" className="toggle" aria-pressed={on} aria-label={label} disabled={disabled} onClick={() => onChange?.(!on)} />
}

export function KV({ items }: { items: [ReactNode, ReactNode][] }) {
  return (
    <dl className="kv">
      {items.map(([k, v], i) => (
        <div key={i} style={{ display: 'contents' }}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Progress({ value, tone }: { value: number; tone?: 'warn' | 'neg' | 'pos' | 'neutral' }) {
  return (
    <div className={cx('prog', tone)} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  )
}

const CALLOUT_ICON = {
  info: <Info size={15} />,
  warn: <TriangleAlert size={15} />,
  accent: <CircleCheck size={15} />,
  neg: <CircleAlert size={15} />,
  neutral: <Info size={15} />,
}

export function Callout({ tone = 'neutral', children }: { tone?: 'info' | 'warn' | 'accent' | 'neg' | 'neutral'; children: ReactNode }) {
  return (
    <div className={cx('callout', tone !== 'neutral' && tone)}>
      {CALLOUT_ICON[tone]}
      <div>{children}</div>
    </div>
  )
}

export function Empty({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children}
      {actions && <div className="row wrap">{actions}</div>}
    </div>
  )
}

export function Avatar({ initials, title }: { initials: string; title?: string }) {
  return (
    <span className="avatar" title={title}>
      {initials}
    </span>
  )
}

export function Drawer({
  open,
  onClose,
  title,
  eyebrow,
  children,
  footer,
  wide,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  eyebrow?: ReactNode
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className={cx('drawer', wide && 'wide')} role="dialog" aria-modal="true">
        <header className="drawer-head">
          <div style={{ minWidth: 0, flex: 1 }}>
            {eyebrow && <div className="page-eyebrow" style={{ marginBottom: 4 }}>{eyebrow}</div>}
            <div className="t">{title}</div>
          </div>
          <Button variant="ghost" size="sm" icon={<X size={15} />} onClick={onClose} aria-label="닫기" />
        </header>
        <div className="drawer-body">{children}</div>
        {footer && <footer className="drawer-foot">{footer}</footer>}
      </aside>
    </>
  )
}

export function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="section-label">
      {children}
      {right && <span style={{ marginLeft: 'auto' }}>{right}</span>}
    </div>
  )
}

export function PageHeader({
  eyebrow,
  title,
  desc,
  meta,
  actions,
}: {
  eyebrow?: ReactNode
  title: ReactNode
  desc?: ReactNode
  meta?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="page-head">
      <div className="lhs">
        {eyebrow && <div className="page-eyebrow">{eyebrow}</div>}
        <h1 className="page-title">{title}</h1>
        {desc && <p className="page-desc">{desc}</p>}
        {meta && <div className="page-meta">{meta}</div>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}
