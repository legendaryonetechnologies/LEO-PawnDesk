import { useMemo, useState } from 'react'
import {
  Archive,
  Download,
  Edit3,
  Eye,
  Gem,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Search,
  Upload,
  UserPlus,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  Button,
  DemoDisclaimerBanner,
  Drawer,
  EmptyState,
  Field,
  inputClass,
  Modal,
  PageHeader,
  selectClass,
  StatusBadge,
} from '../components/ui/Primitives'
import { formatCurrency } from '../domain/calculations'
import { canAccess } from '../domain/permissions'
import type { FictionalPhoto, ItemCategory, ItemCondition, PledgedItem } from '../domain/types'
import { customerSchema, itemIntakeSchema } from '../domain/validators'
import { filterByBranch } from '../store/selectors'
import { usePawnDeskStore } from '../store/usePawnDeskStore'
import { exportRowsToCsv } from '../utils/exporters'
import { formatDateSafe } from '../utils/formatters'

export function IntakePage() {
  const state = usePawnDeskStore()
  const { activeBranchId, activeRole, settings, branches, customers } = state
  const canCreate = canAccess(activeRole, 'intake', 'create')
  const canEdit = canAccess(activeRole, 'intake', 'edit')
  const canArchive = canAccess(activeRole, 'intake', 'archive')

  const [viewMode, setViewMode] = useState<'gallery' | 'table'>('gallery')
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [showArchived, setShowArchived] = useState(false)

  const [itemModalOpen, setItemModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<PledgedItem | null>(null)
  const [customerModalOpen, setCustomerModalOpen] = useState(false)
  const [detailItem, setDetailItem] = useState<PledgedItem | null>(null)

  // Item form state
  const [itemForm, setItemForm] = useState({
    customerId: '',
    branchId: activeBranchId === 'ALL' ? branches[0]?.id ?? '' : activeBranchId,
    itemCode: '',
    category: 'Gold Ornament' as ItemCategory,
    description: '',
    grossWeightLabel: '',
    condition: 'Good' as ItemCondition,
    enteredValuationNote: 'User-entered reference note only (not formal appraisal).',
    enteredReferenceValue: '0',
    intakeDate: new Date().toISOString().slice(0, 10),
  })
  const [uploadedPhotos, setUploadedPhotos] = useState<FictionalPhoto[]>([])
  const [itemErrors, setItemErrors] = useState<Record<string, string>>({})

  // Customer form state
  const [cusForm, setCusForm] = useState({
    aliasName: '',
    aliasCode: `ALIAS-${Math.floor(200 + Math.random() * 700)}`,
    branchId: activeBranchId === 'ALL' ? branches[0]?.id ?? '' : activeBranchId,
    adultDeclaration: true,
    contactLabel: 'demo-contact-placeholder',
    localityLabel: '',
    preferredChannel: 'In-Person' as 'In-Person' | 'Phone Demo' | 'WhatsApp Demo',
    notes: '',
  })
  const [cusErrors, setCusErrors] = useState<Record<string, string>>({})

  const scopedItems = useMemo(() => {
    return filterByBranch(state.items, activeBranchId)
      .filter((i) => (showArchived ? true : !i.archived))
      .filter((i) => (categoryFilter === 'ALL' ? true : i.category === categoryFilter))
      .filter((i) => (statusFilter === 'ALL' ? true : i.status === statusFilter))
      .filter((i) => {
        const q = search.trim().toLowerCase()
        if (!q) return true
        const cus = customers.find((c) => c.id === i.customerId)
        return (
          i.referenceCode.toLowerCase().includes(q) ||
          i.itemCode.toLowerCase().includes(q) ||
          i.description.toLowerCase().includes(q) ||
          (cus?.aliasName.toLowerCase().includes(q) ?? false) ||
          (cus?.aliasCode.toLowerCase().includes(q) ?? false)
        )
      })
  }, [state.items, activeBranchId, showArchived, categoryFilter, statusFilter, search, customers])

  const openCreateItem = () => {
    setEditingItem(null)
    setItemErrors({})
    setUploadedPhotos([])
    const defaultBranch = activeBranchId === 'ALL' ? branches[0]?.id ?? '' : activeBranchId
    const defaultCus = customers.find((c) => c.branchId === defaultBranch && c.status === 'Active')?.id ?? customers[0]?.id ?? ''
    setItemForm({
      customerId: defaultCus,
      branchId: defaultBranch,
      itemCode: `ORN-${Math.floor(400 + Math.random() * 599)}`,
      category: 'Gold Ornament',
      description: '',
      grossWeightLabel: '',
      condition: 'Good',
      enteredValuationNote: 'User-entered reference note only (not formal appraisal).',
      enteredReferenceValue: '50000',
      intakeDate: new Date().toISOString().slice(0, 10),
    })
    setItemModalOpen(true)
  }

  const openEditItem = (item: PledgedItem) => {
    setEditingItem(item)
    setItemErrors({})
    setUploadedPhotos(item.photos)
    setItemForm({
      customerId: item.customerId,
      branchId: item.branchId,
      itemCode: item.itemCode,
      category: item.category,
      description: item.description,
      grossWeightLabel: item.grossWeightLabel,
      condition: item.condition,
      enteredValuationNote: item.enteredValuationNote,
      enteredReferenceValue: String(item.enteredReferenceValue),
      intakeDate: item.intakeDate,
    })
    setItemModalOpen(true)
  }

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedPhotos([
          {
            id: `PH-${Date.now()}`,
            label: file.name,
            dataUrl: reader.result,
            addedAt: new Date().toISOString(),
          },
        ])
      }
    }
    reader.readAsDataURL(file)
  }

  const submitItem = (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = itemIntakeSchema.safeParse({
      ...itemForm,
      enteredReferenceValue: Number(itemForm.enteredReferenceValue),
    })
    if (!parsed.success) {
      const errs: Record<string, string> = {}
      for (const iss of parsed.error.issues) {
        const key = String(iss.path[0] ?? 'form')
        errs[key] = iss.message
      }
      setItemErrors(errs)
      return
    }
    if (editingItem) {
      const res = state.updateItem(editingItem.id, {
        ...parsed.data,
        photos: uploadedPhotos.length ? uploadedPhotos : editingItem.photos,
      })
      if (!res.ok) {
        setItemErrors({ form: res.error ?? 'Failed to update item.' })
        return
      }
      state.addToast('success', 'Item updated', `${parsed.data.itemCode} saved locally.`)
    } else {
      const res = state.createItem({
        ...parsed.data,
        photos: uploadedPhotos,
      })
      if (!res.ok) {
        setItemErrors({ form: res.error ?? 'Failed to record item.' })
        return
      }
      state.addToast('success', 'Item intake recorded', `${parsed.data.itemCode} is ready for pledge terms.`)
    }
    setItemModalOpen(false)
  }

  const submitCustomer = (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = customerSchema.safeParse(cusForm)
    if (!parsed.success) {
      const errs: Record<string, string> = {}
      for (const iss of parsed.error.issues) {
        errs[String(iss.path[0] ?? 'form')] = iss.message
      }
      setCusErrors(errs)
      return
    }
    const res = state.createCustomer(parsed.data)
    if (!res.ok) {
      setCusErrors({ form: res.error ?? 'Failed to create customer alias.' })
      return
    }
    state.addToast('success', 'Customer alias added', `${parsed.data.aliasName} created locally.`)
    setItemForm((f) => ({ ...f, customerId: res.id ?? f.customerId }))
    setCustomerModalOpen(false)
  }

  const handleExportCsv = () => {
    exportRowsToCsv(
      'leo-pawndesk-intake-items.csv',
      scopedItems.map((i) => ({
        reference: i.referenceCode,
        itemCode: i.itemCode,
        customer: customers.find((c) => c.id === i.customerId)?.aliasName ?? '',
        category: i.category,
        description: i.description,
        weight: i.grossWeightLabel,
        condition: i.condition,
        enteredRefValue: i.enteredReferenceValue,
        intakeDate: i.intakeDate,
        status: i.status,
      })),
      [
        { header: 'Reference', accessor: (r) => r.reference },
        { header: 'Item Code', accessor: (r) => r.itemCode },
        { header: 'Customer Alias', accessor: (r) => r.customer },
        { header: 'Category', accessor: (r) => r.category },
        { header: 'Description', accessor: (r) => r.description },
        { header: 'Weight/Size', accessor: (r) => r.weight },
        { header: 'Condition', accessor: (r) => r.condition },
        { header: 'Entered Ref Value', accessor: (r) => r.enteredRefValue },
        { header: 'Intake Date', accessor: (r) => r.intakeDate },
        { header: 'Status', accessor: (r) => r.status },
      ],
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="01 · Customers & Item Intake"
        subtitle="Synthetic adult customer aliases and lawful fictional pledged item cards. No real identity, KYC, or appraisal advice."
        badge={`${scopedItems.length} items`}
        actions={
          <>
            {canCreate && (
              <>
                <Button variant="secondary" onClick={() => { setCusErrors({}); setCustomerModalOpen(true) }}>
                  <UserPlus className="w-3.5 h-3.5" /> New Customer Alias
                </Button>
                <Button variant="primary" onClick={openCreateItem}>
                  <Plus className="w-3.5 h-3.5" /> Record Item Intake
                </Button>
              </>
            )}
            <Button variant="ghost" onClick={handleExportCsv}>
              <Download className="w-3.5 h-3.5" /> CSV
            </Button>
          </>
        }
      />

      <DemoDisclaimerBanner compact />

      {/* Filter Toolbar */}
      <div className="surface-card rounded-xl p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, ref, alias..."
              className={`${inputClass} pl-8 py-1.5 text-xs`}
            />
          </div>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className={`${selectClass} w-auto py-1.5 text-xs`}>
            <option value="ALL">All Categories</option>
            {settings.categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${selectClass} w-auto py-1.5 text-xs`}>
            <option value="ALL">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Intake Recorded">Intake Recorded</option>
            <option value="Pledged">Pledged</option>
            <option value="In Custody">In Custody</option>
            <option value="Hold">Hold</option>
            <option value="Released">Released</option>
          </select>
          <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] px-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="accent-emerald-700"
            />
            Show archived
          </label>
        </div>

        <div className="flex items-center gap-1 bg-[var(--bg-subtle)] p-1 rounded-lg border border-[var(--border-color)] self-start">
          <button
            type="button"
            onClick={() => setViewMode('gallery')}
            className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1 cursor-pointer ${viewMode === 'gallery' ? 'bg-[var(--bg-card)] shadow text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Cards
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

      {/* Main Content */}
      {scopedItems.length === 0 ? (
        <EmptyState
          icon={<Gem className="w-5 h-5" />}
          title="No fictional items match filters"
          description="Try clearing search or filters, or record a new synthetic customer alias and pledged item."
          action={canCreate && <Button variant="primary" onClick={openCreateItem}><Plus className="w-3.5 h-3.5" /> Record Item</Button>}
        />
      ) : viewMode === 'gallery' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {scopedItems.map((item) => {
            const cus = customers.find((c) => c.id === item.customerId)
            const linkedPledge = state.pledges.find((p) => p.itemId === item.id && !p.archived)
            return (
              <div key={item.id} className="surface-card rounded-xl overflow-hidden flex flex-col hover:border-gold-500/45 transition-colors">
                <div className="relative h-40 bg-charcoal-900 overflow-hidden">
                  <img
                    src={item.photos[0]?.dataUrl}
                    alt={item.description}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-2.5 left-2.5">
                    <StatusBadge label={item.status} />
                  </div>
                  <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-charcoal-950/80 text-gold-300 text-[10px] font-semibold tabular-nums">
                    {item.itemCode}
                  </div>
                </div>
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)] flex items-center justify-between">
                      <span className="tabular-nums">{item.referenceCode}</span>
                      <span>{item.condition}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)] mt-1 line-clamp-2">
                      {item.description}
                    </h3>
                    <div className="text-xs text-[var(--text-secondary)] mt-1 truncate">
                      {cus?.aliasName ?? 'Unknown Alias'}
                    </div>
                    <div className="flex items-center justify-between mt-2 text-[11px] text-[var(--text-muted)]">
                      <span>{item.grossWeightLabel}</span>
                      <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                        Ref: {formatCurrency(item.enteredReferenceValue, settings.currencySymbol)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-2.5 border-t border-[var(--border-color)]">
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setDetailItem(item)} title="View details">
                        <Eye className="w-3.5 h-3.5" />
                      </Button>
                      {canEdit && (
                        <Button size="sm" variant="ghost" onClick={() => openEditItem(item)} title="Edit item">
                          <Edit3 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                      {canArchive && (
                        <Button
                          size="sm"
                          variant="ghost"
                          title={item.archived ? 'Restore' : 'Archive'}
                          onClick={() => {
                            const res = state.toggleArchiveItem(item.id)
                            if (!res.ok) state.addToast('error', 'Action blocked', res.error)
                            else state.addToast('success', item.archived ? 'Restored' : 'Archived', item.itemCode)
                          }}
                        >
                          {item.archived ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                        </Button>
                      )}
                    </div>
                    {linkedPledge ? (
                      <Link to={`/pledges/${linkedPledge.id}`} className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline tabular-nums">
                        {linkedPledge.loanRecordId}
                      </Link>
                    ) : (
                      <Link to={`/pledges?newForItem=${item.id}`} className="text-[11px] font-medium text-gold-700 dark:text-gold-400 hover:underline">
                        + Record Pledge
                      </Link>
                    )}
                  </div>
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
                  <th className="px-3.5 py-2.5 font-semibold">Ref / Code</th>
                  <th className="px-3.5 py-2.5 font-semibold">Customer Alias</th>
                  <th className="px-3.5 py-2.5 font-semibold">Category</th>
                  <th className="px-3.5 py-2.5 font-semibold">Description</th>
                  <th className="px-3.5 py-2.5 font-semibold">Ref Value</th>
                  <th className="px-3.5 py-2.5 font-semibold">Intake Date</th>
                  <th className="px-3.5 py-2.5 font-semibold">Status</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {scopedItems.map((item) => {
                  const cus = customers.find((c) => c.id === item.customerId)
                  return (
                    <tr key={item.id} className="hover:bg-[var(--bg-subtle)]/50">
                      <td className="px-3.5 py-2.5 tabular-nums">
                        <div className="font-semibold text-[var(--text-primary)]">{item.itemCode}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">{item.referenceCode}</div>
                      </td>
                      <td className="px-3.5 py-2.5">{cus?.aliasName ?? '—'}</td>
                      <td className="px-3.5 py-2.5">{item.category}</td>
                      <td className="px-3.5 py-2.5 max-w-xs truncate">{item.description}</td>
                      <td className="px-3.5 py-2.5 tabular-nums font-medium">
                        {formatCurrency(item.enteredReferenceValue, settings.currencySymbol)}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        {formatDateSafe(item.intakeDate, settings.dateFormat)}
                      </td>
                      <td className="px-3.5 py-2.5"><StatusBadge label={item.status} /></td>
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        <Button size="sm" variant="ghost" onClick={() => setDetailItem(item)}>View</Button>
                        {canEdit && <Button size="sm" variant="ghost" onClick={() => openEditItem(item)}>Edit</Button>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Item Create/Edit Modal */}
      <Modal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editingItem ? `Edit Item · ${editingItem.itemCode}` : 'Record Fictional Item Intake'}
        subtitle="Human-entered labels only — no formal appraisal or real identity verification."
      >
        <form onSubmit={submitItem} className="space-y-4">
          {itemErrors.form && (
            <div className="p-2.5 rounded-lg bg-rose-500/12 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
              {itemErrors.form}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="Customer Alias" required error={itemErrors.customerId}>
              <select
                value={itemForm.customerId}
                onChange={(e) => setItemForm({ ...itemForm, customerId: e.target.value })}
                className={selectClass}
              >
                <option value="">Select alias...</option>
                {customers.filter((c) => c.status === 'Active').map((c) => (
                  <option key={c.id} value={c.id}>{c.aliasCode} — {c.aliasName}</option>
                ))}
              </select>
            </Field>
            <Field label="Branch" required error={itemErrors.branchId}>
              <select
                value={itemForm.branchId}
                onChange={(e) => setItemForm({ ...itemForm, branchId: e.target.value })}
                className={selectClass}
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.code} · {b.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Unique Item Code" required error={itemErrors.itemCode}>
              <input
                value={itemForm.itemCode}
                onChange={(e) => setItemForm({ ...itemForm, itemCode: e.target.value })}
                className={inputClass}
                placeholder="e.g. ORN-G-401"
              />
            </Field>
            <Field label="Category" required error={itemErrors.category}>
              <select
                value={itemForm.category}
                onChange={(e) => setItemForm({ ...itemForm, category: e.target.value as ItemCategory })}
                className={selectClass}
              >
                {settings.categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Weight / Size Label" required error={itemErrors.grossWeightLabel}>
              <input
                value={itemForm.grossWeightLabel}
                onChange={(e) => setItemForm({ ...itemForm, grossWeightLabel: e.target.value })}
                className={inputClass}
                placeholder="e.g. 18.5 g or 1 unit"
              />
            </Field>
            <Field label="Condition" required error={itemErrors.condition}>
              <select
                value={itemForm.condition}
                onChange={(e) => setItemForm({ ...itemForm, condition: e.target.value as ItemCondition })}
                className={selectClass}
              >
                {(['Excellent', 'Good', 'Fair', 'Worn', 'Sealed Packet'] as const).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Entered Reference Value (₹)" required error={itemErrors.enteredReferenceValue} hint="Human-entered note only, not an appraisal.">
              <input
                type="number"
                min={0}
                value={itemForm.enteredReferenceValue}
                onChange={(e) => setItemForm({ ...itemForm, enteredReferenceValue: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Intake Date" required error={itemErrors.intakeDate}>
              <input
                type="date"
                value={itemForm.intakeDate}
                onChange={(e) => setItemForm({ ...itemForm, intakeDate: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label="Description" required error={itemErrors.description}>
            <textarea
              rows={2}
              value={itemForm.description}
              onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
              className={inputClass}
              placeholder="Fictional pledged item description..."
            />
          </Field>
          <Field label="Entered Valuation Note" required error={itemErrors.enteredValuationNote}>
            <textarea
              rows={2}
              value={itemForm.enteredValuationNote}
              onChange={(e) => setItemForm({ ...itemForm, enteredValuationNote: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Local Fictional Photo Preview (Optional)" hint="Stored locally in browser only. Never upload real IDs or sensitive documents.">
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] text-xs font-medium cursor-pointer hover:bg-charcoal-100 dark:hover:bg-charcoal-800">
                <Upload className="w-3.5 h-3.5" /> Choose local image
                <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
              </label>
              {uploadedPhotos[0] && (
                <span className="text-[11px] text-emerald-700 dark:text-emerald-400 truncate max-w-[200px]">
                  {uploadedPhotos[0].label}
                </span>
              )}
            </div>
          </Field>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-color)]">
            <Button type="button" variant="secondary" onClick={() => setItemModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">{editingItem ? 'Save Changes' : 'Record Intake'}</Button>
          </div>
        </form>
      </Modal>

      {/* Customer Alias Modal */}
      <Modal
        open={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        title="Add Fictional Customer Alias"
        subtitle="Use synthetic aliases only. Never enter real personal identity numbers or phone numbers."
        size="md"
      >
        <form onSubmit={submitCustomer} className="space-y-3.5">
          {cusErrors.form && (
            <div className="p-2.5 rounded-lg bg-rose-500/12 text-xs text-rose-700">{cusErrors.form}</div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Alias Code" required error={cusErrors.aliasCode}>
              <input value={cusForm.aliasCode} onChange={(e) => setCusForm({ ...cusForm, aliasCode: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Branch" required error={cusErrors.branchId}>
              <select value={cusForm.branchId} onChange={(e) => setCusForm({ ...cusForm, branchId: e.target.value })} className={selectClass}>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.code} · {b.name}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Customer Alias Name" required error={cusErrors.aliasName}>
            <input value={cusForm.aliasName} onChange={(e) => setCusForm({ ...cusForm, aliasName: e.target.value })} className={inputClass} placeholder="e.g. R. Selvam (Fictional)" />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Placeholder Contact Label" required error={cusErrors.contactLabel}>
              <input value={cusForm.contactLabel} onChange={(e) => setCusForm({ ...cusForm, contactLabel: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Locality Label" required error={cusErrors.localityLabel}>
              <input value={cusForm.localityLabel} onChange={(e) => setCusForm({ ...cusForm, localityLabel: e.target.value })} className={inputClass} placeholder="e.g. Adyar Zone" />
            </Field>
          </div>
          <Field label="Preferred Demo Channel">
            <select
              value={cusForm.preferredChannel}
              onChange={(e) => setCusForm({ ...cusForm, preferredChannel: e.target.value as 'In-Person' | 'Phone Demo' | 'WhatsApp Demo' })}
              className={selectClass}
            >
              <option value="In-Person">In-Person</option>
              <option value="Phone Demo">Phone Demo</option>
              <option value="WhatsApp Demo">WhatsApp Demo</option>
            </select>
          </Field>
          <label className="flex items-start gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={cusForm.adultDeclaration}
              onChange={(e) => setCusForm({ ...cusForm, adultDeclaration: e.target.checked })}
              className="mt-0.5 accent-emerald-700"
            />
            <span>I confirm this is a fictional adult customer alias with no real sensitive identity data.</span>
          </label>
          {cusErrors.adultDeclaration && <p className="text-[11px] text-rose-600">{cusErrors.adultDeclaration}</p>}
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-color)]">
            <Button type="button" variant="secondary" onClick={() => setCustomerModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Create Alias</Button>
          </div>
        </form>
      </Modal>

      {/* Item Detail Drawer */}
      <Drawer
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title={detailItem ? `${detailItem.itemCode} · ${detailItem.referenceCode}` : ''}
        subtitle={detailItem?.category}
      >
        {detailItem && (() => {
          const cus = customers.find((c) => c.id === detailItem.customerId)
          const pledge = state.pledges.find((p) => p.itemId === detailItem.id)
          const custody = state.custody.find((c) => c.itemId === detailItem.id)
          return (
            <div className="space-y-4">
              <div className="rounded-xl overflow-hidden border border-[var(--border-color)]">
                <img src={detailItem.photos[0]?.dataUrl} alt={detailItem.description} className="w-full h-48 object-cover" />
              </div>
              <div className="flex items-center justify-between">
                <StatusBadge label={detailItem.status} />
                <span className="text-xs text-[var(--text-muted)]">Intake: {formatDateSafe(detailItem.intakeDate, settings.dateFormat)}</span>
              </div>
              <div className="surface-subtle rounded-lg p-3 space-y-1.5 text-xs">
                <div><span className="text-[var(--text-muted)]">Customer Alias:</span> <strong>{cus?.aliasName}</strong> ({cus?.aliasCode})</div>
                <div><span className="text-[var(--text-muted)]">Description:</span> {detailItem.description}</div>
                <div><span className="text-[var(--text-muted)]">Weight/Size:</span> {detailItem.grossWeightLabel} · Condition: {detailItem.condition}</div>
                <div><span className="text-[var(--text-muted)]">Entered Reference Value:</span> <strong>{formatCurrency(detailItem.enteredReferenceValue, settings.currencySymbol)}</strong></div>
                <div><span className="text-[var(--text-muted)]">Valuation Note:</span> {detailItem.enteredValuationNote}</div>
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Linked Records</h4>
                {pledge ? (
                  <Link to={`/pledges/${pledge.id}`} className="block surface-card rounded-lg p-3 hover:border-emerald-600/40">
                    <div className="flex items-center justify-between text-xs">
                      <strong className="tabular-nums">{pledge.loanRecordId}</strong>
                      <StatusBadge label={pledge.status} />
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      Principal {formatCurrency(pledge.approvedPrincipal, settings.currencySymbol)} · Due {pledge.dueDate}
                    </div>
                  </Link>
                ) : (
                  <Link to={`/pledges?newForItem=${detailItem.id}`}>
                    <Button variant="gold" size="sm">+ Create Pledge Terms for This Item</Button>
                  </Link>
                )}
                {custody && (
                  <Link to="/custody" className="block surface-card rounded-lg p-3 hover:border-emerald-600/40">
                    <div className="flex items-center justify-between text-xs">
                      <strong className="tabular-nums">{custody.uniqueTag}</strong>
                      <StatusBadge label={custody.status} />
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{custody.storageLocationLabel}</div>
                  </Link>
                )}
              </div>
            </div>
          )
        })()}
      </Drawer>
    </div>
  )
}
