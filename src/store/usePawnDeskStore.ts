import { create } from 'zustand'
import { generateFictionalItemArt } from '../data/itemArt'
import { localPawnDeskRepository } from '../data/repository'
import {
  calculateRenewalBreakdown,
  calculateTaxBreakdown,
  computeDueDate,
  roundMoney,
} from '../domain/calculations'
import { canAccess } from '../domain/permissions'
import type {
  AppSettings,
  AuditEvent,
  Branch,
  CommunicationDraft,
  CustodyRecord,
  CustodyStatus,
  Customer,
  DemoRoleId,
  FictionalPhoto,
  LedgerEntry,
  ModuleKey,
  PawnDeskState,
  PledgedItem,
  PledgeLoan,
  RateUnit,
  RedemptionActionType,
  RedemptionRecord,
  RenewalRecord,
} from '../domain/types'

export interface ToastMessage {
  id: string
  type: 'success' | 'error' | 'info' | 'warning'
  title: string
  message?: string
}

interface ActionResult {
  ok: boolean
  error?: string
  id?: string
}

interface PawnDeskStore extends PawnDeskState {
  toasts: ToastMessage[]
  addToast: (type: ToastMessage['type'], title: string, message?: string) => void
  dismissToast: (id: string) => void

  setActiveRole: (role: DemoRoleId) => void
  setActiveBranch: (branchId: string) => void
  toggleTheme: () => void
  updateSettings: (patch: Partial<AppSettings>) => ActionResult
  addBranch: (branch: Omit<Branch, 'id'>) => ActionResult
  updateBranch: (id: string, patch: Partial<Branch>) => ActionResult

  // Customers & Intake
  createCustomer: (input: Omit<Customer, 'id' | 'status' | 'createdAt' | 'updatedAt'>) => ActionResult
  updateCustomer: (id: string, patch: Partial<Customer>) => ActionResult
  archiveCustomer: (id: string) => ActionResult
  createItem: (input: {
    customerId: string
    branchId: string
    itemCode: string
    category: PledgedItem['category']
    description: string
    grossWeightLabel: string
    condition: PledgedItem['condition']
    enteredValuationNote: string
    enteredReferenceValue: number
    intakeDate: string
    photos?: FictionalPhoto[]
  }) => ActionResult
  updateItem: (id: string, patch: Partial<PledgedItem>) => ActionResult
  toggleArchiveItem: (id: string) => ActionResult

  // Pledges
  createPledge: (input: {
    itemId: string
    branchId: string
    approvedPrincipal: number
    enteredRatePct: number
    rateUnit: RateUnit
    tenureMonths: number
    startDate: string
    dueDate?: string
    manualFeeRuleAmount: number
    manualFeeRuleLabel: string
    agreementReference: string
    reviewerId: string
  }) => ActionResult
  updatePledge: (id: string, patch: Partial<PledgeLoan>) => ActionResult
  reviewPledge: (id: string, decision: 'approve' | 'reject' | 'hold' | 'reopen', note: string) => ActionResult
  cancelPledge: (id: string, reason: string) => ActionResult

  // Custody
  upsertCustody: (input: {
    itemId: string
    loanId?: string
    branchId: string
    uniqueTag: string
    storageLocationLabel: string
    status: CustodyStatus
    holdTransferRecord: string
    custodyDate: string
    reviewerId: string
    note?: string
  }) => ActionResult
  recordCustodyMovement: (
    custodyId: string,
    input: {
      action: CustodyRecord['movements'][number]['action']
      toLocation: string
      newStatus: CustodyStatus
      note: string
    },
  ) => ActionResult

  // Renewals
  createRenewal: (input: {
    loanId: string
    renewalDate: string
    revisedDueDate: string
    revisedTermMonths: number
    revisedRatePct: number
    recordedPayment: number
    manualFeeComponent: number
    discountAmount: number
    note: string
  }) => ActionResult
  reviewRenewal: (id: string, decision: 'approve_post' | 'reject' | 'reverse', note: string) => ActionResult

  // Redemptions
  createRedemption: (input: {
    loanId: string
    requestedAction: RedemptionActionType
    requestedDate: string
    enteredSettlementAmount: number
    taxRatePct?: number
    reviewerId: string
    handoverNote: string
  }) => ActionResult
  reviewRedemption: (
    id: string,
    decision: 'approve_release' | 'hold' | 'reject' | 'reopen',
    note: string,
  ) => ActionResult

  // Ledger
  createManualLedgerEntry: (input: {
    branchId: string
    loanId?: string
    transactionType: LedgerEntry['transactionType']
    direction: 'Debit' | 'Credit'
    amount: number
    taxAmount: number
    entryDate: string
    description: string
  }) => ActionResult
  reverseLedgerEntry: (id: string, reason: string) => ActionResult

  // Communications & Notifications
  createCommunicationDraft: (input: Omit<CommunicationDraft, 'id' | 'createdAt' | 'updatedAt'>) => ActionResult
  updateCommunicationDraft: (id: string, patch: Partial<CommunicationDraft>) => ActionResult
  markNotificationRead: (id: string) => void
  markAllNotificationsRead: () => void

  // Backup / Reset
  restoreFromBackupJson: (rawJson: string) => ActionResult
  resetDemoData: () => void
  importItemsBatch: (rows: Array<{
    customerId: string
    branchId: string
    itemCode: string
    category: PledgedItem['category']
    description: string
    grossWeightLabel: string
    condition: PledgedItem['condition']
    enteredValuationNote: string
    enteredReferenceValue: number
    intakeDate: string
  }>) => { imported: number; skipped: number; errors: string[] }
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
}

function nextRef(prefix: string, count: number): string {
  return `${prefix}-${String(count + 1).padStart(3, '0')}`
}

function persistAndExtract(state: PawnDeskState): PawnDeskState {
  const snapshot: PawnDeskState = {
    schemaVersion: state.schemaVersion,
    lastSavedAt: new Date().toISOString(),
    activeRole: state.activeRole,
    activeBranchId: state.activeBranchId,
    branches: state.branches,
    users: state.users,
    customers: state.customers,
    items: state.items,
    pledges: state.pledges,
    custody: state.custody,
    renewals: state.renewals,
    redemptions: state.redemptions,
    ledger: state.ledger,
    auditLog: state.auditLog,
    communications: state.communications,
    notifications: state.notifications,
    settings: state.settings,
  }
  localPawnDeskRepository.save(snapshot)
  return snapshot
}

function createAudit(
  state: PawnDeskState,
  module: ModuleKey,
  action: string,
  entityType: string,
  entityId: string,
  referenceCode: string,
  branchId: string,
  summary: string,
): AuditEvent {
  const activeUser = state.users.find((u) => u.role === state.activeRole) ?? state.users[0]
  return {
    id: makeId('AUD'),
    timestamp: new Date().toISOString(),
    actor: activeUser?.name ?? 'Demo User',
    role: state.activeRole,
    branchId,
    module,
    action,
    entityType,
    entityId,
    referenceCode,
    summary,
  }
}

const initialState = localPawnDeskRepository.load()

export const usePawnDeskStore = create<PawnDeskStore>((set, get) => ({
  ...initialState,
  toasts: [],

  addToast: (type, title, message) => {
    const id = makeId('TST')
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, type, title, message }] }))
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
    }, 4200)
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  setActiveRole: (role) => {
    set((s) => {
      const next = { ...s, activeRole: role }
      persistAndExtract(next)
      return next
    })
    get().addToast('info', 'Demo role switched', 'Remember: demo roles are not secure authentication.')
  },

  setActiveBranch: (branchId) => {
    set((s) => {
      const next = { ...s, activeBranchId: branchId }
      persistAndExtract(next)
      return next
    })
  },

  toggleTheme: () => {
    set((s) => {
      const theme: 'light' | 'dark' = s.settings.theme === 'dark' ? 'light' : 'dark'
      const next = { ...s, settings: { ...s.settings, theme } }
      persistAndExtract(next)
      return next
    })
  },

  updateSettings: (patch) => {
    const s = get()
    if (!canAccess(s.activeRole, 'settings', 'configure') && !canAccess(s.activeRole, 'settings', 'edit')) {
      return { ok: false, error: 'Current demo role does not have permission to modify settings.' }
    }
    set((curr) => {
      const nextSettings = { ...curr.settings, ...patch }
      const aud = createAudit(curr, 'settings', 'Updated Settings', 'AppSettings', 'settings', 'SETTINGS', curr.activeBranchId, 'Updated application settings locally.')
      const next = { ...curr, settings: nextSettings, auditLog: [aud, ...curr.auditLog] }
      persistAndExtract(next)
      return next
    })
    get().addToast('success', 'Settings saved', 'Changes are reflected immediately and persisted locally.')
    return { ok: true }
  },

  addBranch: (branch) => {
    const s = get()
    if (!canAccess(s.activeRole, 'settings', 'configure')) {
      return { ok: false, error: 'Permission denied for adding branches.' }
    }
    if (s.branches.some((b) => b.code.toLowerCase() === branch.code.toLowerCase())) {
      return { ok: false, error: `Branch code "${branch.code}" already exists.` }
    }
    const id = `BR-${branch.code.toUpperCase().replace(/[^A-Z0-9]/g, '')}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`
    set((curr) => {
      const nextBranch: Branch = { ...branch, id }
      const aud = createAudit(curr, 'settings', 'Added Branch', 'Branch', id, branch.code, id, `Created branch record: ${branch.name}.`)
      const next = { ...curr, branches: [...curr.branches, nextBranch], auditLog: [aud, ...curr.auditLog] }
      persistAndExtract(next)
      return next
    })
    return { ok: true, id }
  },

  updateBranch: (id, patch) => {
    const s = get()
    if (!canAccess(s.activeRole, 'settings', 'configure')) {
      return { ok: false, error: 'Permission denied.' }
    }
    set((curr) => {
      const next = {
        ...curr,
        branches: curr.branches.map((b) => (b.id === id ? { ...b, ...patch } : b)),
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true }
  },

  createCustomer: (input) => {
    const s = get()
    if (!canAccess(s.activeRole, 'intake', 'create')) {
      return { ok: false, error: 'Your demo role cannot create customer aliases.' }
    }
    if (s.customers.some((c) => c.aliasCode.toLowerCase() === input.aliasCode.toLowerCase())) {
      return { ok: false, error: `Alias code "${input.aliasCode}" already exists.` }
    }
    const id = makeId('CUS')
    const now = new Date().toISOString()
    const customer: Customer = { ...input, id, status: 'Active', createdAt: now, updatedAt: now }
    set((curr) => {
      const aud = createAudit(curr, 'intake', 'Created Customer Alias', 'Customer', id, customer.aliasCode, customer.branchId, `Added fictional customer alias ${customer.aliasName}.`)
      const next = { ...curr, customers: [customer, ...curr.customers], auditLog: [aud, ...curr.auditLog] }
      persistAndExtract(next)
      return next
    })
    return { ok: true, id }
  },

  updateCustomer: (id, patch) => {
    const s = get()
    if (!canAccess(s.activeRole, 'intake', 'edit')) {
      return { ok: false, error: 'Your demo role cannot edit customer aliases.' }
    }
    set((curr) => {
      const next = {
        ...curr,
        customers: curr.customers.map((c) =>
          c.id === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c,
        ),
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true }
  },

  archiveCustomer: (id) => {
    const s = get()
    if (!canAccess(s.activeRole, 'intake', 'archive')) {
      return { ok: false, error: 'Your demo role cannot archive customer records.' }
    }
    const activePledge = s.pledges.find(
      (p) => p.customerId === id && !p.archived && !['Closed', 'Rejected', 'Cancelled'].includes(p.status),
    )
    if (activePledge) {
      return { ok: false, error: `Cannot archive: linked to active pledge ${activePledge.loanRecordId}.` }
    }
    set((curr) => {
      const next = {
        ...curr,
        customers: curr.customers.map((c) =>
          c.id === id ? { ...c, status: 'Archived' as const, updatedAt: new Date().toISOString() } : c,
        ),
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true }
  },

  createItem: (input) => {
    const s = get()
    if (!canAccess(s.activeRole, 'intake', 'create')) {
      return { ok: false, error: 'Your demo role cannot record new item intakes.' }
    }
    if (s.items.some((i) => i.itemCode.toLowerCase() === input.itemCode.trim().toLowerCase())) {
      return { ok: false, error: `Item code "${input.itemCode}" is already registered.` }
    }
    const customer = s.customers.find((c) => c.id === input.customerId)
    if (!customer) {
      return { ok: false, error: 'Selected fictional customer alias does not exist.' }
    }
    const id = makeId('ITM')
    const now = new Date().toISOString()
    const referenceCode = nextRef(s.settings.prefixes.item, s.items.length)
    const activeUser = s.users.find((u) => u.role === s.activeRole)
    const photos: FictionalPhoto[] =
      input.photos && input.photos.length > 0
        ? input.photos
        : [
            {
              id: makeId('PH'),
              label: `${input.category} demo visual`,
              dataUrl: generateFictionalItemArt(input.category, input.itemCode),
              addedAt: now,
            },
          ]

    const item: PledgedItem = {
      id,
      referenceCode,
      itemCode: input.itemCode.trim().toUpperCase(),
      customerId: input.customerId,
      branchId: input.branchId,
      category: input.category,
      description: input.description.trim(),
      grossWeightLabel: input.grossWeightLabel.trim(),
      condition: input.condition,
      enteredValuationNote: input.enteredValuationNote.trim(),
      enteredReferenceValue: roundMoney(input.enteredReferenceValue),
      photos,
      intakeDate: input.intakeDate,
      status: 'Intake Recorded',
      archived: false,
      createdBy: activeUser?.name ?? 'Demo User',
      createdAt: now,
      updatedAt: now,
    }

    set((curr) => {
      const aud = createAudit(curr, 'intake', 'Recorded Item Intake', 'PledgedItem', id, referenceCode, item.branchId, `Logged fictional item ${item.itemCode} for ${customer.aliasName}.`)
      const ntf = {
        id: makeId('NTF'),
        branchId: item.branchId,
        severity: 'info' as const,
        title: 'New Item Intake Recorded',
        message: `${referenceCode} (${item.itemCode}) logged locally for ${customer.aliasName}.`,
        linkTo: `/intake`,
        read: false,
        createdAt: now,
      }
      const next = {
        ...curr,
        items: [item, ...curr.items],
        auditLog: [aud, ...curr.auditLog],
        notifications: [ntf, ...curr.notifications],
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true, id }
  },

  updateItem: (id, patch) => {
    const s = get()
    if (!canAccess(s.activeRole, 'intake', 'edit')) {
      return { ok: false, error: 'Your demo role cannot edit item records.' }
    }
    if (patch.itemCode) {
      const dup = s.items.find(
        (i) => i.id !== id && i.itemCode.toLowerCase() === patch.itemCode!.toLowerCase(),
      )
      if (dup) return { ok: false, error: `Item code "${patch.itemCode}" is already used.` }
    }
    set((curr) => {
      const next = {
        ...curr,
        items: curr.items.map((i) =>
          i.id === id ? { ...i, ...patch, updatedAt: new Date().toISOString() } : i,
        ),
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true }
  },

  toggleArchiveItem: (id) => {
    const s = get()
    if (!canAccess(s.activeRole, 'intake', 'archive')) {
      return { ok: false, error: 'Your demo role cannot archive/restore item records.' }
    }
    const item = s.items.find((i) => i.id === id)
    if (!item) return { ok: false, error: 'Item not found.' }
    if (!item.archived) {
      const activePledge = s.pledges.find(
        (p) => p.itemId === id && !['Closed', 'Rejected', 'Cancelled'].includes(p.status),
      )
      if (activePledge) {
        return { ok: false, error: `Cannot archive item linked to active pledge ${activePledge.loanRecordId}.` }
      }
    }
    set((curr) => {
      const nextArchived = !item.archived
      const aud = createAudit(curr, 'intake', nextArchived ? 'Archived Item' : 'Restored Item', 'PledgedItem', id, item.referenceCode, item.branchId, `${nextArchived ? 'Archived' : 'Restored'} ${item.itemCode}.`)
      const next = {
        ...curr,
        items: curr.items.map((i) =>
          i.id === id
            ? {
                ...i,
                archived: nextArchived,
                status: nextArchived ? ('Archived' as const) : ('Intake Recorded' as const),
                updatedAt: new Date().toISOString(),
              }
            : i,
        ),
        auditLog: [aud, ...curr.auditLog],
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true }
  },

  createPledge: (input) => {
    const s = get()
    if (!canAccess(s.activeRole, 'pledges', 'create')) {
      return { ok: false, error: 'Your demo role cannot create pledge records.' }
    }
    const item = s.items.find((i) => i.id === input.itemId)
    if (!item) return { ok: false, error: 'Linked item not found.' }
    // Business rule: one item per active pledge
    const existingActive = s.pledges.find(
      (p) => p.itemId === input.itemId && !p.archived && !['Closed', 'Rejected', 'Cancelled'].includes(p.status),
    )
    if (existingActive) {
      return {
        ok: false,
        error: `Item ${item.itemCode} is already linked to active pledge ${existingActive.loanRecordId}. Only one item per active pledge is permitted.`,
      }
    }
    if (input.approvedPrincipal > s.settings.maxSingleLoanDemoCap) {
      return {
        ok: false,
        error: `Entered principal exceeds configured demo cap (₹${s.settings.maxSingleLoanDemoCap.toLocaleString('en-IN')}).`,
      }
    }
    const dueDate = input.dueDate && input.dueDate >= input.startDate
      ? input.dueDate
      : computeDueDate(input.startDate, input.tenureMonths)
    if (dueDate < input.startDate) {
      return { ok: false, error: 'Due date cannot be earlier than start date.' }
    }

    const id = makeId('PLN')
    const now = new Date().toISOString()
    const loanRecordId = nextRef(s.settings.prefixes.loan, s.pledges.length)
    const activeUser = s.users.find((u) => u.role === s.activeRole)
    const pledge: PledgeLoan = {
      id,
      loanRecordId,
      itemId: input.itemId,
      customerId: item.customerId,
      branchId: input.branchId || item.branchId,
      approvedPrincipal: roundMoney(input.approvedPrincipal),
      enteredRatePct: input.enteredRatePct,
      rateUnit: input.rateUnit,
      tenureMonths: input.tenureMonths,
      startDate: input.startDate,
      dueDate,
      manualFeeRuleAmount: roundMoney(input.manualFeeRuleAmount),
      manualFeeRuleLabel: input.manualFeeRuleLabel,
      agreementReference: input.agreementReference,
      reviewerId: input.reviewerId,
      reviewNote: '',
      status: 'Pending Review',
      currentVersion: 1,
      createdBy: activeUser?.name ?? 'Demo User',
      createdAt: now,
      updatedAt: now,
      archived: false,
    }

    set((curr) => {
      const aud = createAudit(curr, 'pledges', 'Created Pledge Draft', 'PledgeLoan', id, loanRecordId, pledge.branchId, `Submitted fictional pledge ${loanRecordId} for review (₹${pledge.approvedPrincipal.toLocaleString('en-IN')}).`)
      const ntf = {
        id: makeId('NTF'),
        branchId: pledge.branchId,
        severity: 'warning' as const,
        title: 'Pledge Awaiting Review',
        message: `${loanRecordId} needs authorised reviewer approval before ledger posting.`,
        linkTo: `/approvals`,
        read: false,
        createdAt: now,
      }
      const next = {
        ...curr,
        pledges: [pledge, ...curr.pledges],
        items: curr.items.map((i) =>
          i.id === item.id ? { ...i, status: 'Pledged' as const, updatedAt: now } : i,
        ),
        auditLog: [aud, ...curr.auditLog],
        notifications: [ntf, ...curr.notifications],
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true, id }
  },

  updatePledge: (id, patch) => {
    const s = get()
    if (!canAccess(s.activeRole, 'pledges', 'edit')) {
      return { ok: false, error: 'Your demo role cannot edit pledge terms.' }
    }
    const existing = s.pledges.find((p) => p.id === id)
    if (!existing) return { ok: false, error: 'Pledge record not found.' }
    if (existing.status === 'Closed') {
      return { ok: false, error: 'Closed pledge records cannot be edited directly.' }
    }
    set((curr) => {
      const next = {
        ...curr,
        pledges: curr.pledges.map((p) =>
          p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p,
        ),
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true }
  },

  reviewPledge: (id, decision, note) => {
    const s = get()
    if (!canAccess(s.activeRole, 'pledges', 'approve') && !canAccess(s.activeRole, 'pledges', 'review')) {
      return { ok: false, error: 'Your demo role cannot review or approve pledges.' }
    }
    const pledge = s.pledges.find((p) => p.id === id)
    if (!pledge) return { ok: false, error: 'Pledge not found.' }
    if (pledge.status === 'Closed') {
      return { ok: false, error: 'Closed pledge cannot be transitioned.' }
    }
    const now = new Date().toISOString()
    const activeUser = s.users.find((u) => u.role === s.activeRole)
    let nextStatus: PledgeLoan['status'] = pledge.status
    if (decision === 'approve') nextStatus = 'Active'
    else if (decision === 'reject') nextStatus = 'Rejected'
    else if (decision === 'hold') nextStatus = 'On Hold'
    else if (decision === 'reopen') nextStatus = 'Pending Review'

    set((curr) => {
      let ledger = curr.ledger
      // Post disbursement memo once on first approval (prevent duplicate posting)
      if (decision === 'approve') {
        const alreadyPosted = curr.ledger.some(
          (e) =>
            e.sourceModule === 'Pledge' &&
            e.sourceRecordId === pledge.id &&
            e.transactionType === 'Disbursement Memo' &&
            e.postingState === 'Posted',
        )
        if (!alreadyPosted) {
          const entry: LedgerEntry = {
            id: makeId('LDG'),
            referenceCode: nextRef(curr.settings.prefixes.ledger, curr.ledger.length),
            loanId: pledge.id,
            branchId: pledge.branchId,
            transactionType: 'Disbursement Memo',
            direction: 'Debit',
            amount: pledge.approvedPrincipal,
            taxAmount: 0,
            postingState: 'Posted',
            outstandingEstimate: pledge.approvedPrincipal + pledge.manualFeeRuleAmount,
            custodyStatusSnapshot: 'Awaiting Vault',
            entryDate: pledge.startDate,
            periodLabel: pledge.startDate.slice(0, 7),
            sourceModule: 'Pledge',
            sourceRecordId: pledge.id,
            description: `Fictional disbursement memo for approved pledge ${pledge.loanRecordId}`,
            createdBy: activeUser?.name ?? 'Reviewer Demo',
            createdAt: now,
          }
          ledger = [entry, ...ledger]
        }
      }

      const aud = createAudit(
        curr,
        'pledges',
        `Pledge ${decision.toUpperCase()}`,
        'PledgeLoan',
        id,
        pledge.loanRecordId,
        pledge.branchId,
        `Reviewer decision "${nextStatus}" on ${pledge.loanRecordId}. ${note ? `Note: ${note}` : ''}`,
      )
      const next = {
        ...curr,
        pledges: curr.pledges.map((p) =>
          p.id === id
            ? {
                ...p,
                status: nextStatus,
                reviewNote: note || p.reviewNote,
                reviewedAt: now,
                updatedAt: now,
              }
            : p,
        ),
        ledger,
        auditLog: [aud, ...curr.auditLog],
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true }
  },

  cancelPledge: (id, reason) => {
    const s = get()
    if (!canAccess(s.activeRole, 'pledges', 'archive')) {
      return { ok: false, error: 'Your demo role cannot cancel pledges.' }
    }
    const pledge = s.pledges.find((p) => p.id === id)
    if (!pledge) return { ok: false, error: 'Pledge not found.' }
    if (pledge.status === 'Closed') return { ok: false, error: 'Cannot cancel a closed pledge.' }
    const now = new Date().toISOString()
    set((curr) => {
      const aud = createAudit(curr, 'pledges', 'Cancelled Pledge', 'PledgeLoan', id, pledge.loanRecordId, pledge.branchId, `Cancelled ${pledge.loanRecordId}. Reason: ${reason}`)
      const next = {
        ...curr,
        pledges: curr.pledges.map((p) =>
          p.id === id ? { ...p, status: 'Cancelled' as const, reviewNote: reason, updatedAt: now } : p,
        ),
        items: curr.items.map((i) =>
          i.id === pledge.itemId ? { ...i, status: 'Intake Recorded' as const, updatedAt: now } : i,
        ),
        auditLog: [aud, ...curr.auditLog],
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true }
  },

  upsertCustody: (input) => {
    const s = get()
    if (!canAccess(s.activeRole, 'custody', 'create') && !canAccess(s.activeRole, 'custody', 'edit')) {
      return { ok: false, error: 'Your demo role cannot manage vault custody records.' }
    }
    const dupTag = s.custody.find(
      (c) =>
        c.itemId !== input.itemId &&
        c.uniqueTag.toLowerCase() === input.uniqueTag.trim().toLowerCase() &&
        c.status !== 'Released',
    )
    if (dupTag) {
      return { ok: false, error: `Unique custody tag "${input.uniqueTag}" is already assigned to another active item.` }
    }
    const now = new Date().toISOString()
    const activeUser = s.users.find((u) => u.role === s.activeRole)
    const existing = s.custody.find((c) => c.itemId === input.itemId && !c.archived)
    const id = existing?.id ?? makeId('CST')

    set((curr) => {
      let custodyList = curr.custody
      const refCode = existing?.referenceCode ?? nextRef('CUS-LOG', curr.custody.length)
      if (existing) {
        const mv = {
          id: makeId('MV'),
          date: input.custodyDate,
          action: (input.status === 'On Hold' ? 'Hold Placed' : 'Location Move') as CustodyRecord['movements'][number]['action'],
          fromLocation: existing.storageLocationLabel,
          toLocation: input.storageLocationLabel,
          actor: activeUser?.name ?? 'Custodian Demo',
          reviewerId: input.reviewerId,
          note: input.note || input.holdTransferRecord || 'Custody record updated.',
        }
        custodyList = curr.custody.map((c) =>
          c.id === existing.id
            ? {
                ...c,
                ...input,
                uniqueTag: input.uniqueTag.trim().toUpperCase(),
                movements: [mv, ...c.movements],
                updatedAt: now,
              }
            : c,
        )
      } else {
        const rec: CustodyRecord = {
          id,
          referenceCode: refCode,
          itemId: input.itemId,
          loanId: input.loanId,
          branchId: input.branchId,
          uniqueTag: input.uniqueTag.trim().toUpperCase(),
          storageLocationLabel: input.storageLocationLabel,
          status: input.status,
          holdTransferRecord: input.holdTransferRecord || 'None',
          custodyDate: input.custodyDate,
          reviewerId: input.reviewerId,
          movements: [
            {
              id: makeId('MV'),
              date: input.custodyDate,
              action: 'Check-In',
              fromLocation: 'Counter Desk',
              toLocation: input.storageLocationLabel,
              actor: activeUser?.name ?? 'Custodian Demo',
              reviewerId: input.reviewerId,
              note: input.note || 'Initial vault custody check-in.',
            },
          ],
          archived: false,
          createdAt: now,
          updatedAt: now,
        }
        custodyList = [rec, ...curr.custody]
      }

      const itemStatus: PledgedItem['status'] =
        input.status === 'On Hold'
          ? 'Hold'
          : input.status === 'Released'
            ? 'Released'
            : 'In Custody'

      const aud = createAudit(curr, 'custody', existing ? 'Updated Custody' : 'Vault Check-In', 'CustodyRecord', id, input.uniqueTag.toUpperCase(), input.branchId, `Assigned tag ${input.uniqueTag.toUpperCase()} at ${input.storageLocationLabel} (${input.status}).`)
      const next = {
        ...curr,
        custody: custodyList,
        items: curr.items.map((i) =>
          i.id === input.itemId ? { ...i, status: itemStatus, updatedAt: now } : i,
        ),
        auditLog: [aud, ...curr.auditLog],
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true, id }
  },

  recordCustodyMovement: (custodyId, input) => {
    const s = get()
    if (!canAccess(s.activeRole, 'custody', 'edit')) {
      return { ok: false, error: 'Your demo role cannot log custody movements.' }
    }
    const rec = s.custody.find((c) => c.id === custodyId)
    if (!rec) return { ok: false, error: 'Custody record not found.' }
    if (rec.status === 'Released' && input.newStatus !== 'Released') {
      return { ok: false, error: 'Released item cannot be moved without a new intake record.' }
    }
    const now = new Date().toISOString()
    const activeUser = s.users.find((u) => u.role === s.activeRole)
    const mv = {
      id: makeId('MV'),
      date: now.slice(0, 10),
      action: input.action,
      fromLocation: rec.storageLocationLabel,
      toLocation: input.toLocation,
      actor: activeUser?.name ?? 'Custodian Demo',
      note: input.note,
    }
    set((curr) => {
      const aud = createAudit(curr, 'custody', input.action, 'CustodyRecord', rec.id, rec.uniqueTag, rec.branchId, `${input.action}: ${rec.storageLocationLabel} → ${input.toLocation}.`)
      const next = {
        ...curr,
        custody: curr.custody.map((c) =>
          c.id === custodyId
            ? {
                ...c,
                storageLocationLabel: input.toLocation,
                status: input.newStatus,
                holdTransferRecord: input.note || c.holdTransferRecord,
                movements: [mv, ...c.movements],
                updatedAt: now,
              }
            : c,
        ),
        items: curr.items.map((i) =>
          i.id === rec.itemId
            ? {
                ...i,
                status: input.newStatus === 'On Hold' ? ('Hold' as const) : input.newStatus === 'Released' ? ('Released' as const) : ('In Custody' as const),
                updatedAt: now,
              }
            : i,
        ),
        auditLog: [aud, ...curr.auditLog],
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true }
  },

  createRenewal: (input) => {
    const s = get()
    if (!canAccess(s.activeRole, 'renewals', 'create')) {
      return { ok: false, error: 'Your demo role cannot record renewals.' }
    }
    const loan = s.pledges.find((p) => p.id === input.loanId)
    if (!loan) return { ok: false, error: 'Selected loan record not found.' }
    if (['Closed', 'Rejected', 'Cancelled', 'Draft', 'Pending Review'].includes(loan.status)) {
      return { ok: false, error: `Cannot renew a pledge in "${loan.status}" status.` }
    }
    if (input.revisedDueDate < input.renewalDate) {
      return { ok: false, error: 'Revised due date cannot be earlier than renewal date.' }
    }
    const breakdown = calculateRenewalBreakdown({
      principalBase: loan.approvedPrincipal,
      ratePct: input.revisedRatePct,
      rateUnit: loan.rateUnit,
      periodMonths: input.revisedTermMonths,
      manualFeeComponent: input.manualFeeComponent,
      discountAmount: input.discountAmount,
      recordedPayment: input.recordedPayment,
    })

    const id = makeId('RNW')
    const now = new Date().toISOString()
    const referenceCode = nextRef(s.settings.prefixes.renewal, s.renewals.length)
    const activeUser = s.users.find((u) => u.role === s.activeRole)
    const rec: RenewalRecord = {
      id,
      referenceCode,
      loanId: loan.id,
      branchId: loan.branchId,
      renewalDate: input.renewalDate,
      previousDueDate: loan.dueDate,
      revisedDueDate: input.revisedDueDate,
      revisedTermMonths: input.revisedTermMonths,
      revisedRatePct: input.revisedRatePct,
      recordedPayment: roundMoney(input.recordedPayment),
      manualFeeComponent: roundMoney(input.manualFeeComponent),
      discountAmount: roundMoney(input.discountAmount),
      calculationBreakdown: breakdown,
      versionNumber: loan.currentVersion + 1,
      note: input.note,
      approvalStatus: 'Pending Approval',
      createdBy: activeUser?.name ?? 'Demo User',
      createdAt: now,
      updatedAt: now,
    }

    set((curr) => {
      const aud = createAudit(curr, 'renewals', 'Created Renewal', 'RenewalRecord', id, referenceCode, loan.branchId, `Recorded renewal v${rec.versionNumber} for ${loan.loanRecordId} (payment ₹${rec.recordedPayment.toLocaleString('en-IN')}).`)
      const next = {
        ...curr,
        renewals: [rec, ...curr.renewals],
        pledges: curr.pledges.map((p) =>
          p.id === loan.id ? { ...p, status: 'Renewal Pending' as const, updatedAt: now } : p,
        ),
        auditLog: [aud, ...curr.auditLog],
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true, id }
  },

  reviewRenewal: (id, decision, note) => {
    const s = get()
    if (!canAccess(s.activeRole, 'renewals', 'approve') && !canAccess(s.activeRole, 'renewals', 'review')) {
      return { ok: false, error: 'Your demo role cannot approve or reverse renewals.' }
    }
    const rnw = s.renewals.find((r) => r.id === id)
    if (!rnw) return { ok: false, error: 'Renewal record not found.' }
    const loan = s.pledges.find((p) => p.id === rnw.loanId)
    if (!loan) return { ok: false, error: 'Linked loan not found.' }

    const now = new Date().toISOString()
    const activeUser = s.users.find((u) => u.role === s.activeRole)

    set((curr) => {
      let pledges = curr.pledges
      let ledger = curr.ledger
      let newStatus: RenewalRecord['approvalStatus'] = rnw.approvalStatus

      if (decision === 'approve_post') {
        newStatus = 'Posted'
        pledges = curr.pledges.map((p) =>
          p.id === loan.id
            ? {
                ...p,
                dueDate: rnw.revisedDueDate,
                tenureMonths: rnw.revisedTermMonths,
                enteredRatePct: rnw.revisedRatePct,
                currentVersion: rnw.versionNumber,
                status: 'Active' as const,
                updatedAt: now,
              }
            : p,
        )
        const alreadyPosted = curr.ledger.some(
          (e) => e.sourceModule === 'Renewal' && e.sourceRecordId === rnw.id && e.postingState === 'Posted',
        )
        if (!alreadyPosted && rnw.recordedPayment > 0) {
          const entry: LedgerEntry = {
            id: makeId('LDG'),
            referenceCode: nextRef(curr.settings.prefixes.ledger, curr.ledger.length),
            loanId: loan.id,
            branchId: loan.branchId,
            transactionType: 'Renewal Payment',
            direction: 'Credit',
            amount: rnw.recordedPayment,
            taxAmount: 0,
            postingState: 'Posted',
            outstandingEstimate: rnw.calculationBreakdown.remainingBalanceAfter,
            custodyStatusSnapshot: curr.custody.find((c) => c.itemId === loan.itemId)?.status ?? 'In Vault',
            entryDate: rnw.renewalDate,
            periodLabel: rnw.renewalDate.slice(0, 7),
            sourceModule: 'Renewal',
            sourceRecordId: rnw.id,
            description: `Renewal payment posted for ${loan.loanRecordId} (${rnw.referenceCode})`,
            createdBy: activeUser?.name ?? 'Reviewer Demo',
            createdAt: now,
          }
          ledger = [entry, ...ledger]
        }
      } else if (decision === 'reject') {
        newStatus = 'Rejected'
        pledges = curr.pledges.map((p) =>
          p.id === loan.id ? { ...p, status: 'Active' as const, updatedAt: now } : p,
        )
      } else if (decision === 'reverse') {
        newStatus = 'Reversed'
        pledges = curr.pledges.map((p) =>
          p.id === loan.id
            ? { ...p, dueDate: rnw.previousDueDate, status: 'Active' as const, updatedAt: now }
            : p,
        )
        const origEntry = curr.ledger.find(
          (e) => e.sourceModule === 'Renewal' && e.sourceRecordId === rnw.id && e.postingState === 'Posted',
        )
        if (origEntry) {
          const rev: LedgerEntry = {
            id: makeId('LDG'),
            referenceCode: nextRef(curr.settings.prefixes.ledger, curr.ledger.length),
            loanId: loan.id,
            branchId: loan.branchId,
            transactionType: 'Reversal',
            direction: 'Debit',
            amount: origEntry.amount,
            taxAmount: 0,
            postingState: 'Posted',
            reversalOfId: origEntry.id,
            reversalReason: note || 'Renewal reversed by demo reviewer',
            outstandingEstimate: rnw.calculationBreakdown.totalComputedDue,
            custodyStatusSnapshot: curr.custody.find((c) => c.itemId === loan.itemId)?.status ?? 'In Vault',
            entryDate: now.slice(0, 10),
            periodLabel: now.slice(0, 7),
            sourceModule: 'Renewal',
            sourceRecordId: rnw.id,
            description: `Reversal of ${origEntry.referenceCode} (${rnw.referenceCode})`,
            createdBy: activeUser?.name ?? 'Reviewer Demo',
            createdAt: now,
          }
          ledger = [
            rev,
            ...curr.ledger.map((e) => (e.id === origEntry.id ? { ...e, postingState: 'Reversed' as const, reversalReason: note } : e)),
          ]
        }
      }

      const aud = createAudit(curr, 'renewals', `Renewal ${newStatus}`, 'RenewalRecord', id, rnw.referenceCode, rnw.branchId, `Updated renewal ${rnw.referenceCode} to ${newStatus}. ${note}`)
      const next = {
        ...curr,
        renewals: curr.renewals.map((r) =>
          r.id === id
            ? { ...r, approvalStatus: newStatus, reviewerId: activeUser?.id, reviewNote: note, reviewedAt: now, updatedAt: now }
            : r,
        ),
        pledges,
        ledger,
        auditLog: [aud, ...curr.auditLog],
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true }
  },

  createRedemption: (input) => {
    const s = get()
    if (!canAccess(s.activeRole, 'redemptions', 'create')) {
      return { ok: false, error: 'Your demo role cannot create redemption requests.' }
    }
    const loan = s.pledges.find((p) => p.id === input.loanId)
    if (!loan) return { ok: false, error: 'Linked loan not found.' }
    if (loan.status === 'Closed') {
      return { ok: false, error: `Double redemption blocked: ${loan.loanRecordId} is already Closed.` }
    }
    const existingPending = s.redemptions.find(
      (r) => r.loanId === loan.id && ['Pending Review', 'Approved for Release', 'Released & Closed'].includes(r.status),
    )
    if (existingPending) {
      return {
        ok: false,
        error: `Double redemption blocked: ${loan.loanRecordId} already has redemption ${existingPending.referenceCode} (${existingPending.status}).`,
      }
    }

    const taxRatePct = input.taxRatePct ?? s.settings.defaultTaxRatePct
    const tax = calculateTaxBreakdown(input.enteredSettlementAmount, taxRatePct)
    const id = makeId('RDM')
    const now = new Date().toISOString()
    const referenceCode = nextRef(s.settings.prefixes.redemption, s.redemptions.length)
    const receiptRef = nextRef(s.settings.prefixes.receipt, s.redemptions.length)
    const activeUser = s.users.find((u) => u.role === s.activeRole)

    const rec: RedemptionRecord = {
      id,
      referenceCode,
      loanId: loan.id,
      itemId: loan.itemId,
      branchId: loan.branchId,
      requestedAction: input.requestedAction,
      requestedDate: input.requestedDate,
      enteredSettlementAmount: tax.base,
      taxLabel: s.settings.defaultTaxLabel,
      taxRatePct: tax.rate,
      taxAmount: tax.taxAmount,
      totalWithTax: tax.totalWithTax,
      recordedReceiptRef: receiptRef,
      reviewerId: input.reviewerId,
      reviewNote: '',
      status: 'Pending Review',
      handoverNote: input.handoverNote,
      createdBy: activeUser?.name ?? 'Demo User',
      createdAt: now,
      updatedAt: now,
    }

    set((curr) => {
      const aud = createAudit(curr, 'redemptions', 'Requested Redemption', 'RedemptionRecord', id, referenceCode, loan.branchId, `Submitted redemption ${referenceCode} for ${loan.loanRecordId} (₹${rec.totalWithTax.toLocaleString('en-IN')}).`)
      const ntf = {
        id: makeId('NTF'),
        branchId: loan.branchId,
        severity: 'info' as const,
        title: 'Redemption Pending Review',
        message: `${referenceCode} requires documented reviewer sign-off before item release.`,
        linkTo: '/approvals',
        read: false,
        createdAt: now,
      }
      const next = {
        ...curr,
        redemptions: [rec, ...curr.redemptions],
        pledges: curr.pledges.map((p) =>
          p.id === loan.id ? { ...p, status: 'Redemption Pending' as const, updatedAt: now } : p,
        ),
        auditLog: [aud, ...curr.auditLog],
        notifications: [ntf, ...curr.notifications],
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true, id }
  },

  reviewRedemption: (id, decision, note) => {
    const s = get()
    if (!canAccess(s.activeRole, 'redemptions', 'approve') && !canAccess(s.activeRole, 'redemptions', 'review')) {
      return { ok: false, error: 'Your demo role cannot approve or release redemptions.' }
    }
    const rdm = s.redemptions.find((r) => r.id === id)
    if (!rdm) return { ok: false, error: 'Redemption record not found.' }
    if (rdm.status === 'Released & Closed') {
      return { ok: false, error: 'Double release blocked: this redemption is already Released & Closed.' }
    }
    const loan = s.pledges.find((p) => p.id === rdm.loanId)
    if (!loan) return { ok: false, error: 'Linked loan not found.' }

    const now = new Date().toISOString()
    const activeUser = s.users.find((u) => u.role === s.activeRole)

    set((curr) => {
      let status: RedemptionRecord['status'] = rdm.status
      let pledges = curr.pledges
      let items = curr.items
      let custody = curr.custody
      let ledger = curr.ledger

      if (decision === 'approve_release') {
        status = 'Released & Closed'
        pledges = curr.pledges.map((p) =>
          p.id === loan.id ? { ...p, status: 'Closed' as const, updatedAt: now } : p,
        )
        items = curr.items.map((i) =>
          i.id === loan.itemId ? { ...i, status: 'Released' as const, updatedAt: now } : i,
        )
        custody = curr.custody.map((c) => {
          if (c.itemId !== loan.itemId) return c
          return {
            ...c,
            status: 'Released' as const,
            holdTransferRecord: `Released on ${rdm.referenceCode}`,
            movements: [
              {
                id: makeId('MV'),
                date: now.slice(0, 10),
                action: 'Release Handover' as const,
                fromLocation: c.storageLocationLabel,
                toLocation: 'Released to Customer Alias',
                actor: activeUser?.name ?? 'Reviewer Demo',
                reviewerId: activeUser?.id,
                note: note || rdm.handoverNote,
              },
              ...c.movements,
            ],
            updatedAt: now,
          }
        })
        const alreadyPosted = curr.ledger.some(
          (e) => e.sourceModule === 'Redemption' && e.sourceRecordId === rdm.id && e.postingState === 'Posted',
        )
        if (!alreadyPosted) {
          const entry: LedgerEntry = {
            id: makeId('LDG'),
            referenceCode: nextRef(curr.settings.prefixes.ledger, curr.ledger.length),
            loanId: loan.id,
            branchId: loan.branchId,
            transactionType: 'Redemption Settlement',
            direction: 'Credit',
            amount: rdm.totalWithTax,
            taxAmount: rdm.taxAmount,
            postingState: 'Posted',
            outstandingEstimate: 0,
            custodyStatusSnapshot: 'Released',
            entryDate: now.slice(0, 10),
            periodLabel: now.slice(0, 7),
            sourceModule: 'Redemption',
            sourceRecordId: rdm.id,
            description: `Redemption settlement posted for ${loan.loanRecordId} (${rdm.recordedReceiptRef})`,
            createdBy: activeUser?.name ?? 'Reviewer Demo',
            createdAt: now,
          }
          ledger = [entry, ...ledger]
        }
      } else if (decision === 'hold') {
        status = 'On Hold'
      } else if (decision === 'reject') {
        status = 'Rejected'
        pledges = curr.pledges.map((p) =>
          p.id === loan.id ? { ...p, status: 'Active' as const, updatedAt: now } : p,
        )
      } else if (decision === 'reopen') {
        status = 'Pending Review'
      }

      const aud = createAudit(
        curr,
        'redemptions',
        `Redemption ${status}`,
        'RedemptionRecord',
        id,
        rdm.referenceCode,
        rdm.branchId,
        `${status} for ${loan.loanRecordId}. Receipt: ${rdm.recordedReceiptRef}. ${note}`,
      )
      const next = {
        ...curr,
        redemptions: curr.redemptions.map((r) =>
          r.id === id
            ? {
                ...r,
                status,
                reviewNote: note || r.reviewNote,
                reviewedAt: now,
                releasedAt: decision === 'approve_release' ? now : r.releasedAt,
                updatedAt: now,
              }
            : r,
        ),
        pledges,
        items,
        custody,
        ledger,
        auditLog: [aud, ...curr.auditLog],
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true }
  },

  createManualLedgerEntry: (input) => {
    const s = get()
    if (!canAccess(s.activeRole, 'ledger', 'create')) {
      return { ok: false, error: 'Your demo role cannot post ledger entries.' }
    }
    const id = makeId('LDG')
    const now = new Date().toISOString()
    const referenceCode = nextRef(s.settings.prefixes.ledger, s.ledger.length)
    const activeUser = s.users.find((u) => u.role === s.activeRole)
    const entry: LedgerEntry = {
      id,
      referenceCode,
      loanId: input.loanId || undefined,
      branchId: input.branchId,
      transactionType: input.transactionType,
      direction: input.direction,
      amount: roundMoney(input.amount),
      taxAmount: roundMoney(input.taxAmount),
      postingState: 'Posted',
      outstandingEstimate: 0,
      custodyStatusSnapshot: input.loanId
        ? s.custody.find((c) => c.loanId === input.loanId)?.status ?? 'N/A'
        : 'N/A',
      entryDate: input.entryDate,
      periodLabel: input.entryDate.slice(0, 7),
      sourceModule: 'Manual',
      description: input.description,
      createdBy: activeUser?.name ?? 'Accounts Demo',
      createdAt: now,
    }
    set((curr) => {
      const aud = createAudit(curr, 'ledger', 'Posted Ledger Entry', 'LedgerEntry', id, referenceCode, input.branchId, `${input.transactionType} (${input.direction}) ₹${entry.amount.toLocaleString('en-IN')}.`)
      const next = { ...curr, ledger: [entry, ...curr.ledger], auditLog: [aud, ...curr.auditLog] }
      persistAndExtract(next)
      return next
    })
    return { ok: true, id }
  },

  reverseLedgerEntry: (id, reason) => {
    const s = get()
    if (!canAccess(s.activeRole, 'ledger', 'approve') && !canAccess(s.activeRole, 'ledger', 'edit')) {
      return { ok: false, error: 'Your demo role cannot reverse posted ledger entries.' }
    }
    const orig = s.ledger.find((e) => e.id === id)
    if (!orig) return { ok: false, error: 'Ledger entry not found.' }
    if (orig.postingState === 'Reversed') return { ok: false, error: 'Entry is already reversed.' }
    if (orig.transactionType === 'Reversal') return { ok: false, error: 'Cannot reverse a reversal entry.' }
    if (!reason.trim()) return { ok: false, error: 'A reversal reason is required.' }

    const now = new Date().toISOString()
    const activeUser = s.users.find((u) => u.role === s.activeRole)
    const rev: LedgerEntry = {
      id: makeId('LDG'),
      referenceCode: nextRef(s.settings.prefixes.ledger, s.ledger.length),
      loanId: orig.loanId,
      branchId: orig.branchId,
      transactionType: 'Reversal',
      direction: orig.direction === 'Debit' ? 'Credit' : 'Debit',
      amount: orig.amount,
      taxAmount: orig.taxAmount,
      postingState: 'Posted',
      reversalOfId: orig.id,
      reversalReason: reason,
      outstandingEstimate: orig.outstandingEstimate,
      custodyStatusSnapshot: orig.custodyStatusSnapshot,
      entryDate: now.slice(0, 10),
      periodLabel: now.slice(0, 7),
      sourceModule: 'Manual',
      description: `Reversal of ${orig.referenceCode}: ${reason}`,
      createdBy: activeUser?.name ?? 'Accounts Demo',
      createdAt: now,
    }

    set((curr) => {
      const aud = createAudit(curr, 'ledger', 'Reversed Ledger Entry', 'LedgerEntry', orig.id, orig.referenceCode, orig.branchId, `Reversed ${orig.referenceCode}. Reason: ${reason}`)
      const next = {
        ...curr,
        ledger: [
          rev,
          ...curr.ledger.map((e) =>
            e.id === orig.id ? { ...e, postingState: 'Reversed' as const, reversalReason: reason } : e,
          ),
        ],
        auditLog: [aud, ...curr.auditLog],
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true, id: rev.id }
  },

  createCommunicationDraft: (input) => {
    const id = makeId('COM')
    const now = new Date().toISOString()
    set((curr) => {
      const next = {
        ...curr,
        communications: [{ ...input, id, createdAt: now, updatedAt: now }, ...curr.communications],
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true, id }
  },

  updateCommunicationDraft: (id, patch) => {
    set((curr) => {
      const next = {
        ...curr,
        communications: curr.communications.map((c) =>
          c.id === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c,
        ),
      }
      persistAndExtract(next)
      return next
    })
    return { ok: true }
  },

  markNotificationRead: (id) => {
    set((curr) => {
      const next = {
        ...curr,
        notifications: curr.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }
      persistAndExtract(next)
      return next
    })
  },

  markAllNotificationsRead: () => {
    set((curr) => {
      const next = {
        ...curr,
        notifications: curr.notifications.map((n) => ({ ...n, read: true })),
      }
      persistAndExtract(next)
      return next
    })
  },

  restoreFromBackupJson: (rawJson) => {
    const s = get()
    if (!canAccess(s.activeRole, 'settings', 'configure')) {
      return { ok: false, error: 'Only admin demo roles can restore backups.' }
    }
    const parsed = localPawnDeskRepository.parseAndValidateImport(rawJson)
    if (!parsed.ok) return parsed
    set(() => {
      persistAndExtract(parsed.state)
      return parsed.state
    })
    get().addToast('success', 'Backup restored', 'Validated JSON snapshot loaded cleanly.')
    return { ok: true }
  },

  resetDemoData: () => {
    const fresh = localPawnDeskRepository.reset()
    set(() => ({ ...fresh, toasts: [] }))
    get().addToast('info', 'Demo data reset', 'Initial synthetic LEO PawnDesk records restored.')
  },

  importItemsBatch: (rows) => {
    let imported = 0
    let skipped = 0
    const errors: string[] = []
    rows.forEach((row, idx) => {
      const res = get().createItem(row)
      if (res.ok) imported += 1
      else {
        skipped += 1
        errors.push(`Row ${idx + 2}: ${res.error}`)
      }
    })
    return { imported, skipped, errors }
  },
}))
