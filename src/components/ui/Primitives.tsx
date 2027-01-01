import React from 'react'
import { cn } from '../../utils/cn'

export type BadgeTone = 'emerald' | 'gold' | 'charcoal' | 'amber' | 'rose' | 'blue'

const TONE_MAP: Record<BadgeTone, string> = {
  emerald: 'bg-emerald-500/12 text-emerald-800 border-emerald-500/25 dark:text-emerald-300 dark:bg-emerald-500/15',
  gold: 'bg-gold-500/15 text-gold-900 border-gold-500/30 dark:text-gold-300 dark:bg-gold-500/15',
  charcoal: 'bg-charcoal-100 text-charcoal-700 border-charcoal-200 dark:bg-charcoal-800 dark:text-charcoal-300 dark:border-charcoal-700',
  amber: 'bg-amber-500/15 text-amber-800 border-amber-500/30 dark:text-amber-300 dark:bg-amber-500/15',
  rose: 'bg-rose-500/12 text-rose-800 border-rose-500/25 dark:text-rose-300 dark:bg-rose-500/15',
  blue: 'bg-sky-500/12 text-sky-800 border-sky-500/25 dark:text-sky-300 dark:bg-sky-500/15',
}

export function StatusBadge({
  label,
  tone,
  className,
}: {
  label: string
  tone?: BadgeTone
  className?: string
}) {
  const autoTone: BadgeTone = tone ?? inferTone(label)
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        TONE_MAP[autoTone],
        className,
      )}
    >
      {label}
    </span>
  )
}

function inferTone(status: string): BadgeTone {
  const s = status.toLowerCase()
  if (['active', 'in vault', 'in custody', 'posted', 'approved', 'released & closed', 'simulated sent', 'excellent'].includes(s)) {
    return 'emerald'
  }
  if (['overdue', 'rejected', 'cancelled', 'reversed', 'alert'].includes(s)) {
    return 'rose'
  }
  if (['pending review', 'pending approval', 'renewal pending', 'redemption pending', 'due soon', 'inspection review', 'in transfer'].includes(s)) {
    return 'amber'
  }
  if (['on hold', 'hold', 'pledged', 'gold ornament', 'heirloom coin', 'released'].includes(s)) {
    return 'gold'
  }
  if (['intake recorded', 'awaiting vault'].includes(s)) {
    return 'blue'
  }
  return 'charcoal'
}

export function Button({
  children,
  variant = 'secondary',
  size = 'md',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'gold' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
}) {
  const variants = {
    primary: 'bg-emerald-700 hover:bg-emerald-800 text-white border border-emerald-800/40 dark:bg-emerald-600 dark:hover:bg-emerald-500',
    gold: 'bg-gold-600 hover:bg-gold-700 text-white border border-gold-700/40 dark:bg-gold-500 dark:text-charcoal-950 dark:hover:bg-gold-400',
    secondary: 'surface-card hover:bg-charcoal-50 dark:hover:bg-charcoal-800 text-[var(--text-primary)]',
    ghost: 'hover:bg-charcoal-100/70 dark:hover:bg-charcoal-800/70 text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
    danger: 'bg-rose-600 hover:bg-rose-700 text-white border border-rose-700/30',
  }
  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs rounded-md',
    md: 'px-3.5 py-2 text-xs sm:text-sm rounded-lg',
    lg: 'px-4 py-2.5 text-sm rounded-lg',
  }
  return (
    <button
      {...props}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
        variants[variant],
        sizes[size],
        className,
      )}
    >
      {children}
    </button>
  )
}

export function PageHeader({
  title,
  subtitle,
  badge,
  actions,
}: {
  title: string
  subtitle: string
  badge?: string
  actions?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-4 border-b border-[var(--border-color)]">
      <div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            {title}
          </h1>
          {badge && <StatusBadge label={badge} tone="gold" />}
        </div>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">{subtitle}</p>
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  )
}

export function Field({
  label,
  required,
  error,
  hint,
  children,
}: {
  label: string
  required?: boolean
  error?: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1">
        {label}
        {required && <span className="text-rose-500">*</span>}
      </span>
      {children}
      {hint && !error && <p className="text-[11px] text-[var(--text-muted)]">{hint}</p>}
      {error && <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">{error}</p>}
    </label>
  )
}

export const inputClass =
  'w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600/30 transition-colors'

export const selectClass =
  'w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600/30 transition-colors'

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  size = 'lg',
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: React.ReactNode
  size?: 'md' | 'lg' | 'xl'
}) {
  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  const widths = { md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={cn(
          'w-full surface-card rounded-xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden',
          widths[size],
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[var(--border-color)]">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>
            {subtitle && <p className="text-xs text-[var(--text-secondary)] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer text-lg leading-none"
          >
            ×
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  )
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: React.ReactNode
}) {
  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl h-full surface-card shadow-2xl flex flex-col overflow-hidden border-l border-[var(--border-color)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[var(--border-color)]">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>
            {subtitle && <p className="text-xs text-[var(--text-secondary)] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-md p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer text-lg leading-none"
          >
            ×
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode
  title: string
  description: string
  action?: React.ReactNode
}) {
  return (
    <div className="surface-card rounded-xl p-10 text-center flex flex-col items-center justify-center gap-3">
      <div className="w-11 h-11 rounded-full bg-gold-500/12 text-gold-700 dark:text-gold-400 flex items-center justify-center">
        {icon}
      </div>
      <div>
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
        <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-md mx-auto">{description}</p>
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  )
}

export function DemoDisclaimerBanner({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-lg border border-gold-500/30 bg-gold-50/70 dark:bg-gold-900/20 text-gold-900 dark:text-gold-300',
        compact ? 'px-3 py-1.5 text-[11px]' : 'px-3.5 py-2.5 text-xs',
      )}
    >
      <span className="font-semibold">Local Demo Only:</span> Synthetic data, human-entered labels, and transparent configurable arithmetic. No real banking, lending, KYC, appraisals, payments, or external server sync.
    </div>
  )
}
