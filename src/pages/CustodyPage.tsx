import { useMemo, useState } from 'react'
import { ArrowRightLeft, Download, LayoutGrid, List, Plus, Search, Vault } from 'lucide-react'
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
import { canAccess } from '../domain/permissions'
import type { CustodyRecord, CustodyStatus } from '../domain/types'
import { custodySchema } from '../domain/validators'
import { filterByBranch } from '../store/selectors'
import { usePawnDeskStore } from '../store/usePawnDeskStore'
import { exportRowsToCsv } from '../utils/exporters'
import { formatDateSafe } from '../utils/formatters'

export function CustodyPage() {
  const state = usePawnDeskStore()
  const { activeBranchId, activeRole, settings, items, pledges, users } = state
  const canEdit = canAccess(activeRole, 'custody', 'edit') || canAccess(activeRole, 'custody', 'create')

  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')

  const [assignOpen, setAssignOpen] = useState(false)
  const [moveTarget, setMoveTarget] = useState<CustodyRecord | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const [assignForm, setAssignForm] = useState({
    itemId: '',
    branchId: activeBranchId === 'ALL' ? state.branches[0]?.id ?? '' : activeBranchId,
    uniqueTag: `TAG-${Math.floor(400 + Math.random() * 599)}`,
    storageLocationLabel: settings.vaultLocations[0] ?? 'Vault A · Shelf 1 · Box 01',
    status: 'In Vault' as CustodyStatus,
    holdTransferRecord: 'None',
    custodyDate: new Date().toISOString().slice(0, 10),
    reviewerId: users.find((u) => u.role === 'inventory_custodian')?.id ?? users[0]?.id ?? '',
  })

  const [moveForm, setMoveForm] = useState({
    action: 'Location Move' as CustodyRecord['movements'][number]['action'],
    toLocation: settings.vaultLocations[0] ?? '',
    newStatus: 'In Vault' as CustodyStatus,
    note: '',
  })

  const scopedCustody = useMemo(() => {
    return filterByBranch(state.custody, activeBranchId)
      .filter((c) => !c.archived)
      .filter((c) => (statusFilter === 'ALL' ? true : c.status === statusFilter))
      .filter((c) => {
        const q = search.trim().toLowerCase()
        if (!q) return true
        const itm = items.find((i) => i.id === c.itemId)
        return (
          c.uniqueTag.toLowerCase().includes(q) ||
          c.storageLocationLabel.toLowerCase().includes(q) ||
          c.referenceCode.toLowerCase().includes(q) ||
          (itm?.itemCode.toLowerCase().includes(q) ?? false)
        )
      })
  }, [state.custody, activeBranchId, statusFilter, search, items])

  const untaggedItems = useMemo(() => {
    const tagged = new Set(state.custody.filter((c) => !c.archived && c.status !== 'Released').map((c) => c.itemId))
    return filterByBranch(items, activeBranchId).filter((i) => !i.archived && i.status !== 'Released' && !tagged.has(i.id))
  }, [items, state.custody, activeBranchId])

  const handleAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = custodySchema.safeParse(assignForm)
    if (!parsed.success) {
      const errs: Record<string, string> = {}
      for (const iss of parsed.error.issues) errs[String(iss.path[0] ?? 'form')] = iss.message
      setErrors(errs)
      return
    }
    const linkedPledge = pledges.find((p) => p.itemId === parsed.data.itemId && !p.archived && p.status !== 'Closed')
    const res = state.upsertCustody({
      ...parsed.data,
      loanId: linkedPledge?.id,
    })
    if (!res.ok) {
      setErrors({ form: res.error ?? 'Failed to assign custody tag.' })
      return
    }
    state.addToast('success', 'Custody record saved', `Tag ${parsed.data.uniqueTag.toUpperCase()} logged.`)
    setAssignOpen(false)
  }

  const handleMoveSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!moveTarget) return
    if (!moveForm.toLocation.trim() || !moveForm.note.trim()) {
      setErrors({ move: 'Location and movement note are required.' })
      return
    }
    const res = state.recordCustodyMovement(moveTarget.id, moveForm)
    if (!res.ok) {
      setErrors({ move: res.error ?? 'Movement failed.' })
      return
    }
    state.addToast('success', 'Movement recorded', `${moveTarget.uniqueTag} updated to ${moveForm.newStatus}.`)
    setMoveTarget(null)
  }

  const handleExport = () => {
    exportRowsToCsv(
      'leo-pawndesk-custody.csv',
      scopedCustody.map((c) => ({
        ref: c.referenceCode,
        tag: c.uniqueTag,
        item: items.find((i) => i.id === c.itemId)?.itemCode ?? '',
        location: c.storageLocationLabel,
        status: c.status,
        holdRecord: c.holdTransferRecord,
        custodyDate: c.custodyDate,
        movements: c.movements.length,
      })),
      [
        { header: 'Reference', accessor: (r) => r.ref },
        { header: 'Unique Tag', accessor: (r) => r.tag },
        { header: 'Item Code', accessor: (r) => r.item },
        { header: 'Vault Location', accessor: (r) => r.location },
        { header: 'Status', accessor: (r) => r.status },
        { header: 'Hold/Transfer Record', accessor: (r) => r.holdRecord },
        { header: 'Custody Date', accessor: (r) => r.custodyDate },
        { header: 'Movements', accessor: (r) => r.movements },
      ],
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="03 · Custody & Inventory"
        subtitle="One item per active pledge, unique vault tag enforcement, and auditable movement history."
        badge={`${scopedCustody.length} tagged`}
        actions={
          <>
            {canEdit && (
              <Button
                variant="primary"
                onClick={() => {
                  setErrors({})
                  setAssignForm((f) => ({
                    ...f,
                    itemId: untaggedItems[0]?.id ?? '',
                    branchId: untaggedItems[0]?.branchId ?? f.branchId,
                    uniqueTag: `TAG-${Math.floor(400 + Math.random() * 599)}`,
                  }))
                  setAssignOpen(true)
                }}
              >
                <Plus className="w-3.5 h-3.5" /> Assign Vault Tag
              </Button>
            )}
            <Button variant="ghost" onClick={handleExport}><Download className="w-3.5 h-3.5" /> CSV</Button>
          </>
        }
      />

      <DemoDisclaimerBanner compact />

      <div className="surface-card rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tag, locker, item..." className={`${inputClass} pl-8 py-1.5 text-xs`} />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${selectClass} w-auto py-1.5 text-xs`}>
            <option value="ALL">All Statuses</option>
            <option value="In Vault">In Vault</option>
            <option value="On Hold">On Hold</option>
            <option value="Inspection Review">Inspection Review</option>
            <option value="In Transfer">In Transfer</option>
            <option value="Released">Released</option>
          </select>
        </div>

        <div className="flex items-center gap-1 bg-[var(--bg-subtle)] p-1 rounded-lg border border-[var(--border-color)] self-start">
          <button type="button" onClick={() => setViewMode('grid')} className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1 cursor-pointer ${viewMode === 'grid' ? 'bg-[var(--bg-card)] shadow text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>
            <LayoutGrid className="w-3.5 h-3.5" /> Vault Grid
          </button>
          <button type="button" onClick={() => setViewMode('table')} className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1 cursor-pointer ${viewMode === 'table' ? 'bg-[var(--bg-card)] shadow text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>
            <List className="w-3.5 h-3.5" /> Journal
          </button>
        </div>
      </div>

      {scopedCustody.length === 0 ? (
        <EmptyState
          icon={<Vault className="w-5 h-5" />}
          title="No vault custody records match"
          description="Assign a unique custody tag to any recorded pledged item."
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {scopedCustody.map((c) => {
            const itm = items.find((i) => i.id === c.itemId)
            const loan = pledges.find((p) => p.id === c.loanId)
            return (
              <div key={c.id} className="surface-card rounded-xl p-4 space-y-3 hover:border-emerald-600/40 transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">{c.uniqueTag}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{c.storageLocationLabel}</div>
                  </div>
                  <StatusBadge label={c.status} />
                </div>
                <div className="surface-subtle rounded-lg p-2.5 text-xs space-y-1">
                  <div className="font-medium text-[var(--text-primary)]">{itm?.itemCode ?? 'Item'} · {itm?.category}</div>
                  <div className="text-[11px] text-[var(--text-secondary)] truncate">{itm?.description}</div>
                  {loan && <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium tabular-nums">Loan: {loan.loanRecordId}</div>}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  <span className="font-medium">Note:</span> {c.holdTransferRecord || 'None'}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[var(--border-color)] text-[11px]">
                  <span className="text-[var(--text-muted)]">{c.movements.length} move(s) · {formatDateSafe(c.custodyDate, settings.dateFormat)}</span>
                  {canEdit && c.status !== 'Released' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setErrors({})
                        setMoveTarget(c)
                        setMoveForm({
                          action: 'Location Move',
                          toLocation: c.storageLocationLabel,
                          newStatus: c.status,
                          note: '',
                        })
                      }}
                    >
                      <ArrowRightLeft className="w-3 h-3" /> Move / Hold
                    </Button>
                  )}
                </div>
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
                  <th className="px-3.5 py-2.5 font-semibold">Unique Tag</th>
                  <th className="px-3.5 py-2.5 font-semibold">Item / Loan</th>
                  <th className="px-3.5 py-2.5 font-semibold">Location Label</th>
                  <th className="px-3.5 py-2.5 font-semibold">Hold / Transfer Record</th>
                  <th className="px-3.5 py-2.5 font-semibold">Custody Date</th>
                  <th className="px-3.5 py-2.5 font-semibold">Status</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {scopedCustody.map((c) => {
                  const itm = items.find((i) => i.id === c.itemId)
                  return (
                    <tr key={c.id} className="hover:bg-[var(--bg-subtle)]/50">
                      <td className="px-3.5 py-2.5 font-semibold tabular-nums">{c.uniqueTag}</td>
                      <td className="px-3.5 py-2.5">{itm?.itemCode ?? '—'}</td>
                      <td className="px-3.5 py-2.5">{c.storageLocationLabel}</td>
                      <td className="px-3.5 py-2.5 max-w-xs truncate">{c.holdTransferRecord}</td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">{formatDateSafe(c.custodyDate, settings.dateFormat)}</td>
                      <td className="px-3.5 py-2.5"><StatusBadge label={c.status} /></td>
                      <td className="px-3.5 py-2.5 text-right">
                        {canEdit && c.status !== 'Released' && (
                          <Button size="sm" variant="ghost" onClick={() => { setErrors({}); setMoveTarget(c); setMoveForm({ action: 'Location Move', toLocation: c.storageLocationLabel, newStatus: c.status, note: '' }) }}>
                            Log Move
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

      {/* Assign Modal */}
      <Modal open={assignOpen} onClose={() => setAssignOpen(false)} title="Assign Vault Custody Tag" subtitle="Unique tag enforced across all active items.">
        <form onSubmit={handleAssignSubmit} className="space-y-3.5">
          {errors.form && <div className="p-2.5 rounded-lg bg-rose-500/12 text-xs text-rose-700">{errors.form}</div>}
          {untaggedItems.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">Every active item in this branch already has a custody tag assigned.</p>
          ) : (
            <>
              <Field label="Item" required error={errors.itemId}>
                <select value={assignForm.itemId} onChange={(e) => {
                  const itm = items.find((i) => i.id === e.target.value)
                  setAssignForm({ ...assignForm, itemId: e.target.value, branchId: itm?.branchId ?? assignForm.branchId })
                }} className={selectClass}>
                  <option value="">Select item...</option>
                  {untaggedItems.map((i) => <option key={i.id} value={i.id}>{i.itemCode} — {i.description.slice(0, 42)}</option>)}
                </select>
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Unique Tag" required error={errors.uniqueTag}>
                  <input value={assignForm.uniqueTag} onChange={(e) => setAssignForm({ ...assignForm, uniqueTag: e.target.value })} className={inputClass} />
                </Field>
                <Field label="Storage Location" required error={errors.storageLocationLabel}>
                  <select value={assignForm.storageLocationLabel} onChange={(e) => setAssignForm({ ...assignForm, storageLocationLabel: e.target.value })} className={selectClass}>
                    {settings.vaultLocations.map((loc) => <option key={loc} value={loc}>{loc}</option>)}
                  </select>
                </Field>
                <Field label="Status">
                  <select value={assignForm.status} onChange={(e) => setAssignForm({ ...assignForm, status: e.target.value as CustodyStatus })} className={selectClass}>
                    <option value="In Vault">In Vault</option>
                    <option value="On Hold">On Hold</option>
                    <option value="Inspection Review">Inspection Review</option>
                    <option value="Awaiting Vault">Awaiting Vault</option>
                  </select>
                </Field>
                <Field label="Custody Date" required>
                  <input type="date" value={assignForm.custodyDate} onChange={(e) => setAssignForm({ ...assignForm, custodyDate: e.target.value })} className={inputClass} />
                </Field>
              </div>
              <Field label="Hold / Transfer Record">
                <input value={assignForm.holdTransferRecord} onChange={(e) => setAssignForm({ ...assignForm, holdTransferRecord: e.target.value })} className={inputClass} />
              </Field>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setAssignOpen(false)}>Cancel</Button>
                <Button type="submit" variant="primary">Save Custody Tag</Button>
              </div>
            </>
          )}
        </form>
      </Modal>

      {/* Move / Hold Modal */}
      <Modal open={Boolean(moveTarget)} onClose={() => setMoveTarget(null)} title={`Log Movement · ${moveTarget?.uniqueTag}`} subtitle="Appends an immutable entry to custody movement history.">
        <form onSubmit={handleMoveSubmit} className="space-y-3.5">
          {errors.move && <div className="p-2.5 rounded-lg bg-rose-500/12 text-xs text-rose-700">{errors.move}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Action">
              <select value={moveForm.action} onChange={(e) => setMoveForm({ ...moveForm, action: e.target.value as CustodyRecord['movements'][number]['action'] })} className={selectClass}>
                <option value="Location Move">Location Move</option>
                <option value="Hold Placed">Hold Placed</option>
                <option value="Hold Released">Hold Released</option>
                <option value="Transfer Initiated">Transfer Initiated</option>
                <option value="Audit Check">Audit Check</option>
              </select>
            </Field>
            <Field label="New Status">
              <select value={moveForm.newStatus} onChange={(e) => setMoveForm({ ...moveForm, newStatus: e.target.value as CustodyStatus })} className={selectClass}>
                <option value="In Vault">In Vault</option>
                <option value="On Hold">On Hold</option>
                <option value="In Transfer">In Transfer</option>
                <option value="Inspection Review">Inspection Review</option>
              </select>
            </Field>
          </div>
          <Field label="Destination Location" required>
            <select value={moveForm.toLocation} onChange={(e) => setMoveForm({ ...moveForm, toLocation: e.target.value })} className={selectClass}>
              {settings.vaultLocations.map((loc) => <option key={loc} value={loc}>{loc}</option>)}
            </select>
          </Field>
          <Field label="Movement / Hold Note" required>
            <textarea rows={2} value={moveForm.note} onChange={(e) => setMoveForm({ ...moveForm, note: e.target.value })} className={inputClass} placeholder="Reason for move, hold, or audit check..." />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setMoveTarget(null)}>Cancel</Button>
            <Button type="submit" variant="primary">Record Movement</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
