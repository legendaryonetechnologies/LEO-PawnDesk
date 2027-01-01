import { z } from 'zod'

export const customerSchema = z.object({
  aliasName: z.string().trim().min(2, 'Customer alias name is required (min 2 chars).'),
  aliasCode: z.string().trim().min(2, 'Alias code is required.'),
  branchId: z.string().trim().min(1, 'Branch is required.'),
  adultDeclaration: z.literal(true, {
    message: 'Fictional adult customer declaration must be confirmed.',
  }),
  contactLabel: z.string().trim().min(3, 'Placeholder contact label is required.'),
  localityLabel: z.string().trim().min(2, 'Locality label is required.'),
  preferredChannel: z.enum(['In-Person', 'Phone Demo', 'WhatsApp Demo']),
  notes: z.string().max(600).default(''),
})

export const itemIntakeSchema = z.object({
  customerId: z.string().trim().min(1, 'Select a fictional customer alias.'),
  branchId: z.string().trim().min(1, 'Branch is required.'),
  itemCode: z.string().trim().min(3, 'Item code is required.'),
  category: z.enum([
    'Gold Ornament',
    'Silver Article',
    'Timepiece',
    'Heirloom Coin',
    'Musical Instrument',
    'Other Lawful Item',
  ]),
  description: z.string().trim().min(5, 'Provide a clear item description (min 5 chars).'),
  grossWeightLabel: z.string().trim().min(1, 'Weight or size label is required.'),
  condition: z.enum(['Excellent', 'Good', 'Fair', 'Worn', 'Sealed Packet']),
  enteredValuationNote: z.string().trim().min(3, 'Enter a human valuation note (not an appraisal).'),
  enteredReferenceValue: z.coerce
    .number()
    .finite()
    .nonnegative('Entered reference value cannot be negative.')
    .max(50000000, 'Exceeds demo safety bound.'),
  intakeDate: z.string().trim().min(8, 'Intake date is required.'),
})

export const pledgeSchema = z
  .object({
    itemId: z.string().trim().min(1, 'Select a pledged item.'),
    branchId: z.string().trim().min(1, 'Branch is required.'),
    approvedPrincipal: z.coerce
      .number()
      .finite()
      .positive('Principal amount must be greater than zero.'),
    enteredRatePct: z.coerce
      .number()
      .finite()
      .nonnegative('Entered rate cannot be negative.')
      .max(100, 'Entered rate exceeds demo bound (0–100%).'),
    rateUnit: z.enum(['monthly_pct', 'annual_pct', 'flat_period_pct']),
    tenureMonths: z.coerce
      .number()
      .int('Tenure must be whole months.')
      .min(1, 'Minimum 1 month tenure.')
      .max(60, 'Maximum 60 months for demo.'),
    startDate: z.string().trim().min(8, 'Start date is required.'),
    dueDate: z.string().trim().min(8, 'Due date is required.'),
    manualFeeRuleAmount: z.coerce
      .number()
      .finite()
      .nonnegative('Fee cannot be negative.'),
    manualFeeRuleLabel: z.string().trim().min(2, 'Fee rule label is required.'),
    agreementReference: z.string().trim().min(3, 'Agreement reference note is required.'),
    reviewerId: z.string().trim().min(1, 'Assign a reviewer.'),
  })
  .refine((data) => data.dueDate >= data.startDate, {
    message: 'Due date cannot be earlier than start date.',
    path: ['dueDate'],
  })

export const custodySchema = z.object({
  itemId: z.string().trim().min(1, 'Item is required.'),
  branchId: z.string().trim().min(1, 'Branch is required.'),
  uniqueTag: z.string().trim().min(3, 'Unique custody tag is required.'),
  storageLocationLabel: z.string().trim().min(2, 'Storage location label is required.'),
  status: z.enum([
    'Awaiting Vault',
    'In Vault',
    'On Hold',
    'In Transfer',
    'Inspection Review',
    'Released',
  ]),
  holdTransferRecord: z.string().trim().max(240).default('None'),
  custodyDate: z.string().trim().min(8, 'Custody date is required.'),
  reviewerId: z.string().trim().min(1, 'Reviewer is required.'),
})

export const renewalSchema = z
  .object({
    loanId: z.string().trim().min(1, 'Select a loan record.'),
    renewalDate: z.string().trim().min(8, 'Renewal date is required.'),
    revisedDueDate: z.string().trim().min(8, 'Revised due date is required.'),
    revisedTermMonths: z.coerce.number().int().min(1).max(60),
    revisedRatePct: z.coerce.number().finite().nonnegative().max(100),
    recordedPayment: z.coerce.number().finite().nonnegative('Payment cannot be negative.'),
    manualFeeComponent: z.coerce.number().finite().nonnegative(),
    discountAmount: z.coerce.number().finite().nonnegative(),
    note: z.string().trim().min(2, 'Add a brief renewal note.'),
  })
  .refine((data) => data.revisedDueDate >= data.renewalDate, {
    message: 'Revised due date cannot be earlier than renewal date.',
    path: ['revisedDueDate'],
  })

export const redemptionSchema = z.object({
  loanId: z.string().trim().min(1, 'Select a loan record.'),
  requestedAction: z.enum(['Full Redemption', 'Partial Release Request', 'Closure Review']),
  requestedDate: z.string().trim().min(8, 'Date is required.'),
  enteredSettlementAmount: z.coerce
    .number()
    .finite()
    .nonnegative('Settlement amount cannot be negative.'),
  reviewerId: z.string().trim().min(1, 'Assign a reviewer before release.'),
  handoverNote: z.string().trim().min(3, 'Enter a handover note.'),
})

export const ledgerManualSchema = z.object({
  branchId: z.string().trim().min(1, 'Branch is required.'),
  loanId: z.string().optional(),
  transactionType: z.enum([
    'Disbursement Memo',
    'Renewal Payment',
    'Fee Charge',
    'Redemption Settlement',
    'Tax Component Memo',
    'Manual Adjustment',
  ]),
  direction: z.enum(['Debit', 'Credit']),
  amount: z.coerce.number().finite().positive('Amount must be greater than zero.'),
  taxAmount: z.coerce.number().finite().nonnegative(),
  entryDate: z.string().trim().min(8, 'Entry date is required.'),
  description: z.string().trim().min(3, 'Provide a clear description.'),
})

export function validateBackupPayload(raw: unknown): { ok: true } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Backup file is not a valid JSON object.' }
  }
  const obj = raw as Record<string, unknown>
  const requiredArrays = [
    'branches',
    'users',
    'customers',
    'items',
    'pledges',
    'custody',
    'renewals',
    'redemptions',
    'ledger',
    'auditLog',
  ]
  for (const key of requiredArrays) {
    if (!Array.isArray(obj[key])) {
      return { ok: false, error: `Missing or invalid collection: "${key}".` }
    }
  }
  if (!obj.settings || typeof obj.settings !== 'object') {
    return { ok: false, error: 'Missing or invalid "settings" object.' }
  }
  // Integrity check: every pledge itemId must exist in items
  const itemIds = new Set((obj.items as Array<{ id?: string }>).map((i) => i.id))
  const customerIds = new Set((obj.customers as Array<{ id?: string }>).map((c) => c.id))
  const branchIds = new Set((obj.branches as Array<{ id?: string }>).map((b) => b.id))

  for (const item of obj.items as Array<{ id?: string; customerId?: string; branchId?: string }>) {
    if (!customerIds.has(item.customerId)) {
      return { ok: false, error: `Item ${item.id} references unknown customer ${item.customerId}.` }
    }
    if (!branchIds.has(item.branchId)) {
      return { ok: false, error: `Item ${item.id} references unknown branch ${item.branchId}.` }
    }
  }
  for (const pledge of obj.pledges as Array<{ id?: string; itemId?: string }>) {
    if (!itemIds.has(pledge.itemId)) {
      return { ok: false, error: `Pledge ${pledge.id} references unknown item ${pledge.itemId}.` }
    }
  }
  return { ok: true }
}
