import { useMemo, useState } from 'react'
import { CheckCircle2, Lock, Plus, Printer, Search, ShieldCheck, XCircle } from 'lucide-react'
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
import { computeLoanEstimatedOutstanding, formatCurrency } from '../domain/calculations'
import { canAccess } from '../domain/permissions'
import type { RedemptionActionType, RedemptionRecord } from '../domain/types'
import { redemptionSchema } from '../domain/validators'
import { filterByBranch } from '../store/selectors'
import { usePawnDeskStore } from '../store/usePawnDeskStore'
import { formatDateSafe } from '../utils/formatters'

export function RedemptionsPage() {
  const state = usePawnDeskStore()
  const { activeBranchId, activeRole, settings, pledges, items, customers, users } = state
  const canCreate = canAccess(activeRole, 'redemptions', 'create')
  const canApprove = canAccess(activeRole, 'redemptions', 'approve')

  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [receiptTarget, setReceiptTarget] = useState<RedemptionRecord | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const eligibleLoans = useMemo(
    () =>
      filterByBranch(pledges, activeBranchId).filter(
        (p) => !p.archived && !['Closed', 'Rejected', 'Cancelled', 'Draft', 'Pending Review'].includes(p.status),
      ),
    [pledges, activeBranchId],
  )

  const [form, setForm] = useState({
    loanId: '',
    requestedAction: 'Full Redemption' as RedemptionActionType,
    requestedDate: new Date().toISOString().slice(0, 10),
    enteredSettlementAmount: '0',
    taxRatePct: String(settings.defaultTaxRatePct),
    reviewerId: users.find((u) => u.role === 'reviewer_demo')?.id ?? users[0]?.id ?? '',
    handoverNote: 'Fictional release check completed; sealed packet verified.',
  })

  const scoped = useMemo(() => {
    return filterByBranch(state.redemptions, activeBranchId).filter((r) => {
      const q = search.trim().toLowerCase()
      if (!q) return true
      const loan = pledges.find((p) => p.id === r.loanId)
      return (
        r.referenceCode.toLowerCase().includes(q) ||
        r.recordedReceiptRef.toLowerCase().includes(q) ||
        (loan?.loanRecordId.toLowerCase().includes(q) ?? false)
      )
    })
  }, [state.redemptions, activeBranchId, search, pledges])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = redemptionSchema.safeParse({
      ...form,
      enteredSettlementAmount: Number(form.enteredSettlementAmount),
    })
    if (!parsed.success) {
      const errs: Record<string, string> = {}
      for (const iss of parsed.error.issues) errs[String(iss.path[0] ?? 'form')] = iss.message
      setErrors(errs)
      return
    }
    const res = state.createRedemption({
      ...parsed.data,
      taxRatePct: Number(form.taxRatePct) || 0,
    })
    if (!res.ok) {
      setErrors({ form: res.error ?? 'Could not create redemption request.' })
      return
    }
    state.addToast('success', 'Redemption request queued', 'Local review is required before item release.')
    setModalOpen(false)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="05 · Redemption & Closure"
        subtitle="Mandatory documented local review before release. Prevents double redemption and closes linked loan, custody, and ledger."
        badge={`${scoped.length} requests`}
        actions={
          canCreate && (
            <Button
              variant="primary"
              onClick={() => {
                setErrors({})
                const first = eligibleLoans[0]
                const est = first ? computeLoanEstimatedOutstanding(first, state.ledger) : 0
                setForm((f) => ({
                  ...f,
                  loanId: first?.id ?? '',
                  enteredSettlementAmount: String(est),
                }))
                setModalOpen(true)
              }}
            >
              <Plus className="w-3.5 h-3.5" /> Request Redemption
            </Button>
          )
        }
      />

      <DemoDisclaimerBanner compact />

      <div className="surface-card rounded-xl p-3 flex items-center gap-2">
        <div className="relative flex-1 max-w-xs">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ref, receipt, loan ID..." className={`${inputClass} pl-8 py-1.5 text-xs`} />
        </div>
      </div>

      {scoped.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="w-5 h-5" />}
          title="No redemption records"
          description="Submit a fictional redemption request to walk through review, release, and demo receipt generation."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {scoped.map((r) => {
            const loan = pledges.find((p) => p.id === r.loanId)
            const itm = items.find((i) => i.id === r.itemId)
            const cus = customers.find((c) => c.id === loan?.customerId)
            const reviewer = users.find((u) => u.id === r.reviewerId)
            return (
              <div key={r.id} className="surface-card rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold tabular-nums">{r.referenceCode}</span>
                      <StatusBadge label={r.status} />
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      Loan {loan?.loanRecordId} · {itm?.itemCode} · {cus?.aliasName}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatCurrency(r.totalWithTax, settings.currencySymbol)}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)] tabular-nums">{r.recordedReceiptRef}</div>
                  </div>
                </div>

                <div className="surface-subtle rounded-lg p-3 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Action / Date:</span>
                    <span>{r.requestedAction} · {formatDateSafe(r.requestedDate, settings.dateFormat)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Base Settlement:</span>
                    <span className="tabular-nums">{formatCurrency(r.enteredSettlementAmount, settings.currencySymbol)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">{r.taxLabel} ({r.taxRatePct}%):</span>
                    <span className="tabular-nums">{formatCurrency(r.taxAmount, settings.currencySymbol)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Assigned Reviewer:</span>
                    <span>{reviewer?.name ?? '—'}</span>
                  </div>
                </div>

                <p className="text-[11px] text-[var(--text-secondary)]">
                  <strong>Handover Note:</strong> {r.handoverNote}
                </p>

                <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-[var(--border-color)]">
                  <Button size="sm" variant="secondary" onClick={() => setReceiptTarget(r)}>
                    <Printer className="w-3.5 h-3.5" /> Demo Receipt
                  </Button>
                  {canApprove && r.status !== 'Released & Closed' && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          const res = state.reviewRedemption(r.id, 'approve_release', 'Local review approved; item released & closed.')
                          if (!res.ok) state.addToast('error', 'Blocked', res.error)
                          else state.addToast('success', 'Released & Closed', `${loan?.loanRecordId} closed and ledger posted.`)
                        }}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Release
                      </Button>
                      <Button
                        size="sm"
                        variant="gold"
                        onClick={() => state.reviewRedemption(r.id, 'hold', 'Held pending additional check.')}
                      >
                        <Lock className="w-3.5 h-3.5" /> Hold
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => state.reviewRedemption(r.id, 'reject', 'Rejected during demo review.')}
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Request Redemption Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Request Redemption & Closure" subtitle="Double redemption is automatically blocked for closed or queued loans.">
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {errors.form && <div className="p-2.5 rounded-lg bg-rose-500/12 text-xs text-rose-700">{errors.form}</div>}
          <Field label="Pledge Loan" required error={errors.loanId}>
            <select value={form.loanId} onChange={(e) => {
              const l = pledges.find((p) => p.id === e.target.value)
              const est = l ? computeLoanEstimatedOutstanding(l, state.ledger) : 0
              setForm({ ...form, loanId: e.target.value, enteredSettlementAmount: String(est) })
            }} className={selectClass}>
              <option value="">Select loan...</option>
              {eligibleLoans.map((p) => <option key={p.id} value={p.id}>{p.loanRecordId} — {p.status}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Requested Action">
              <select value={form.requestedAction} onChange={(e) => setForm({ ...form, requestedAction: e.target.value as RedemptionActionType })} className={selectClass}>
                <option value="Full Redemption">Full Redemption</option>
                <option value="Closure Review">Closure Review</option>
                <option value="Partial Release Request">Partial Release Request</option>
              </select>
            </Field>
            <Field label="Requested Date" required>
              <input type="date" value={form.requestedDate} onChange={(e) => setForm({ ...form, requestedDate: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Entered Settlement Amount (₹)" required error={errors.enteredSettlementAmount}>
              <input type="number" min={0} step="0.01" value={form.enteredSettlementAmount} onChange={(e) => setForm({ ...form, enteredSettlementAmount: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Configurable Demo Tax %">
              <input type="number" min={0} max={100} step="0.1" value={form.taxRatePct} onChange={(e) => setForm({ ...form, taxRatePct: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <Field label="Reviewer for Release Approval" required>
            <select value={form.reviewerId} onChange={(e) => setForm({ ...form, reviewerId: e.target.value })} className={selectClass}>
              {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </Field>
          <Field label="Handover Note" required error={errors.handoverNote}>
            <textarea rows={2} value={form.handoverNote} onChange={(e) => setForm({ ...form, handoverNote: e.target.value })} className={inputClass} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Queue for Review</Button>
          </div>
        </form>
      </Modal>

      {/* Printable Demo Receipt Modal */}
      <Modal
        open={Boolean(receiptTarget)}
        onClose={() => setReceiptTarget(null)}
        title="Printable Demo Receipt"
        subtitle="Synthetic demonstration document — not a valid tax invoice or banking receipt."
        size="md"
      >
        {receiptTarget && (() => {
          const loan = pledges.find((p) => p.id === receiptTarget.loanId)
          const itm = items.find((i) => i.id === receiptTarget.itemId)
          const cus = customers.find((c) => c.id === loan?.customerId)
          const branch = state.branches.find((b) => b.id === receiptTarget.branchId)
          return (
            <div className="space-y-4">
              <div className="border-2 border-dashed border-gold-500/50 rounded-xl p-5 space-y-3 bg-[var(--bg-card)]">
                <div className="flex items-start justify-between border-b border-[var(--border-color)] pb-3">
                  <div className="flex items-center gap-2.5">
                    <img src={settings.logoUrl || '/logo.png'} alt="Legendary One" className="w-8 h-8 object-contain" />
                    <div>
                      <div className="font-semibold text-sm">{settings.companyName}</div>
                      <div className="text-[10px] text-[var(--text-muted)]">{branch?.name} · {settings.gstinDemoPlaceholder}</div>
                    </div>
                  </div>
                  <div className="text-right text-[11px]">
                    <div className="font-bold text-gold-700 dark:text-gold-400">DEMO RECEIPT</div>
                    <div className="tabular-nums font-semibold">{receiptTarget.recordedReceiptRef}</div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div><span className="text-[var(--text-muted)]">Customer Alias:</span><div className="font-medium">{cus?.aliasName}</div></div>
                  <div><span className="text-[var(--text-muted)]">Loan / Item:</span><div className="font-medium tabular-nums">{loan?.loanRecordId} / {itm?.itemCode}</div></div>
                  <div><span className="text-[var(--text-muted)]">Date:</span><div>{formatDateSafe(receiptTarget.requestedDate, settings.dateFormat)}</div></div>
                  <div><span className="text-[var(--text-muted)]">Status:</span><div><StatusBadge label={receiptTarget.status} /></div></div>
                </div>
                <div className="border-t border-[var(--border-color)] pt-2.5 space-y-1 text-xs">
                  <div className="flex justify-between"><span>Entered Settlement Base</span><span className="tabular-nums">{formatCurrency(receiptTarget.enteredSettlementAmount, settings.currencySymbol)}</span></div>
                  <div className="flex justify-between"><span>{receiptTarget.taxLabel} ({receiptTarget.taxRatePct}%)</span><span className="tabular-nums">{formatCurrency(receiptTarget.taxAmount, settings.currencySymbol)}</span></div>
                  <div className="flex justify-between font-bold text-sm pt-1 border-t border-[var(--border-color)]"><span>Total Recorded</span><span className="tabular-nums text-emerald-700 dark:text-emerald-400">{formatCurrency(receiptTarget.totalWithTax, settings.currencySymbol)}</span></div>
                </div>
                <p className="text-[10px] text-[var(--text-muted)] italic pt-2 border-t border-[var(--border-color)]">
                  {settings.receiptFooterNote}
                </p>
              </div>
              <div className="flex justify-end gap-2 no-print">
                <Button variant="secondary" onClick={() => setReceiptTarget(null)}>Close</Button>
                <Button variant="primary" onClick={() => window.print()}>
                  <Printer className="w-3.5 h-3.5" /> Print Receipt
                </Button>
              </div>
            </div>
          )
        })()}
      </Modal>
    </div>
  )
}
