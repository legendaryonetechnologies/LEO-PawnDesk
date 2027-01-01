import { useMemo, useState } from 'react'
import { CheckCircle2, Download, Plus, RefreshCw, RotateCcw, Search } from 'lucide-react'
import {
  Button,
  DemoDisclaimerBanner,
  EmptyState,
  Field,
  inputClass,
  Modal,
  PageHeader,
  selectClass,
  StatusBadge,
} from '../components/ui/Primitives'
import {
  calculateRenewalBreakdown,
  computeDueDate,
  formatCurrency,
  formatRateUnitLabel,
} from '../domain/calculations'
import { canAccess } from '../domain/permissions'
import { renewalSchema } from '../domain/validators'
import { filterByBranch } from '../store/selectors'
import { usePawnDeskStore } from '../store/usePawnDeskStore'
import { exportRowsToCsv } from '../utils/exporters'
import { formatDateSafe } from '../utils/formatters'

export function RenewalsPage() {
  const state = usePawnDeskStore()
  const { activeBranchId, activeRole, settings, pledges, customers } = state
  const canCreate = canAccess(activeRole, 'renewals', 'create')
  const canApprove = canAccess(activeRole, 'renewals', 'approve')

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [modalOpen, setModalOpen] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const eligibleLoans = useMemo(
    () =>
      filterByBranch(pledges, activeBranchId).filter(
        (p) => !p.archived && !['Closed', 'Rejected', 'Cancelled', 'Draft', 'Pending Review'].includes(p.status),
      ),
    [pledges, activeBranchId],
  )

  const today = new Date().toISOString().slice(0, 10)
  const [form, setForm] = useState({
    loanId: '',
    renewalDate: today,
    revisedTermMonths: '3',
    revisedRatePct: '1.5',
    revisedDueDate: computeDueDate(today, 3),
    manualFeeComponent: '150',
    discountAmount: '0',
    recordedPayment: '0',
    note: '',
  })

  const selectedLoan = pledges.find((p) => p.id === form.loanId)
  const preview = useMemo(() => {
    if (!selectedLoan) return null
    return calculateRenewalBreakdown({
      principalBase: selectedLoan.approvedPrincipal,
      ratePct: Number(form.revisedRatePct) || 0,
      rateUnit: selectedLoan.rateUnit,
      periodMonths: Number(form.revisedTermMonths) || 1,
      manualFeeComponent: Number(form.manualFeeComponent) || 0,
      discountAmount: Number(form.discountAmount) || 0,
      recordedPayment: Number(form.recordedPayment) || 0,
    })
  }, [selectedLoan, form])

  const scopedRenewals = useMemo(() => {
    return filterByBranch(state.renewals, activeBranchId)
      .filter((r) => (statusFilter === 'ALL' ? true : r.approvalStatus === statusFilter))
      .filter((r) => {
        const q = search.trim().toLowerCase()
        if (!q) return true
        const loan = pledges.find((p) => p.id === r.loanId)
        return (
          r.referenceCode.toLowerCase().includes(q) ||
          (loan?.loanRecordId.toLowerCase().includes(q) ?? false) ||
          r.note.toLowerCase().includes(q)
        )
      })
  }, [state.renewals, activeBranchId, statusFilter, search, pledges])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = renewalSchema.safeParse({
      ...form,
      revisedTermMonths: Number(form.revisedTermMonths),
      revisedRatePct: Number(form.revisedRatePct),
      recordedPayment: Number(form.recordedPayment),
      manualFeeComponent: Number(form.manualFeeComponent),
      discountAmount: Number(form.discountAmount),
    })
    if (!parsed.success) {
      const errs: Record<string, string> = {}
      for (const iss of parsed.error.issues) errs[String(iss.path[0] ?? 'form')] = iss.message
      setErrors(errs)
      return
    }
    const res = state.createRenewal(parsed.data)
    if (!res.ok) {
      setErrors({ form: res.error ?? 'Could not record renewal.' })
      return
    }
    state.addToast('success', 'Renewal submitted', 'Pending reviewer approval before ledger posting.')
    setModalOpen(false)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="04 · Renewal & Payment Record"
        subtitle="Explicit arithmetic from user-supplied terms with full version history. No real payments processed."
        badge={`${scopedRenewals.length} records`}
        actions={
          <>
            {canCreate && (
              <Button
                variant="primary"
                onClick={() => {
                  setErrors({})
                  const first = eligibleLoans[0]
                  setForm({
                    loanId: first?.id ?? '',
                    renewalDate: today,
                    revisedTermMonths: String(first?.tenureMonths ?? 3),
                    revisedRatePct: String(first?.enteredRatePct ?? 1.5),
                    revisedDueDate: computeDueDate(today, first?.tenureMonths ?? 3),
                    manualFeeComponent: '150',
                    discountAmount: '0',
                    recordedPayment: '0',
                    note: '',
                  })
                  setModalOpen(true)
                }}
              >
                <Plus className="w-3.5 h-3.5" /> Record Renewal / Payment
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={() =>
                exportRowsToCsv(
                  'leo-pawndesk-renewals.csv',
                  scopedRenewals.map((r) => ({
                    ref: r.referenceCode,
                    loan: pledges.find((p) => p.id === r.loanId)?.loanRecordId ?? '',
                    version: `v${r.versionNumber}`,
                    renewalDate: r.renewalDate,
                    prevDue: r.previousDueDate,
                    newDue: r.revisedDueDate,
                    payment: r.recordedPayment,
                    status: r.approvalStatus,
                    note: r.note,
                  })),
                  [
                    { header: 'Reference', accessor: (r) => r.ref },
                    { header: 'Loan ID', accessor: (r) => r.loan },
                    { header: 'Version', accessor: (r) => r.version },
                    { header: 'Renewal Date', accessor: (r) => r.renewalDate },
                    { header: 'Previous Due', accessor: (r) => r.prevDue },
                    { header: 'Revised Due', accessor: (r) => r.newDue },
                    { header: 'Recorded Payment', accessor: (r) => r.payment },
                    { header: 'Status', accessor: (r) => r.status },
                    { header: 'Note', accessor: (r) => r.note },
                  ],
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </Button>
          </>
        }
      />

      <DemoDisclaimerBanner compact />

      <div className="surface-card rounded-xl p-3 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search renewal ref, loan ID..." className={`${inputClass} pl-8 py-1.5 text-xs`} />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${selectClass} w-auto py-1.5 text-xs`}>
          <option value="ALL">All Statuses</option>
          <option value="Pending Approval">Pending Approval</option>
          <option value="Posted">Posted</option>
          <option value="Rejected">Rejected</option>
          <option value="Reversed">Reversed</option>
        </select>
      </div>

      {scopedRenewals.length === 0 ? (
        <EmptyState
          icon={<RefreshCw className="w-5 h-5" />}
          title="No renewal records found"
          description="Record a term extension or fictional payment to see explicit arithmetic and version history."
        />
      ) : (
        <div className="surface-card rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-b border-[var(--border-color)]">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Reference</th>
                  <th className="px-3.5 py-2.5 font-semibold">Loan / Customer</th>
                  <th className="px-3.5 py-2.5 font-semibold">Dates (Prev → New)</th>
                  <th className="px-3.5 py-2.5 font-semibold">Computed Breakdown</th>
                  <th className="px-3.5 py-2.5 font-semibold">Recorded Payment</th>
                  <th className="px-3.5 py-2.5 font-semibold">Status</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {scopedRenewals.map((r) => {
                  const loan = pledges.find((p) => p.id === r.loanId)
                  const cus = customers.find((c) => c.id === loan?.customerId)
                  return (
                    <tr key={r.id} className="hover:bg-[var(--bg-subtle)]/50">
                      <td className="px-3.5 py-2.5 tabular-nums">
                        <div className="font-semibold">{r.referenceCode}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">v{r.versionNumber} · {formatDateSafe(r.renewalDate, settings.dateFormat)}</div>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="font-medium tabular-nums">{loan?.loanRecordId ?? '—'}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">{cus?.aliasName ?? '—'}</div>
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <div>{r.previousDueDate} → <strong className="text-emerald-700 dark:text-emerald-400">{r.revisedDueDate}</strong></div>
                        <div className="text-[11px] text-[var(--text-muted)]">{r.revisedTermMonths}m @ {r.revisedRatePct}{loan ? formatRateUnitLabel(loan.rateUnit) : '%'}</div>
                      </td>
                      <td className="px-3.5 py-2.5 text-[11px] tabular-nums">
                        <div>Charge: {formatCurrency(r.calculationBreakdown.computedChargeComponent, settings.currencySymbol)}</div>
                        <div>Fee: {formatCurrency(r.manualFeeComponent, settings.currencySymbol)} · Disc: {formatCurrency(r.discountAmount, settings.currencySymbol)}</div>
                      </td>
                      <td className="px-3.5 py-2.5 font-semibold tabular-nums">
                        {formatCurrency(r.recordedPayment, settings.currencySymbol)}
                      </td>
                      <td className="px-3.5 py-2.5"><StatusBadge label={r.approvalStatus} /></td>
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap space-x-1">
                        {r.approvalStatus === 'Pending Approval' && canApprove && (
                          <>
                            <Button size="sm" variant="primary" onClick={() => {
                              const res = state.reviewRenewal(r.id, 'approve_post', 'Approved & posted from Renewals desk.')
                              if (res.ok) state.addToast('success', 'Renewal posted', `${r.referenceCode} updated loan & ledger.`)
                            }}>
                              <CheckCircle2 className="w-3 h-3" /> Post
                            </Button>
                            <Button size="sm" variant="danger" onClick={() => state.reviewRenewal(r.id, 'reject', 'Rejected during demo review.')}>
                              Reject
                            </Button>
                          </>
                        )}
                        {r.approvalStatus === 'Posted' && canApprove && (
                          <Button size="sm" variant="ghost" onClick={() => {
                            const res = state.reviewRenewal(r.id, 'reverse', 'Reversed renewal demo entry.')
                            if (res.ok) state.addToast('warning', 'Renewal reversed', `Original dates restored and reversal entry posted.`)
                          }}>
                            <RotateCcw className="w-3 h-3" /> Reverse
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Renewal & Payment Memo" subtitle="Saves version snapshot and posts to ledger only after approval.">
        <form onSubmit={handleSubmit} className="space-y-4">
          {errors.form && <div className="p-2.5 rounded-lg bg-rose-500/12 text-xs text-rose-700">{errors.form}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Active Loan Record" required error={errors.loanId}>
              <select value={form.loanId} onChange={(e) => {
                const l = pledges.find((p) => p.id === e.target.value)
                setForm({
                  ...form,
                  loanId: e.target.value,
                  revisedRatePct: String(l?.enteredRatePct ?? 1.5),
                  revisedTermMonths: String(l?.tenureMonths ?? 3),
                  revisedDueDate: computeDueDate(form.renewalDate, l?.tenureMonths ?? 3),
                })
              }} className={selectClass}>
                <option value="">Select loan...</option>
                {eligibleLoans.map((p) => <option key={p.id} value={p.id}>{p.loanRecordId} — ₹{p.approvedPrincipal.toLocaleString('en-IN')}</option>)}
              </select>
            </Field>
            <Field label="Renewal Date" required error={errors.renewalDate}>
              <input type="date" value={form.renewalDate} onChange={(e) => setForm({ ...form, renewalDate: e.target.value, revisedDueDate: computeDueDate(e.target.value, Number(form.revisedTermMonths) || 1) })} className={inputClass} />
            </Field>
            <Field label="Revised Term (Months)" required error={errors.revisedTermMonths}>
              <input type="number" min={1} max={60} value={form.revisedTermMonths} onChange={(e) => setForm({ ...form, revisedTermMonths: e.target.value, revisedDueDate: computeDueDate(form.renewalDate, Number(e.target.value) || 1) })} className={inputClass} />
            </Field>
            <Field label="Revised Due Date" required error={errors.revisedDueDate}>
              <input type="date" value={form.revisedDueDate} onChange={(e) => setForm({ ...form, revisedDueDate: e.target.value })} className={inputClass} />
            </Field>
            <Field label="User-Entered Rate %" required error={errors.revisedRatePct}>
              <input type="number" step="0.05" min={0} value={form.revisedRatePct} onChange={(e) => setForm({ ...form, revisedRatePct: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Manual Fee Component (₹)">
              <input type="number" min={0} value={form.manualFeeComponent} onChange={(e) => setForm({ ...form, manualFeeComponent: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Discount / Waiver (₹)">
              <input type="number" min={0} value={form.discountAmount} onChange={(e) => setForm({ ...form, discountAmount: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Recorded Payment (Demo ₹)" required error={errors.recordedPayment}>
              <input type="number" min={0} value={form.recordedPayment} onChange={(e) => setForm({ ...form, recordedPayment: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <Field label="Renewal Note" required error={errors.note}>
            <textarea rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className={inputClass} placeholder="Reason or demo payment reference..." />
          </Field>

          {preview && (
            <div className="surface-subtle rounded-xl p-3.5 text-xs space-y-1">
              <div className="font-semibold text-gold-800 dark:text-gold-300">Transparent Arithmetic Breakdown</div>
              <div className="flex justify-between"><span>Principal Base</span><span className="tabular-nums">{formatCurrency(preview.principalBase, settings.currencySymbol)}</span></div>
              <div className="flex justify-between"><span>Computed Charge</span><span className="tabular-nums">{formatCurrency(preview.computedChargeComponent, settings.currencySymbol)}</span></div>
              <div className="flex justify-between"><span>Manual Fee − Discount</span><span className="tabular-nums">{formatCurrency(preview.manualFeeComponent - preview.discountAmount, settings.currencySymbol)}</span></div>
              <div className="flex justify-between font-semibold border-t border-[var(--border-color)] pt-1"><span>Total Computed Due</span><span className="tabular-nums">{formatCurrency(preview.totalComputedDue, settings.currencySymbol)}</span></div>
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-semibold"><span>Remaining After Payment</span><span className="tabular-nums">{formatCurrency(preview.remainingBalanceAfter, settings.currencySymbol)}</span></div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Submit Renewal</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
