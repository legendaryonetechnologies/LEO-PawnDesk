import { useMemo, useState } from 'react'
import { Download, FileSpreadsheet, FileText, Plus, RotateCcw, Search } from 'lucide-react'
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
import { formatCurrency, roundMoney } from '../domain/calculations'
import { canAccess } from '../domain/permissions'
import type { LedgerTxType } from '../domain/types'
import { ledgerManualSchema } from '../domain/validators'
import { filterByBranch } from '../store/selectors'
import { usePawnDeskStore } from '../store/usePawnDeskStore'
import { exportRowsToCsv, exportRowsToExcel, exportRowsToPdf } from '../utils/exporters'
import { formatDateSafe } from '../utils/formatters'

export function LedgerPage() {
  const state = usePawnDeskStore()
  const { activeBranchId, activeRole, settings, branches, pledges } = state
  const canCreate = canAccess(activeRole, 'ledger', 'create')
  const canReverse = canAccess(activeRole, 'ledger', 'approve') || canAccess(activeRole, 'ledger', 'edit')

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('ALL')
  const [stateFilter, setStateFilter] = useState('ALL')
  const [createOpen, setCreateOpen] = useState(false)
  const [reverseId, setReverseId] = useState<string | null>(null)
  const [reverseReason, setReverseReason] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const [form, setForm] = useState({
    branchId: activeBranchId === 'ALL' ? branches[0]?.id ?? '' : activeBranchId,
    loanId: '',
    transactionType: 'Fee Charge' as LedgerTxType,
    direction: 'Debit' as 'Debit' | 'Credit',
    amount: '350',
    taxAmount: '0',
    entryDate: new Date().toISOString().slice(0, 10),
    description: '',
  })

  const filtered = useMemo(() => {
    return filterByBranch(state.ledger, activeBranchId)
      .filter((e) => (typeFilter === 'ALL' ? true : e.transactionType === typeFilter))
      .filter((e) => (stateFilter === 'ALL' ? true : e.postingState === stateFilter))
      .filter((e) => {
        const q = search.trim().toLowerCase()
        if (!q) return true
        const loan = pledges.find((p) => p.id === e.loanId)
        return (
          e.referenceCode.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q) ||
          (loan?.loanRecordId.toLowerCase().includes(q) ?? false)
        )
      })
  }, [state.ledger, activeBranchId, typeFilter, stateFilter, search, pledges])

  const totals = useMemo(() => {
    const posted = filtered.filter((e) => e.postingState === 'Posted')
    const debits = roundMoney(posted.filter((e) => e.direction === 'Debit').reduce((s, e) => s + e.amount, 0))
    const credits = roundMoney(posted.filter((e) => e.direction === 'Credit').reduce((s, e) => s + e.amount, 0))
    return { debits, credits, net: roundMoney(debits - credits), count: posted.length }
  }, [filtered])

  const exportCols = [
    { header: 'Journal Ref', accessor: (r: Record<string, unknown>) => String(r.ref) },
    { header: 'Date', accessor: (r: Record<string, unknown>) => String(r.date) },
    { header: 'Loan ID', accessor: (r: Record<string, unknown>) => String(r.loanId) },
    { header: 'Type', accessor: (r: Record<string, unknown>) => String(r.type) },
    { header: 'Direction', accessor: (r: Record<string, unknown>) => String(r.direction) },
    { header: 'Amount (INR)', accessor: (r: Record<string, unknown>) => Number(r.amount) },
    { header: 'State', accessor: (r: Record<string, unknown>) => String(r.state) },
    { header: 'Description', accessor: (r: Record<string, unknown>) => String(r.description) },
  ]

  const exportRows = filtered.map((e) => ({
    ref: e.referenceCode,
    date: e.entryDate,
    loanId: pledges.find((p) => p.id === e.loanId)?.loanRecordId ?? '—',
    type: e.transactionType,
    direction: e.direction,
    amount: e.amount,
    state: e.postingState,
    description: e.description,
  }))

  const submitEntry = (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = ledgerManualSchema.safeParse({
      ...form,
      amount: Number(form.amount),
      taxAmount: Number(form.taxAmount),
    })
    if (!parsed.success) {
      const errs: Record<string, string> = {}
      for (const iss of parsed.error.issues) errs[String(iss.path[0] ?? 'form')] = iss.message
      setErrors(errs)
      return
    }
    const res = state.createManualLedgerEntry(parsed.data)
    if (!res.ok) {
      setErrors({ form: res.error ?? 'Failed to post entry.' })
      return
    }
    state.addToast('success', 'Ledger entry posted', 'Recorded locally in demo journal.')
    setCreateOpen(false)
  }

  const submitReversal = (e: React.FormEvent) => {
    e.preventDefault()
    if (!reverseId) return
    const res = state.reverseLedgerEntry(reverseId, reverseReason)
    if (!res.ok) {
      setErrors({ rev: res.error ?? 'Reversal failed.' })
      return
    }
    state.addToast('warning', 'Entry reversed', 'Original row preserved; offsetting reversal posted.')
    setReverseId(null)
    setReverseReason('')
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="06 · Ledger & Local Books"
        subtitle="Fictional local accounting journal with reversible entries. No destructive deletion of posted records."
        badge={`${totals.count} posted`}
        actions={
          <>
            {canCreate && (
              <Button variant="primary" onClick={() => { setErrors({}); setCreateOpen(true) }}>
                <Plus className="w-3.5 h-3.5" /> Post Manual Entry
              </Button>
            )}
            <Button variant="ghost" onClick={() => exportRowsToCsv('leo-pawndesk-ledger.csv', exportRows, exportCols)}>
              <Download className="w-3.5 h-3.5" /> CSV
            </Button>
            <Button variant="ghost" onClick={() => exportRowsToExcel('leo-pawndesk-ledger.xlsx', 'Ledger', exportRows, exportCols)}>
              <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
            </Button>
            <Button
              variant="ghost"
              onClick={() =>
                exportRowsToPdf({
                  filename: 'leo-pawndesk-ledger.pdf',
                  title: 'Local Accounting Journal (Filtered)',
                  subtitle: `Net Posted Balance: ${formatCurrency(totals.net, settings.currencySymbol)}`,
                  companyName: settings.companyName,
                  rows: exportRows,
                  columns: exportCols,
                })
              }
            >
              <FileText className="w-3.5 h-3.5" /> PDF
            </Button>
          </>
        }
      />

      <DemoDisclaimerBanner compact />

      {/* Reconciliation Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-card rounded-xl p-4">
          <div className="text-xs text-[var(--text-muted)]">Posted Debits (Disbursements / Fees)</div>
          <div className="text-xl font-semibold tabular-nums mt-1">{formatCurrency(totals.debits, settings.currencySymbol)}</div>
        </div>
        <div className="surface-card rounded-xl p-4">
          <div className="text-xs text-[var(--text-muted)]">Posted Credits (Payments / Settlements)</div>
          <div className="text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">{formatCurrency(totals.credits, settings.currencySymbol)}</div>
        </div>
        <div className="surface-card rounded-xl p-4">
          <div className="text-xs text-[var(--text-muted)]">Net Recorded Balance (Debit − Credit)</div>
          <div className="text-xl font-semibold tabular-nums text-gold-800 dark:text-gold-300 mt-1">{formatCurrency(totals.net, settings.currencySymbol)}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="surface-card rounded-xl p-3 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search journal ref, loan, desc..." className={`${inputClass} pl-8 py-1.5 text-xs`} />
        </div>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className={`${selectClass} w-auto py-1.5 text-xs`}>
          <option value="ALL">All Types</option>
          <option value="Disbursement Memo">Disbursement Memo</option>
          <option value="Renewal Payment">Renewal Payment</option>
          <option value="Fee Charge">Fee Charge</option>
          <option value="Redemption Settlement">Redemption Settlement</option>
          <option value="Manual Adjustment">Manual Adjustment</option>
          <option value="Reversal">Reversal</option>
        </select>
        <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} className={`${selectClass} w-auto py-1.5 text-xs`}>
          <option value="ALL">All States</option>
          <option value="Posted">Posted</option>
          <option value="Reversed">Reversed</option>
        </select>
      </div>

      {/* Table */}
      <div className="surface-card rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-b border-[var(--border-color)]">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Journal Ref</th>
                <th className="px-3.5 py-2.5 font-semibold">Date</th>
                <th className="px-3.5 py-2.5 font-semibold">Loan</th>
                <th className="px-3.5 py-2.5 font-semibold">Type</th>
                <th className="px-3.5 py-2.5 font-semibold">Description</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">Amount</th>
                <th className="px-3.5 py-2.5 font-semibold">State</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {filtered.map((e) => {
                const loan = pledges.find((p) => p.id === e.loanId)
                return (
                  <tr key={e.id} className="hover:bg-[var(--bg-subtle)]/50">
                    <td className="px-3.5 py-2.5 font-semibold tabular-nums">{e.referenceCode}</td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">{formatDateSafe(e.entryDate, settings.dateFormat)}</td>
                    <td className="px-3.5 py-2.5 tabular-nums">{loan?.loanRecordId ?? '—'}</td>
                    <td className="px-3.5 py-2.5">{e.transactionType}</td>
                    <td className="px-3.5 py-2.5 max-w-xs truncate">{e.description}</td>
                    <td className={`px-3.5 py-2.5 text-right font-semibold tabular-nums ${e.direction === 'Credit' ? 'text-emerald-700 dark:text-emerald-400' : ''}`}>
                      {e.direction === 'Credit' ? '+' : '-'}{formatCurrency(e.amount, settings.currencySymbol)}
                    </td>
                    <td className="px-3.5 py-2.5"><StatusBadge label={e.postingState} /></td>
                    <td className="px-3.5 py-2.5 text-right">
                      {canReverse && e.postingState === 'Posted' && e.transactionType !== 'Reversal' && (
                        <Button size="sm" variant="ghost" onClick={() => { setErrors({}); setReverseId(e.id); setReverseReason('') }}>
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

      {/* Manual Entry Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Post Manual Demo Ledger Entry" subtitle="Adds a local journal record with full audit trail." size="md">
        <form onSubmit={submitEntry} className="space-y-3.5">
          {errors.form && <div className="p-2.5 rounded-lg bg-rose-500/12 text-xs text-rose-700">{errors.form}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Branch" required>
              <select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} className={selectClass}>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.code} · {b.name}</option>)}
              </select>
            </Field>
            <Field label="Linked Loan (Optional)">
              <select value={form.loanId} onChange={(e) => setForm({ ...form, loanId: e.target.value })} className={selectClass}>
                <option value="">None</option>
                {pledges.map((p) => <option key={p.id} value={p.id}>{p.loanRecordId}</option>)}
              </select>
            </Field>
            <Field label="Transaction Type">
              <select value={form.transactionType} onChange={(e) => setForm({ ...form, transactionType: e.target.value as LedgerTxType })} className={selectClass}>
                <option value="Fee Charge">Fee Charge</option>
                <option value="Manual Adjustment">Manual Adjustment</option>
                <option value="Renewal Payment">Renewal Payment</option>
                <option value="Disbursement Memo">Disbursement Memo</option>
                <option value="Tax Component Memo">Tax Component Memo</option>
              </select>
            </Field>
            <Field label="Direction">
              <select value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value as 'Debit' | 'Credit' })} className={selectClass}>
                <option value="Debit">Debit (Receivable/Out)</option>
                <option value="Credit">Credit (Payment/In)</option>
              </select>
            </Field>
            <Field label="Amount (₹)" required error={errors.amount}>
              <input type="number" min={0.01} step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Entry Date" required>
              <input type="date" value={form.entryDate} onChange={(e) => setForm({ ...form, entryDate: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <Field label="Description" required error={errors.description}>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputClass} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Post Entry</Button>
          </div>
        </form>
      </Modal>

      {/* Reversal Modal */}
      <Modal open={Boolean(reverseId)} onClose={() => setReverseId(null)} title="Reverse Posted Ledger Entry" subtitle="Preserves original entry and posts an offsetting reversal record." size="md">
        <form onSubmit={submitReversal} className="space-y-3.5">
          {errors.rev && <div className="p-2.5 rounded-lg bg-rose-500/12 text-xs text-rose-700">{errors.rev}</div>}
          <Field label="Reversal Reason" required>
            <textarea rows={2} value={reverseReason} onChange={(e) => setReverseReason(e.target.value)} className={inputClass} placeholder="Explain why this demo entry is being reversed..." />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setReverseId(null)}>Cancel</Button>
            <Button type="submit" variant="danger">Confirm Reversal</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
