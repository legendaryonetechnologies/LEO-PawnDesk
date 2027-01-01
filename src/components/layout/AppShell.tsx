import React, { useMemo, useState } from 'react'
import {
  Bell,
  Bot,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileBarChart2,
  Gem,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  Moon,
  RefreshCw,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Vault,
  X,
} from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { canAccess, DEMO_ROLES } from '../../domain/permissions'
import type { DemoRoleId, ModuleKey } from '../../domain/types'
import { usePawnDeskStore } from '../../store/usePawnDeskStore'
import { computeDashboardMetrics } from '../../store/selectors'
import { cn } from '../../utils/cn'

interface NavItem {
  key: ModuleKey
  label: string
  to: string
  icon: React.ComponentType<{ className?: string }>
  badgeKey?: 'pending' | 'due' | 'unread'
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      { key: 'dashboard', label: 'Dashboard', to: '/', icon: LayoutDashboard },
      { key: 'approvals', label: 'Approvals Queue', to: '/approvals', icon: ClipboardCheck, badgeKey: 'pending' },
    ],
  },
  {
    title: 'Core Operations',
    items: [
      { key: 'intake', label: '01 · Customers & Intake', to: '/intake', icon: Gem },
      { key: 'pledges', label: '02 · Pledge & Terms', to: '/pledges', icon: ScrollText },
      { key: 'custody', label: '03 · Custody & Vault', to: '/custody', icon: Vault },
      { key: 'renewals', label: '04 · Renewals & Pay', to: '/renewals', icon: RefreshCw, badgeKey: 'due' },
      { key: 'redemptions', label: '05 · Redemption', to: '/redemptions', icon: ShieldCheck },
      { key: 'ledger', label: '06 · Ledger & Books', to: '/ledger', icon: BookOpen },
    ],
  },
  {
    title: 'Intelligence & Admin',
    items: [
      { key: 'reports', label: 'Reports Centre', to: '/reports', icon: FileBarChart2 },
      { key: 'assistant', label: 'AI Assistant Demo', to: '/assistant', icon: Bot },
      { key: 'communications', label: 'Communications', to: '/communications', icon: MessageSquareText },
      { key: 'settings', label: 'Settings & Data', to: '/settings', icon: Settings },
    ],
  },
]

function LogoMark({ collapsed }: { collapsed: boolean }) {
  const [imgErr, setImgErr] = useState(false)
  const logoUrl = usePawnDeskStore((s) => s.settings.logoUrl)
  const productName = usePawnDeskStore((s) => s.settings.productName)
  return (
    <Link to="/" className="flex items-center gap-2.5 min-w-0 group">
      <div className="w-9 h-9 rounded-lg bg-charcoal-800 border border-gold-500/35 flex items-center justify-center overflow-hidden shrink-0">
        {!imgErr ? (
          <img
            src={logoUrl || '/logo.png'}
            alt="Legendary One Logo"
            className="w-7 h-7 object-contain"
            onError={() => setImgErr(true)}
          />
        ) : (
          <span className="text-xs font-bold text-gold-400">LO</span>
        )}
      </div>
      {!collapsed && (
        <div className="min-w-0 leading-tight">
          <div className="text-sm font-semibold text-white tracking-tight truncate">
            {productName}
          </div>
          <div className="text-[10px] text-gold-400/90 tracking-wider uppercase truncate">
            Legendary One
          </div>
        </div>
      )}
    </Link>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [notifOpen, setNotifOpen] = useState(false)
  const [searchFocused, setSearchFocused] = useState(false)

  const location = useLocation()
  const navigate = useNavigate()

  const state = usePawnDeskStore()
  const {
    activeRole,
    activeBranchId,
    branches,
    settings,
    notifications,
    toasts,
    setActiveRole,
    setActiveBranch,
    toggleTheme,
    markNotificationRead,
    markAllNotificationsRead,
    dismissToast,
  } = state

  const metrics = useMemo(() => computeDashboardMetrics(state), [state])
  const unreadNotifs = notifications.filter((n) => !n.read && (activeBranchId === 'ALL' || n.branchId === activeBranchId))

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return []
    const hits: Array<{ type: string; ref: string; title: string; to: string }> = []
    state.customers
      .filter((c) => c.aliasName.toLowerCase().includes(q) || c.aliasCode.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((c) => hits.push({ type: 'Customer', ref: c.aliasCode, title: c.aliasName, to: '/intake' }))
    state.items
      .filter((i) => i.itemCode.toLowerCase().includes(q) || i.referenceCode.toLowerCase().includes(q) || i.description.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((i) => hits.push({ type: 'Item', ref: i.itemCode, title: i.description, to: `/intake` }))
    state.pledges
      .filter((p) => p.loanRecordId.toLowerCase().includes(q) || p.agreementReference.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((p) => hits.push({ type: 'Pledge', ref: p.loanRecordId, title: `${p.status} · ₹${p.approvedPrincipal.toLocaleString('en-IN')}`, to: `/pledges/${p.id}` }))
    state.custody
      .filter((c) => c.uniqueTag.toLowerCase().includes(q) || c.storageLocationLabel.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((c) => hits.push({ type: 'Custody', ref: c.uniqueTag, title: c.storageLocationLabel, to: '/custody' }))
    state.redemptions
      .filter((r) => r.referenceCode.toLowerCase().includes(q) || r.recordedReceiptRef.toLowerCase().includes(q))
      .slice(0, 2)
      .forEach((r) => hits.push({ type: 'Redemption', ref: r.referenceCode, title: `${r.status} · ${r.recordedReceiptRef}`, to: '/redemptions' }))
    return hits.slice(0, 8)
  }, [searchQuery, state.customers, state.items, state.pledges, state.custody, state.redemptions])

  const activeNav = NAV_GROUPS.flatMap((g) => g.items).find((item) =>
    item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to),
  )

  const sidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-charcoal-900 text-charcoal-200 border-r border-charcoal-800 select-none">
      <div className={cn('h-16 px-4 flex items-center justify-between border-b border-charcoal-800', collapsed && !isMobile && 'px-2 justify-center')}>
        <LogoMark collapsed={collapsed && !isMobile} />
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-charcoal-400 hover:text-white hover:bg-charcoal-800 cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((i) => canAccess(activeRole, i.key, 'view'))
          if (visibleItems.length === 0) return null
          return (
            <div key={group.title}>
              {(!collapsed || isMobile) && (
                <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-charcoal-400">
                  {group.title}
                </div>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon
                  const isActive =
                    item.to === '/'
                      ? location.pathname === '/'
                      : location.pathname.startsWith(item.to)
                  const badgeCount =
                    item.badgeKey === 'pending'
                      ? metrics.pendingReviewsCount
                      : item.badgeKey === 'due'
                        ? metrics.renewalsDueCount
                        : 0

                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      title={collapsed && !isMobile ? item.label : undefined}
                      className={cn(
                        'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                        isActive
                          ? 'bg-emerald-700/25 text-emerald-300 border border-emerald-500/30'
                          : 'text-charcoal-300 hover:bg-charcoal-800 hover:text-white border border-transparent',
                        collapsed && !isMobile && 'justify-center px-2',
                      )}
                    >
                      <Icon className={cn('w-4 h-4 shrink-0', isActive ? 'text-emerald-400' : 'text-charcoal-400')} />
                      {(!collapsed || isMobile) && (
                        <>
                          <span className="truncate flex-1">{item.label}</span>
                          {badgeCount > 0 && (
                            <span
                              className={cn(
                                'px-1.5 py-0.5 text-[10px] font-semibold rounded-full tabular-nums',
                                item.badgeKey === 'pending'
                                  ? 'bg-gold-500/20 text-gold-300'
                                  : 'bg-amber-500/20 text-amber-300',
                              )}
                            >
                              {badgeCount}
                            </span>
                          )}
                        </>
                      )}
                    </Link>
                  )
                })}
              </div>
            </div>
          )
        })}
      </nav>

      <div className="p-3 border-t border-charcoal-800 space-y-2">
        {(!collapsed || isMobile) && (
          <div className="px-2 py-1.5 rounded-lg bg-charcoal-850 border border-charcoal-800 text-[10px] text-charcoal-400 leading-relaxed">
            <div className="text-gold-400 font-semibold">Powered by Legendary One</div>
            <div>{settings.tagline}</div>
          </div>
        )}
        {!isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs text-charcoal-400 hover:text-white hover:bg-charcoal-800 transition-colors cursor-pointer"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <><ChevronLeft className="w-4 h-4" /> Collapse</>}
          </button>
        )}
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 no-print',
          collapsed ? 'w-[68px]' : 'w-[258px]',
        )}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-[272px] max-w-[85vw] h-full z-10">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 flex items-center justify-between gap-3 border-b border-[var(--border-color)] bg-[var(--bg-card)]/95 backdrop-blur no-print">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="hidden sm:flex items-center gap-1.5 text-xs text-[var(--text-muted)] truncate">
              <span className="font-medium text-[var(--text-secondary)]">LEO PawnDesk</span>
              <span>/</span>
              <span className="font-semibold text-[var(--text-primary)] truncate">
                {activeNav?.label ?? 'Workspace'}
              </span>
            </div>

            {/* Global Search */}
            <div className="relative flex-1 max-w-sm ml-1 sm:ml-4">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                placeholder="Search alias, item, loan ID, tag..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-emerald-600 focus:bg-[var(--bg-card)]"
              />
              {searchFocused && searchQuery.trim() && (
                <div className="absolute left-0 right-0 mt-1.5 surface-card rounded-xl shadow-xl overflow-hidden z-40">
                  {searchResults.length === 0 ? (
                    <div className="px-3.5 py-3 text-xs text-[var(--text-muted)]">
                      No matching fictional records for "{searchQuery}".
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--border-color)]">
                      {searchResults.map((hit, idx) => (
                        <button
                          key={`${hit.type}-${hit.ref}-${idx}`}
                          type="button"
                          onMouseDown={() => {
                            navigate(hit.to)
                            setSearchQuery('')
                          }}
                          className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                              {hit.ref}
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)] truncate">
                              {hit.title}
                            </div>
                          </div>
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 shrink-0">
                            {hit.type}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Branch Selector */}
            <div className="hidden md:flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2 py-1">
              <Building2 className="w-3.5 h-3.5 text-gold-600 dark:text-gold-400 shrink-0" />
              <select
                value={activeBranchId}
                onChange={(e) => setActiveBranch(e.target.value)}
                aria-label="Active branch scope"
                className="bg-transparent text-xs font-medium text-[var(--text-primary)] focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Branches ({branches.length})</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} · {b.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Role Switcher */}
            <div className="flex items-center gap-1 rounded-lg border border-gold-500/30 bg-gold-500/10 px-2 py-1">
              <select
                value={activeRole}
                onChange={(e) => setActiveRole(e.target.value as DemoRoleId)}
                aria-label="Demo role switcher"
                title="Demo roles — not secure authentication"
                className="bg-transparent text-xs font-semibold text-gold-900 dark:text-gold-300 focus:outline-none cursor-pointer max-w-[130px] sm:max-w-none"
              >
                {Object.values(DEMO_ROLES).map((r) => (
                  <option key={r.id} value={r.id} className="text-charcoal-900 dark:text-white bg-white dark:bg-charcoal-900">
                    {r.shortLabel} (Demo)
                  </option>
                ))}
              </select>
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              aria-label="Toggle light or dark mode"
              title="Toggle appearance"
            >
              {settings.theme === 'dark' ? <Sun className="w-4 h-4 text-gold-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="p-2 rounded-lg border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] relative cursor-pointer"
                aria-label="Local notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifs.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotifs.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] surface-card rounded-xl shadow-2xl overflow-hidden z-40">
                  <div className="px-3.5 py-2.5 border-b border-[var(--border-color)] flex items-center justify-between">
                    <span className="text-xs font-semibold">Local Alerts</span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[var(--border-color)]">
                    {notifications.slice(0, 8).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id)
                          setNotifOpen(false)
                          navigate(n.linkTo)
                        }}
                        className={cn(
                          'w-full text-left px-3.5 py-2.5 hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer',
                          !n.read && 'bg-emerald-500/5',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--text-primary)]">{n.title}</span>
                          {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />}
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{n.message}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-5 print-reset-layout">
          {children}
        </main>

        {/* Subtle Footer */}
        <footer className="px-6 py-3 border-t border-[var(--border-color)] text-[11px] text-[var(--text-muted)] flex flex-col sm:flex-row items-center justify-between gap-2 no-print">
          <div>
            LEO PawnDesk · Demo roles — not secure authentication · Stored locally in browser
          </div>
          <a
            href={settings.websiteUrl}
            target="_blank"
            rel="noreferrer"
            className="text-gold-700 dark:text-gold-400 hover:underline font-medium"
          >
            Powered by Legendary One — {settings.tagline}
          </a>
        </footer>
      </div>

      {/* Toast Stack */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none no-print">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto surface-card rounded-xl shadow-lg px-4 py-3 flex items-start gap-2.5 border-l-4',
              t.type === 'success' && 'border-l-emerald-600',
              t.type === 'error' && 'border-l-rose-600',
              t.type === 'warning' && 'border-l-amber-500',
              t.type === 'info' && 'border-l-gold-500',
            )}
          >
            <CheckCircle2
              className={cn(
                'w-4 h-4 mt-0.5 shrink-0',
                t.type === 'success' && 'text-emerald-600',
                t.type === 'error' && 'text-rose-600',
                t.type === 'warning' && 'text-amber-500',
                t.type === 'info' && 'text-gold-600',
              )}
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[var(--text-primary)]">{t.title}</div>
              {t.message && <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{t.message}</div>}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer text-sm leading-none"
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
