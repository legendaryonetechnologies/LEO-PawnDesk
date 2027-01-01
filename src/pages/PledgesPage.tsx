import { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Download,
  Eye,
  Kanban,
  List,
  Plus,
  Search,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Button,
  DemoDisclaimerBanner,
  Field,
  inputClass,
  Modal,
  PageHeader,
  selectClass,
  StatusBadge,
} from '../components/ui/Primitives'
import {
  calculateTermCharge,
  computeDueDate,
  computeLoanEstimatedOutstanding,
  formatCurrency,
  formatRateUnitLabel,
} from '../domain/calculations'
import { canAccess } from '../domain/permissions'
import type { RateUnit } from '../domain/types'
import { pledgeSchema } from '../domain/validators'
import { filterByBranch } from '../store/selectors'
import { usePawnDeskStore } from '../store/usePawnDeskStore'
import { exportRowsToCsv } from '../utils/exporters'

const LIFECYCLE_LANES = [
  { key: 'Pending Review', label: 'Pending Review' },
  { key: 'Active', label: 'Active' },
  { key: 'Due Soon', label: 'Due Soon' },
  { key: 'Overdue', label: 'Overdue' },
  { key: 'On Hold', label: 'On Hold' },
  { key: 'Renewal Pending', label: 'Renewal / Redemp.' },
  { key: 'Closed', label: 'Closed' },
]

export function PledgesPage() {
  const state = usePawnDeskStore()
  const { activeBranchId, activeRole, settings, branches, items, customers, users } = state
  const canCreate = canAccess(activeRole, 'pledges', 'create')
  const canApprove = canAccess(activeRole, 'pledges', 'approve')

  const [searchParams, setSearchParams] = useSearchParams()
  const [viewMode, setViewMode] = useState<'timeline' | 'table'>('timeline')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [createOpen, setCreateOpen] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const eligibleItems = useMemo(() => {
    const activeItemIds = new Set(
      state.pledges
        .filter((p) => !p.archived && !['Closed', 'Rejected', 'Cancelled'].includes(p.status))
        .map((p) => p.itemId),
    )
    return filterByBranch(items, activeBranchId).filter((i) => !i.archived && !activeItemIds.has(i.id))
  }, [items, state.pledges, activeBranchId])

  const defaultStart = new Date().toISOString().slice(0, 10)
  const [form, setForm] = useState({
    itemId: '',
    branchId: activeBranchId === 'ALL' ? branches[0]?.id ?? '' : activeBranchId,
    approvedPrincipal: '50000',
    enteredRatePct: '1.5',
    rateUnit: 'monthly_pct' as RateUnit,
    tenureMonths: '3',
    startDate: defaultStart,
    dueDate: computeDueDate(defaultStart, 3),
    manualFeeRuleAmount: String(settings.defaultFeeRuleAmount),
    manualFeeRuleLabel: settings.defaultFeeRuleLabel,
    agreementReference: `AGR-DEMO-${Math.floor(100 + Math.random() * 899)}`,
    reviewerId: users.find((u) => u.role === 'reviewer_demo')?.id ?? users[0]?.id ?? '',
  })

  useEffect(() => {
    const preselect = searchParams.get('newForItem')
    if (preselect && canCreate) {
      const target = items.find((i) => i.id === preselect)
      if (target) {
        setForm((f) => ({
          ...f,
          itemId: target.id,
          branchId: target.branchId,
        }))
        setCreateOpen(true)
        setSearchParams({}, { replace: true })
      }
    }
  }, [searchParams, items, canCreate, setSearchParams])

  const scopedPledges = useMemo(() => {
    return filterByBranch(state.pledges, activeBranchId)
      .filter((p) => !p.archived)
      .filter((p) => (statusFilter === 'ALL' ? true : p.status === statusFilter))
      .filter((p) => {
        const q = search.trim().toLowerCase()
        if (!q) return true
        const cus = customers.find((c) => c.id === p.customerId)
        const itm = items.find((i) => i.id === p.itemId)
        return (
          p.loanRecordId.toLowerCase().includes(q) ||
          p.agreementReference.toLowerCase().includes(q) ||
          (cus?.aliasName.toLowerCase().includes(q) ?? false) ||
          (itm?.itemCode.toLowerCase().includes(q) ?? false)
        )
      })
  }, [state.pledges, activeBranchId, statusFilter, search, customers, items])

  const previewCharge = useMemo(
    () =>
      calculateTermCharge(
        Number(form.approvedPrincipal) || 0,
        Number(form.enteredRatePct) || 0,
        form.rateUnit,
        Number(form.tenureMonths) || 0,
      ),
    [form.approvedPrincipal, form.enteredRatePct, form.rateUnit, form.tenureMonths],
  )
  const previewTotal = (Number(form.approvedPrincipal) || 0) + previewCharge + (Number(form.manualFeeRuleAmount) || 0)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = pledgeSchema.safeParse({
      ...form,
      approvedPrincipal: Number(form.approvedPrincipal),
      enteredRatePct: Number(form.enteredRatePct),
      tenureMonths: Number(form.tenureMonths),
      manualFeeRuleAmount: Number(form.manualFeeRuleAmount),
    })
    if (!parsed.success) {
      const errs: Record<string, string> = {}
      for (const iss of parsed.error.issues) {
        errs[String(iss.path[0] ?? 'form')] = iss.message
      }
      setErrors(errs)
      return
    }
    const res = state.createPledge(parsed.data)
    if (!res.ok) {
      setErrors({ form: res.error ?? 'Unable to create pledge.' })
      return
    }
    state.addToast('success', 'Pledge submitted for review', 'Authorised reviewer approval required before ledger posting.')
    setCreateOpen(false)
  }

  const handleExport = () => {
    exportRowsToCsv(
      'leo-pawndesk-pledges.csv',
      scopedPledges.map((p) => ({
        loanId: p.loanRecordId,
        itemCode: items.find((i) => i.id === p.itemId)?.itemCode ?? '',
        customer: customers.find((c) => c.id === p.customerId)?.aliasName ?? '',
        principal: p.approvedPrincipal,
        rate: `${p.enteredRatePct} ${formatRateUnitLabel(p.rateUnit)}`,
        tenure: p.tenureMonths,
        startDate: p.startDate,
        dueDate: p.dueDate,
        fee: p.manualFeeRuleAmount,
        estBalance: computeLoanEstimatedOutstanding(p, state.ledger),
        status: p.status,
      })),
      [
        { header: 'Loan ID', accessor: (r) => r.loanId },
        { header: 'Item Code', accessor: (r) => r.itemCode },
        { header: 'Customer Alias', accessor: (r) => r.customer },
        { header: 'Principal', accessor: (r) => r.principal },
        { header: 'Entered Rate', accessor: (r) => r.rate },
        { header: 'Tenure (mo)', accessor: (r) => r.tenure },
        { header: 'Start Date', accessor: (r) => r.startDate },
        { header: 'Due Date', accessor: (r) => r.dueDate },
        { header: 'Manual Fee', accessor: (r) => r.fee },
        { header: 'Est. Balance', accessor: (r) => r.estBalance },
        { header: 'Status', accessor: (r) => r.status },
      ],
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="02 · Pledge & Loan Terms"
        subtitle="Human-entered fictional terms with transparent arithmetic preview. No rate recommendations or real lending."
        badge={`${scopedPledges.length} pledges`}
        actions={
          <>
            {canCreate && (
              <Button
                variant="primary"
                onClick={() => {
                  setErrors({})
                  setForm((f) => ({
                    ...f,
                    itemId: eligibleItems[0]?.id ?? '',
                    branchId: eligibleItems[0]?.branchId ?? f.branchId,
                  }))
                  setCreateOpen(true)
                }}
              >
                <Plus className="w-3.5 h-3.5" /> Record Pledge Terms
              </Button>
            )}
            <Button variant="ghost" onClick={handleExport}>
              <Download className="w-3.5 h-3.5" /> CSV
            </Button>
          </>
        }
      />

      <DemoDisclaimerBanner compact />

      <div className="surface-card rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search loan ID, alias, item..."
              className={`${inputClass} pl-8 py-1.5 text-xs`}
            />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${selectClass} w-auto py-1.5 text-xs`}>
            <option value="ALL">All Statuses</option>
            <option value="Pending Review">Pending Review</option>
            <option value="Active">Active</option>
            <option value="Due Soon">Due Soon</option>
            <option value="Overdue">Overdue</option>
            <option value="On Hold">On Hold</option>
            <option value="Renewal Pending">Renewal Pending</option>
            <option value="Redemption Pending">Redemption Pending</option>
            <option value="Closed">Closed</option>
          </select>
        </div>

        <div className="flex items-center gap-1 bg-[var(--bg-subtle)] p-1 rounded-lg border border-[var(--border-color)] self-start">
          <button
            type="button"
            onClick={() => setViewMode('timeline')}
            className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1 cursor-pointer ${viewMode === 'timeline' ? 'bg-[var(--bg-card)] shadow text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}
          >
            <Kanban className="w-3.5 h-3.5" /> Lifecycle Board
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1 cursor-pointer ${viewMode === 'table' ? 'bg-[var(--bg-card)] shadow text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}
          >
            <List className="w-3.5 h-3.5" /> Table
          </button>
        </div>
      </div>

      {viewMode === 'timeline' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {LIFECYCLE_LANES.map((lane) => {
            const cards = scopedPledges.filter((p) => {
              if (lane.key === 'Renewal Pending') {
                return p.status === 'Renewal Pending' || p.status === 'Redemption Pending'
              }
              return p.status === lane.key
            })
            return (
              <div key={lane.key} className="surface-subtle rounded-xl p-3 space-y-2.5 min-h-[160px]">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">{lane.label}</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-[var(--bg-card)] border border-[var(--border-color)] text-[10px] font-semibold tabular-nums">
                    {cards.length}
                  </span>
                </div>
                {cards.length === 0 ? (
                  <div className="py-6 text-center text-[11px] text-[var(--text-muted)]">No pledges</div>
                ) : (
                  cards.map((p) => {
                    const item = items.find((i) => i.id === p.itemId)
                    const cus = customers.find((c) => c.id === p.customerId)
                    return (
                      <div key={p.id} className="surface-card rounded-lg p-3 space-y-2 hover:border-emerald-600/40 transition-colors">
                        <div className="flex items-center justify-between gap-1">
                          <Link to={`/pledges/${p.id}`} className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline tabular-nums">
                            {p.loanRecordId}
                          </Link>
                          <StatusBadge label={p.status} />
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] truncate">
                          {cus?.aliasName} · {item?.itemCode}
                        </div>
                        <div className="flex items-center justify-between text-xs pt-1 border-t border-[var(--border-color)]">
                          <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                            {formatCurrency(p.approvedPrincipal, settings.currencySymbol)}
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)]">Due {p.dueDate}</span>
                        </div>
                        {p.status === 'Pending Review' && canApprove && (
                          <Button
                            size="sm"
                            variant="primary"
                            className="w-full mt-1"
                            onClick={() => {
                              const res = state.reviewPledge(p.id, 'approve', 'Approved from lifecycle board.')
                              if (res.ok) state.addToast('success', 'Pledge approved', `${p.loanRecordId} posted to ledger.`)
                            }}
                          >
                            <CheckCircle2 className="w-3 h-3" /> Quick Approve
                          </Button>
                        )}
                      </div>
                    )
                  })
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="surface-card rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-b border-[var(--border-color)]">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Loan ID</th>
                  <th className="px-3.5 py-2.5 font-semibold">Item / Customer</th>
                  <th className="px-3.5 py-2.5 font-semibold">Principal</th>
                  <th className="px-3.5 py-2.5 font-semibold">Entered Term</th>
                  <th className="px-3.5 py-2.5 font-semibold">Manual Fee</th>
                  <th className="px-3.5 py-2.5 font-semibold">Due Date</th>
                  <th className="px-3.5 py-2.5 font-semibold">Est. Balance</th>
                  <th className="px-3.5 py-2.5 font-semibold">Status</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {scopedPledges.map((p) => {
                  const cus = customers.find((c) => c.id === p.customerId)
                  const itm = items.find((i) => i.id === p.itemId)
                  return (
                    <tr key={p.id} className="hover:bg-[var(--bg-subtle)]/50">
                      <td className="px-3.5 py-2.5 font-semibold tabular-nums">
                        <Link to={`/pledges/${p.id}`} className="text-emerald-700 dark:text-emerald-400 hover:underline">
                          {p.loanRecordId}
                        </Link>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="font-medium text-[var(--text-primary)]">{itm?.itemCode ?? '—'}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">{cus?.aliasName ?? '—'}</div>
                      </td>
                      <td className="px-3.5 py-2.5 tabular-nums font-medium">
                        {formatCurrency(p.approvedPrincipal, settings.currencySymbol)}
                      </td>
                      <td className="px-3.5 py-2.5 tabular-nums">
                        {p.enteredRatePct}{formatRateUnitLabel(p.rateUnit)} · {p.tenureMonths}m
                      </td>
                      <td className="px-3.5 py-2.5 tabular-nums">
                        {formatCurrency(p.manualFeeRuleAmount, settings.currencySymbol)}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">{p.dueDate}</td>
                      <td className="px-3.5 py-2.5 tabular-nums font-semibold">
                        {formatCurrency(computeLoanEstimatedOutstanding(p, state.ledger), settings.currencySymbol)}
                      </td>
                      <td className="px-3.5 py-2.5"><StatusBadge label={p.status} /></td>
                      <td className="px-3.5 py-2.5 text-right">
                        <Link to={`/pledges/${p.id}`}>
                          <Button size="sm" variant="ghost"><Eye className="w-3.5 h-3.5" /> Timeline</Button>
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Pledge Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Record Fictional Pledge & Loan Terms"
        subtitle="Transparent arithmetic from user-entered inputs only. Not a credit decision or rate recommendation."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {errors.form && (
            <div className="p-2.5 rounded-lg bg-rose-500/12 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
              {errors.form}
            </div>
          )}
          {eligibleItems.length === 0 ? (
            <div className="p-3 rounded-lg bg-amber-500/12 text-xs text-amber-800 dark:text-amber-300">
              All items in this branch are already linked to active pledges. Record a new item in <Link to="/intake" className="underline font-semibold">Customers & Intake</Link> first.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Field label="Unpledged Item" required error={errors.itemId}>
                  <select
                    value={form.itemId}
                    onChange={(e) => {
                      const itm = items.find((i) => i.id === e.target.value)
                      setForm({ ...form, itemId: e.target.value, branchId: itm?.branchId ?? form.branchId })
                    }}
                    className={selectClass}
                  >
                    <option value="">Select item...</option>
                    {eligibleItems.map((i) => (
                      <option key={i.id} value={i.id}>{i.itemCode} — {i.description.slice(0, 40)}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Assigned Reviewer" required error={errors.reviewerId}>
                  <select value={form.reviewerId} onChange={(e) => setForm({ ...form, reviewerId: e.target.value })} className={selectClass}>
                    {users.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.title})</option>)}
                  </select>
                </Field>
                <Field label="Entered Principal (₹)" required error={errors.approvedPrincipal}>
                  <input type="number" min={1} value={form.approvedPrincipal} onChange={(e) => setForm({ ...form, approvedPrincipal: e.target.value })} className={inputClass} />
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Entered Rate %" required error={errors.enteredRatePct}>
                    <input type="number" step="0.05" min={0} value={form.enteredRatePct} onChange={(e) => setForm({ ...form, enteredRatePct: e.target.value })} className={inputClass} />
                  </Field>
                  <Field label="Rate Unit">
                    <select value={form.rateUnit} onChange={(e) => setForm({ ...form, rateUnit: e.target.value as RateUnit })} className={selectClass}>
                      <option value="monthly_pct">% / month</option>
                      <option value="annual_pct">% / year</option>
                      <option value="flat_period_pct">% flat</option>
                    </select>
                  </Field>
                </div>
                <Field label="Tenure (Months)" required error={errors.tenureMonths}>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={form.tenureMonths}
                    onChange={(e) => {
                      const m = Number(e.target.value) || 1
                      setForm({ ...form, tenureMonths: e.target.value, dueDate: computeDueDate(form.startDate, m) })
                    }}
                    className={inputClass}
                  />
                </Field>
                <Field label="Start Date" required error={errors.startDate}>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value, dueDate: computeDueDate(e.target.value, Number(form.tenureMonths) || 1) })}
                    className={inputClass}
                  />
                </Field>
                <Field label="Due Date" required error={errors.dueDate}>
                  <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className={inputClass} />
                </Field>
                <Field label="Manual Fee Rule (₹)" required error={errors.manualFeeRuleAmount}>
                  <input type="number" min={0} value={form.manualFeeRuleAmount} onChange={(e) => setForm({ ...form, manualFeeRuleAmount: e.target.value })} className={inputClass} />
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Field label="Fee Rule Label" required error={errors.manualFeeRuleLabel}>
                  <input value={form.manualFeeRuleLabel} onChange={(e) => setForm({ ...form, manualFeeRuleLabel: e.target.value })} className={inputClass} />
                </Field>
                <Field label="Agreement Reference" required error={errors.agreementReference}>
                  <input value={form.agreementReference} onChange={(e) => setForm({ ...form, agreementReference: e.target.value })} className={inputClass} />
                </Field>
              </div>

              {/* Transparent Arithmetic Preview */}
              <div className="surface-subtle rounded-xl p-3.5 space-y-1.5 text-xs">
                <div className="font-semibold text-gold-800 dark:text-gold-300">
                  Calculation Preview (Pure Arithmetic from Entered Terms)
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Principal Base:</span>
                  <span className="tabular-nums">{formatCurrency(Number(form.approvedPrincipal) || 0, settings.currencySymbol)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Computed Term Charge ({form.enteredRatePct}{formatRateUnitLabel(form.rateUnit)} × {form.tenureMonths}m):</span>
                  <span className="tabular-nums">{formatCurrency(previewCharge, settings.currencySymbol)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Manual Fee Rule:</span>
                  <span className="tabular-nums">{formatCurrency(Number(form.manualFeeRuleAmount) || 0, settings.currencySymbol)}</span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-[var(--border-color)] font-semibold text-sm">
                  <span>Estimated Total Obligation (Demo):</span>
                  <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(previewTotal, settings.currencySymbol)}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
                <Button type="submit" variant="primary">Submit for Review</Button>
              </div>
            </>
          )}
        </form>
      </Modal>
    </div>
  )
}
