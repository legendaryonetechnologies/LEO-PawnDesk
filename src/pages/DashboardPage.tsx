import { useMemo } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Clock,
  Gem,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Vault,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Button, DemoDisclaimerBanner, PageHeader, StatusBadge } from '../components/ui/Primitives'
import {
  computeLoanEstimatedOutstanding,
  formatCurrency,
  isLoanDueSoon,
  isLoanOverdue,
  safePercent,
} from '../domain/calculations'
import { computeDashboardMetrics, filterByBranch } from '../store/selectors'
import { usePawnDeskStore } from '../store/usePawnDeskStore'
import { formatDateTimeSafe } from '../utils/formatters'

const CHART_COLORS = ['#0B6B4F', '#C49B47', '#35C496', '#4A545E', '#D97706', '#DC2626', '#0284C7']

export function DashboardPage() {
  const state = usePawnDeskStore()
  const { settings, activeBranchId, branches } = state
  const metrics = useMemo(() => computeDashboardMetrics(state), [state])

  const branchPledges = useMemo(
    () => filterByBranch(state.pledges, activeBranchId).filter((p) => !p.archived),
    [state.pledges, activeBranchId],
  )
  const branchItems = useMemo(
    () => filterByBranch(state.items, activeBranchId).filter((i) => !i.archived),
    [state.items, activeBranchId],
  )
  const branchAudit = useMemo(
    () => filterByBranch(state.auditLog, activeBranchId).slice(0, 7),
    [state.auditLog, activeBranchId],
  )

  const statusData = useMemo(() => {
    const map = new Map<string, number>()
    for (const p of branchPledges) {
      map.set(p.status, (map.get(p.status) ?? 0) + 1)
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }))
  }, [branchPledges])

  const branchComparisonData = useMemo(() => {
    const scopedBranches =
      activeBranchId === 'ALL' ? branches : branches.filter((b) => b.id === activeBranchId)
    return scopedBranches.map((b) => {
      const bPledges = state.pledges.filter(
        (p) => p.branchId === b.id && !['Closed', 'Rejected', 'Cancelled', 'Draft'].includes(p.status),
      )
      const principal = bPledges.reduce((s, p) => s + p.approvedPrincipal, 0)
      const outstanding = bPledges.reduce(
        (s, p) => s + computeLoanEstimatedOutstanding(p, state.ledger),
        0,
      )
      return {
        name: b.code,
        Principal: Math.round(principal),
        EstimatedBalance: Math.round(outstanding),
      }
    })
  }, [branches, activeBranchId, state.pledges, state.ledger])

  const categoryData = useMemo(() => {
    const map = new Map<string, number>()
    for (const item of branchItems) {
      map.set(item.category, (map.get(item.category) ?? 0) + 1)
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }))
  }, [branchItems])

  const attentionPledges = useMemo(
    () =>
      branchPledges
        .filter((p) => isLoanOverdue(p) || isLoanDueSoon(p, settings.dueSoonDays) || p.status === 'Pending Review')
        .slice(0, 6),
    [branchPledges, settings.dueSoonDays],
  )

  const occupancyPct = safePercent(metrics.pledgedItemsInCustody, metrics.totalVaultCapacity)
  const activeBranchName =
    activeBranchId === 'ALL'
      ? `All ${branches.length} Branches`
      : branches.find((b) => b.id === activeBranchId)?.name ?? activeBranchId

  const kpis = [
    {
      label: 'Pledged Items in Custody',
      value: `${metrics.pledgedItemsInCustody}`,
      sub: `${occupancyPct}% of ${metrics.totalVaultCapacity} vault slots`,
      icon: Vault,
      to: '/custody',
      accent: 'text-emerald-700 dark:text-emerald-400 bg-emerald-500/12',
    },
    {
      label: 'Renewals Due',
      value: `${metrics.renewalsDueCount}`,
      sub: `${metrics.overdueCount} overdue · ${metrics.dueSoonCount} due in ${settings.dueSoonDays}d`,
      icon: RefreshCw,
      to: '/renewals',
      accent: metrics.overdueCount > 0 ? 'text-rose-700 dark:text-rose-400 bg-rose-500/12' : 'text-amber-700 dark:text-amber-400 bg-amber-500/12',
    },
    {
      label: 'Recorded Balances',
      value: formatCurrency(metrics.recordedBalancesTotal, settings.currencySymbol),
      sub: `Principal: ${formatCurrency(metrics.totalPrincipalActive, settings.currencySymbol)}`,
      icon: Gem,
      to: '/pledges',
      accent: 'text-gold-800 dark:text-gold-300 bg-gold-500/15',
    },
    {
      label: 'Redemptions',
      value: `${metrics.redemptionsClosedCount}`,
      sub: `${metrics.redemptionsPendingCount} awaiting review release`,
      icon: ShieldCheck,
      to: '/redemptions',
      accent: 'text-emerald-700 dark:text-emerald-400 bg-emerald-500/12',
    },
    {
      label: 'Holds',
      value: `${metrics.holdsCount}`,
      sub: `${metrics.pendingReviewsCount} total queue reviews`,
      icon: Lock,
      to: '/custody',
      accent: 'text-amber-700 dark:text-amber-400 bg-amber-500/15',
    },
    {
      label: 'Recorded Ledger',
      value: formatCurrency(metrics.ledgerNetPosted, settings.currencySymbol),
      sub: `${metrics.ledgerEntriesCount} posted entries · ${formatCurrency(metrics.ledgerCreditsTotal, settings.currencySymbol)} credits`,
      icon: BookOpen,
      to: '/ledger',
      accent: 'text-charcoal-700 dark:text-charcoal-200 bg-charcoal-500/12',
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Operations Command Desk"
        subtitle={`Real-time local metrics scoped to ${activeBranchName}.`}
        badge="Demo Session"
        actions={
          <>
            <Link to="/intake">
              <Button variant="primary">
                <Plus className="w-3.5 h-3.5" /> New Intake
              </Button>
            </Link>
            <Link to="/pledges">
              <Button variant="gold">
                <Plus className="w-3.5 h-3.5" /> Record Pledge
              </Button>
            </Link>
            <Link to="/approvals">
              <Button variant="secondary">
                <ClipboardCheck className="w-3.5 h-3.5" /> Approvals ({metrics.pendingReviewsCount})
              </Button>
            </Link>
          </>
        }
      />

      <DemoDisclaimerBanner compact />

      {/* 6 Product-Specific KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon
          return (
            <Link
              key={k.label}
              to={k.to}
              className="surface-card rounded-xl p-4 hover:border-emerald-600/40 transition-all group flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-[var(--text-secondary)]">{k.label}</div>
                <div className="text-2xl font-semibold text-[var(--text-primary)] mt-1 tabular-nums">
                  {k.value}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-1 truncate">{k.sub}</div>
              </div>
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${k.accent}`}>
                <Icon className="w-5 h-5" />
              </div>
            </Link>
          )
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="surface-card rounded-xl p-4 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Recorded Principal vs Estimated Balance by Branch
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Derived from active non-closed fictional pledges and posted ledger credits.
              </p>
            </div>
            <Link to="/reports" className="text-xs text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1">
              Full Report <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={branchComparisonData} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(104,115,126,0.18)" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip
                  formatter={(v) => formatCurrency(Number(v ?? 0), settings.currencySymbol)}
                  contentStyle={{
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Principal" name="Active Principal" fill="#0B6B4F" radius={[4, 4, 0, 0]} />
                <Bar dataKey="EstimatedBalance" name="Est. Recorded Balance" fill="#C49B47" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card rounded-xl p-4">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Pledge Status Distribution</h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              {branchPledges.length} total pledge records in current scope.
            </p>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={2}>
                  {statusData.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1">
            {statusData.map((d, i) => (
              <div key={d.name} className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                <span>{d.name}</span>
                <span className="font-semibold text-[var(--text-primary)] tabular-nums">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Attention Queue + Activity + Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="surface-card rounded-xl p-4 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-gold-600 dark:text-gold-400" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Action Queue: Due, Overdue & Pending Review
              </h2>
            </div>
            <Link to="/approvals" className="text-xs text-emerald-700 dark:text-emerald-400 hover:underline">
              Open Workbench
            </Link>
          </div>
          {attentionPledges.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              All pledge records in this branch scope are current with no pending alerts.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-color)]">
              {attentionPledges.map((p) => {
                const customer = state.customers.find((c) => c.id === p.customerId)
                const item = state.items.find((i) => i.id === p.itemId)
                const overdue = isLoanOverdue(p)
                return (
                  <Link
                    key={p.id}
                    to={`/pledges/${p.id}`}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[var(--bg-subtle)]/60 px-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                          {p.loanRecordId}
                        </span>
                        <StatusBadge label={overdue ? 'Overdue' : p.status} />
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 truncate">
                        {customer?.aliasName ?? 'Unknown'} · {item?.itemCode ?? 'Item'} · Due {p.dueDate}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                        {formatCurrency(p.approvedPrincipal, settings.currencySymbol)}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </div>

        <div className="surface-card rounded-xl p-4 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-2">
              Items by Category
            </h2>
            <div className="space-y-2">
              {categoryData.map((c) => {
                const pct = safePercent(c.value, branchItems.length)
                return (
                  <div key={c.name} className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[var(--text-secondary)]">{c.name}</span>
                      <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                        {c.value} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div className="h-full bg-emerald-700 dark:bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-color)]">
            <div className="flex items-center gap-1.5 mb-2">
              <Clock className="w-3.5 h-3.5 text-gold-600" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Recent Audit Activity</h2>
            </div>
            <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
              {branchAudit.map((a) => (
                <div key={a.id} className="text-[11px] border-l-2 border-gold-500/50 pl-2.5">
                  <div className="font-medium text-[var(--text-primary)]">{a.action} · {a.referenceCode}</div>
                  <div className="text-[var(--text-secondary)] leading-snug">{a.summary}</div>
                  <div className="text-[var(--text-muted)] text-[10px] mt-0.5">{a.actor} · {formatDateTimeSafe(a.timestamp)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
