export const SCHEMA_VERSION = 1

export type DemoRoleId =
  | 'super_admin'
  | 'business_admin'
  | 'counter_clerk'
  | 'inventory_custodian'
  | 'reviewer_demo'
  | 'accounts'

export type ModuleKey =
  | 'dashboard'
  | 'intake'
  | 'pledges'
  | 'custody'
  | 'renewals'
  | 'redemptions'
  | 'ledger'
  | 'approvals'
  | 'reports'
  | 'assistant'
  | 'communications'
  | 'settings'

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'approve'
  | 'review'
  | 'archive'
  | 'export'
  | 'configure'

export interface Branch {
  id: string
  code: string
  name: string
  city: string
  addressLabel: string
  phonePlaceholder: string
  lockerCapacity: number
  isActive: boolean
}

export interface DemoUser {
  id: string
  name: string
  role: DemoRoleId
  branchId: string // 'ALL' for cross-branch roles
  title: string
  initials: string
}

export interface Customer {
  id: string
  aliasCode: string
  aliasName: string
  branchId: string
  adultDeclaration: boolean
  contactLabel: string // fictional placeholder format only
  localityLabel: string
  preferredChannel: 'In-Person' | 'Phone Demo' | 'WhatsApp Demo'
  notes: string
  status: 'Active' | 'Archived'
  createdAt: string
  updatedAt: string
}

export type ItemCategory =
  | 'Gold Ornament'
  | 'Silver Article'
  | 'Timepiece'
  | 'Heirloom Coin'
  | 'Musical Instrument'
  | 'Other Lawful Item'

export type ItemCondition = 'Excellent' | 'Good' | 'Fair' | 'Worn' | 'Sealed Packet'

export type IntakeStatus =
  | 'Draft'
  | 'Intake Recorded'
  | 'Pledged'
  | 'In Custody'
  | 'Hold'
  | 'Released'
  | 'Archived'

export interface FictionalPhoto {
  id: string
  label: string
  dataUrl: string // local demo file preview or generated SVG data URL
  addedAt: string
}

export interface PledgedItem {
  id: string
  referenceCode: string
  itemCode: string
  customerId: string
  branchId: string
  category: ItemCategory
  description: string
  grossWeightLabel: string
  condition: ItemCondition
  enteredValuationNote: string
  enteredReferenceValue: number // purely human-entered note value, not appraisal
  photos: FictionalPhoto[]
  intakeDate: string
  status: IntakeStatus
  archived: boolean
  createdBy: string
  createdAt: string
  updatedAt: string
}

export type PledgeStatus =
  | 'Draft'
  | 'Pending Review'
  | 'Active'
  | 'Due Soon'
  | 'Overdue'
  | 'On Hold'
  | 'Renewal Pending'
  | 'Redemption Pending'
  | 'Closed'
  | 'Rejected'
  | 'Cancelled'

export type RateUnit = 'monthly_pct' | 'annual_pct' | 'flat_period_pct'

export interface PledgeLoan {
  id: string
  loanRecordId: string
  itemId: string
  customerId: string
  branchId: string
  approvedPrincipal: number
  enteredRatePct: number
  rateUnit: RateUnit
  tenureMonths: number
  startDate: string
  dueDate: string
  manualFeeRuleAmount: number
  manualFeeRuleLabel: string
  agreementReference: string
  reviewerId: string
  reviewNote: string
  reviewedAt?: string
  status: PledgeStatus
  currentVersion: number
  createdBy: string
  createdAt: string
  updatedAt: string
  archived: boolean
}

export type CustodyStatus =
  | 'Awaiting Vault'
  | 'In Vault'
  | 'On Hold'
  | 'In Transfer'
  | 'Inspection Review'
  | 'Released'

export interface CustodyMovement {
  id: string
  date: string
  action:
    | 'Check-In'
    | 'Location Move'
    | 'Hold Placed'
    | 'Hold Released'
    | 'Transfer Initiated'
    | 'Transfer Confirmed'
    | 'Audit Check'
    | 'Release Handover'
  fromLocation: string
  toLocation: string
  actor: string
  reviewerId?: string
  note: string
}

export interface CustodyRecord {
  id: string
  referenceCode: string
  itemId: string
  loanId?: string
  branchId: string
  uniqueTag: string
  storageLocationLabel: string
  status: CustodyStatus
  holdTransferRecord: string
  custodyDate: string
  reviewerId: string
  movements: CustodyMovement[]
  archived: boolean
  createdAt: string
  updatedAt: string
}

export type RenewalStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Posted'
  | 'Rejected'
  | 'Reversed'

export interface RenewalCalculationBreakdown {
  principalBase: number
  ratePctApplied: number
  rateUnit: RateUnit
  periodMonths: number
  computedChargeComponent: number
  manualFeeComponent: number
  discountAmount: number
  totalComputedDue: number
  recordedPayment: number
  remainingBalanceAfter: number
}

export interface RenewalRecord {
  id: string
  referenceCode: string
  loanId: string
  branchId: string
  renewalDate: string
  previousDueDate: string
  revisedDueDate: string
  revisedTermMonths: number
  revisedRatePct: number
  recordedPayment: number
  manualFeeComponent: number
  discountAmount: number
  calculationBreakdown: RenewalCalculationBreakdown
  versionNumber: number
  note: string
  approvalStatus: RenewalStatus
  reviewerId?: string
  reviewNote?: string
  reviewedAt?: string
  createdBy: string
  createdAt: string
  updatedAt: string
}

export type RedemptionActionType = 'Full Redemption' | 'Partial Release Request' | 'Closure Review'

export type RedemptionStatus =
  | 'Draft'
  | 'Pending Review'
  | 'Approved for Release'
  | 'Released & Closed'
  | 'On Hold'
  | 'Rejected'
  | 'Cancelled'

export interface RedemptionRecord {
  id: string
  referenceCode: string
  loanId: string
  itemId: string
  branchId: string
  requestedAction: RedemptionActionType
  requestedDate: string
  enteredSettlementAmount: number
  taxLabel: string
  taxRatePct: number
  taxAmount: number
  totalWithTax: number
  recordedReceiptRef: string
  reviewerId: string
  reviewNote: string
  reviewedAt?: string
  releasedAt?: string
  status: RedemptionStatus
  handoverNote: string
  createdBy: string
  createdAt: string
  updatedAt: string
}

export type LedgerTxType =
  | 'Disbursement Memo'
  | 'Renewal Payment'
  | 'Fee Charge'
  | 'Redemption Settlement'
  | 'Tax Component Memo'
  | 'Manual Adjustment'
  | 'Reversal'

export type LedgerPostingState = 'Posted' | 'Reversed' | 'Draft'

export interface LedgerEntry {
  id: string
  referenceCode: string
  loanId?: string
  branchId: string
  transactionType: LedgerTxType
  direction: 'Debit' | 'Credit'
  amount: number
  taxAmount: number
  postingState: LedgerPostingState
  reversalOfId?: string
  reversalReason?: string
  outstandingEstimate: number
  custodyStatusSnapshot: CustodyStatus | 'N/A'
  entryDate: string
  periodLabel: string
  sourceModule: 'Pledge' | 'Renewal' | 'Redemption' | 'Manual'
  sourceRecordId?: string
  description: string
  createdBy: string
  createdAt: string
}

export interface AuditEvent {
  id: string
  timestamp: string
  actor: string
  role: DemoRoleId
  branchId: string
  module: ModuleKey
  action: string
  entityType: string
  entityId: string
  referenceCode: string
  summary: string
}

export interface CommunicationDraft {
  id: string
  branchId: string
  recipientAlias: string
  channel: 'WhatsApp Demo' | 'Local Reminder' | 'Receipt Copy'
  eventType: 'Intake Recorded' | 'Pledge Approved' | 'Renewal Due' | 'Custody Hold' | 'Redemption Ready' | 'Closed'
  relatedRef: string
  messageBody: string
  status: 'Draft' | 'Simulated Sent'
  createdAt: string
  updatedAt: string
}

export interface AppNotification {
  id: string
  branchId: string
  severity: 'info' | 'warning' | 'alert' | 'success'
  title: string
  message: string
  linkTo: string
  read: boolean
  createdAt: string
}

export interface AppSettings {
  companyName: string
  productName: string
  tagline: string
  websiteUrl: string
  logoUrl: string
  gstinDemoPlaceholder: string
  defaultTaxLabel: string
  defaultTaxRatePct: number
  receiptFooterNote: string
  currencyCode: string
  currencySymbol: string
  dateFormat: 'dd MMM yyyy' | 'yyyy-MM-dd' | 'dd/MM/yyyy'
  theme: 'light' | 'dark'
  defaultBranchId: string
  dueSoonDays: number
  maxSingleLoanDemoCap: number
  prefixes: {
    item: string
    loan: string
    custody: string
    renewal: string
    redemption: string
    ledger: string
    receipt: string
  }
  categories: ItemCategory[]
  vaultLocations: string[]
  workingHoursLabel: string
  defaultFeeRuleAmount: number
  defaultFeeRuleLabel: string
  notificationTemplates: Record<CommunicationDraft['eventType'], string>
}

export interface PawnDeskState {
  schemaVersion: number
  lastSavedAt: string
  activeRole: DemoRoleId
  activeBranchId: string // 'ALL' or Branch.id
  branches: Branch[]
  users: DemoUser[]
  customers: Customer[]
  items: PledgedItem[]
  pledges: PledgeLoan[]
  custody: CustodyRecord[]
  renewals: RenewalRecord[]
  redemptions: RedemptionRecord[]
  ledger: LedgerEntry[]
  auditLog: AuditEvent[]
  communications: CommunicationDraft[]
  notifications: AppNotification[]
  settings: AppSettings
}
