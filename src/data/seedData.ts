import { addDays, format, subDays } from 'date-fns'
import { calculateRenewalBreakdown, calculateTaxBreakdown, calculateTermCharge } from '../domain/calculations'
import type { PawnDeskState } from '../domain/types'
import { SCHEMA_VERSION } from '../domain/types'
import { generateFictionalItemArt } from './itemArt'

function isoDate(offsetDays: number): string {
  const base = new Date()
  return format(offsetDays >= 0 ? addDays(base, offsetDays) : subDays(base, Math.abs(offsetDays)), 'yyyy-MM-dd')
}

function isoTs(offsetDays: number, hour = 10): string {
  const base = new Date()
  const d = offsetDays >= 0 ? addDays(base, offsetDays) : subDays(base, Math.abs(offsetDays))
  d.setHours(hour, 15, 0, 0)
  return d.toISOString()
}

export function createSeedState(): PawnDeskState {
  const branches = [
    {
      id: 'BR-CHN-01',
      code: 'CHN-01',
      name: 'T. Nagar Heritage Desk',
      city: 'Chennai',
      addressLabel: 'Usman Road Demo Counter, T. Nagar (Fictional)',
      phonePlaceholder: '+91-00000-10101',
      lockerCapacity: 40,
      isActive: true,
    },
    {
      id: 'BR-MDU-02',
      code: 'MDU-02',
      name: 'West Masi Counter',
      city: 'Madurai',
      addressLabel: 'West Masi Street Demo Office (Fictional)',
      phonePlaceholder: '+91-00000-20202',
      lockerCapacity: 30,
      isActive: true,
    },
    {
      id: 'BR-CBE-03',
      code: 'CBE-03',
      name: 'RS Puram Vault Desk',
      city: 'Coimbatore',
      addressLabel: 'DB Road Demo Desk, RS Puram (Fictional)',
      phonePlaceholder: '+91-00000-30303',
      lockerCapacity: 32,
      isActive: true,
    },
  ]

  const users = [
    { id: 'USR-01', name: 'R. Sundaram (Demo)', role: 'super_admin' as const, branchId: 'ALL', title: 'Managing Director', initials: 'RS' },
    { id: 'USR-02', name: 'Meenakshi V. (Demo)', role: 'business_admin' as const, branchId: 'ALL', title: 'Operations Head', initials: 'MV' },
    { id: 'USR-03', name: 'Karthik N. (Demo)', role: 'counter_clerk' as const, branchId: 'BR-CHN-01', title: 'Counter Clerk', initials: 'KN' },
    { id: 'USR-04', name: 'Senthil P. (Demo)', role: 'inventory_custodian' as const, branchId: 'BR-CHN-01', title: 'Vault Custodian', initials: 'SP' },
    { id: 'USR-05', name: 'Lakshmi D. (Demo)', role: 'reviewer_demo' as const, branchId: 'ALL', title: 'Authorised Reviewer Demo', initials: 'LD' },
    { id: 'USR-06', name: 'Aravind B. (Demo)', role: 'accounts' as const, branchId: 'ALL', title: 'Accounts Desk', initials: 'AB' },
  ]

  const customers = [
    { id: 'CUS-01', aliasCode: 'ALIAS-101', aliasName: 'A. Balasubramanian (Fictional)', branchId: 'BR-CHN-01', adultDeclaration: true, contactLabel: 'demo-contact-101', localityLabel: 'Mylapore Zone', preferredChannel: 'WhatsApp Demo' as const, notes: 'Synthetic demo customer profile.', status: 'Active' as const, createdAt: isoTs(-95), updatedAt: isoTs(-2) },
    { id: 'CUS-02', aliasCode: 'ALIAS-102', aliasName: 'K. Kavitha (Fictional)', branchId: 'BR-CHN-01', adultDeclaration: true, contactLabel: 'demo-contact-102', localityLabel: 'Adyar Zone', preferredChannel: 'In-Person' as const, notes: 'Prefers morning counter appointments.', status: 'Active' as const, createdAt: isoTs(-82), updatedAt: isoTs(-5) },
    { id: 'CUS-03', aliasCode: 'ALIAS-103', aliasName: 'M. Vigneshwar (Fictional)', branchId: 'BR-CHN-01', adultDeclaration: true, contactLabel: 'demo-contact-103', localityLabel: 'Kodambakkam Zone', preferredChannel: 'Phone Demo' as const, notes: 'Demo record for heirloom timepiece.', status: 'Active' as const, createdAt: isoTs(-70), updatedAt: isoTs(-10) },
    { id: 'CUS-04', aliasCode: 'ALIAS-104', aliasName: 'S. Priya Dharshini (Fictional)', branchId: 'BR-MDU-02', adultDeclaration: true, contactLabel: 'demo-contact-104', localityLabel: 'Anna Nagar Madurai', preferredChannel: 'WhatsApp Demo' as const, notes: 'Two pledged items recorded in demo.', status: 'Active' as const, createdAt: isoTs(-65), updatedAt: isoTs(-4) },
    { id: 'CUS-05', aliasCode: 'ALIAS-105', aliasName: 'N. Ramesh Kumar (Fictional)', branchId: 'BR-MDU-02', adultDeclaration: true, contactLabel: 'demo-contact-105', localityLabel: 'KK Nagar Madurai', preferredChannel: 'In-Person' as const, notes: 'Synthetic record for overdue exception.', status: 'Active' as const, createdAt: isoTs(-120), updatedAt: isoTs(-1) },
    { id: 'CUS-06', aliasCode: 'ALIAS-106', aliasName: 'P. Anitha (Fictional)', branchId: 'BR-CBE-03', adultDeclaration: true, contactLabel: 'demo-contact-106', localityLabel: 'Peelamedu Zone', preferredChannel: 'WhatsApp Demo' as const, notes: 'Completed redemption demo journey.', status: 'Active' as const, createdAt: isoTs(-110), updatedAt: isoTs(-3) },
    { id: 'CUS-07', aliasCode: 'ALIAS-107', aliasName: 'V. Muruganandam (Fictional)', branchId: 'BR-CBE-03', adultDeclaration: true, contactLabel: 'demo-contact-107', localityLabel: 'Gandhipuram Zone', preferredChannel: 'Phone Demo' as const, notes: 'Active vault hold demonstration.', status: 'Active' as const, createdAt: isoTs(-52), updatedAt: isoTs(-2) },
    { id: 'CUS-08', aliasCode: 'ALIAS-108', aliasName: 'T. Gayathri (Fictional)', branchId: 'BR-CHN-01', adultDeclaration: true, contactLabel: 'demo-contact-108', localityLabel: 'Velachery Zone', preferredChannel: 'In-Person' as const, notes: 'Pending intake review demo.', status: 'Active' as const, createdAt: isoTs(-14), updatedAt: isoTs(-1) },
    { id: 'CUS-09', aliasCode: 'ALIAS-109', aliasName: 'D. Harishankar (Fictional)', branchId: 'BR-CBE-03', adultDeclaration: true, contactLabel: 'demo-contact-109', localityLabel: 'Race Course Zone', preferredChannel: 'WhatsApp Demo' as const, notes: 'Coin pouch sealed packet record.', status: 'Active' as const, createdAt: isoTs(-45), updatedAt: isoTs(-6) },
    { id: 'CUS-10', aliasCode: 'ALIAS-110', aliasName: 'J. Revathi (Fictional)', branchId: 'BR-MDU-02', adultDeclaration: true, contactLabel: 'demo-contact-110', localityLabel: 'Simmakkal Zone', preferredChannel: 'In-Person' as const, notes: 'Silver article pledge demo.', status: 'Active' as const, createdAt: isoTs(-30), updatedAt: isoTs(-2) },
  ]

  const itemSeed: Array<{
    id: string
    ref: string
    code: string
    customerId: string
    branchId: string
    category: PawnDeskState['items'][number]['category']
    description: string
    weight: string
    condition: PawnDeskState['items'][number]['condition']
    note: string
    val: number
    date: number
    status: PawnDeskState['items'][number]['status']
  }> = [
    { id: 'ITM-01', ref: 'INT-2026-001', code: 'ORN-G-101', customerId: 'CUS-01', branchId: 'BR-CHN-01', category: 'Gold Ornament', description: 'Traditional braided chain — sealed velvet pouch (fictional)', weight: '24.5 g', condition: 'Excellent', note: 'User-entered reference note only (not formal appraisal).', val: 145000, date: -80, status: 'In Custody' },
    { id: 'ITM-02', ref: 'INT-2026-002', code: 'ORN-G-102', customerId: 'CUS-02', branchId: 'BR-CHN-01', category: 'Gold Ornament', description: 'Pair of carved bangles in cloth box (fictional)', weight: '32.0 g', condition: 'Good', note: 'Human-entered note based on counter discussion.', val: 192000, date: -65, status: 'In Custody' },
    { id: 'ITM-03', ref: 'INT-2026-003', code: 'TMP-W-103', customerId: 'CUS-03', branchId: 'BR-CHN-01', category: 'Timepiece', description: 'Vintage mechanical dress wristwatch — box included (fictional)', weight: '1 unit (112 g)', condition: 'Good', note: 'Reference estimate entered by clerk.', val: 68000, date: -50, status: 'In Custody' },
    { id: 'ITM-04', ref: 'INT-2026-004', code: 'ORN-G-201', customerId: 'CUS-04', branchId: 'BR-MDU-02', category: 'Gold Ornament', description: 'Plain temple pendant set — sealed pouch (fictional)', weight: '18.2 g', condition: 'Excellent', note: 'Counter-recorded fictional note.', val: 108000, date: -58, status: 'In Custody' },
    { id: 'ITM-05', ref: 'INT-2026-005', code: 'SLV-A-202', customerId: 'CUS-05', branchId: 'BR-MDU-02', category: 'Silver Article', description: 'Ceremonial kuthuvilakku lamp pair (fictional)', weight: '850 g', condition: 'Fair', note: 'Recorded overdue exception demo.', val: 76000, date: -115, status: 'In Custody' },
    { id: 'ITM-06', ref: 'INT-2026-006', code: 'ORN-G-301', customerId: 'CUS-06', branchId: 'BR-CBE-03', category: 'Gold Ornament', description: 'Classic signet ring and stud pair (fictional)', weight: '12.4 g', condition: 'Good', note: 'Released after documented local review.', val: 74000, date: -102, status: 'Released' },
    { id: 'ITM-07', ref: 'INT-2026-007', code: 'COI-H-302', customerId: 'CUS-07', branchId: 'BR-CBE-03', category: 'Heirloom Coin', description: 'Set of 4 commemorative sovereign coins in blister (fictional)', weight: '32.0 g', condition: 'Sealed Packet', note: 'Held for routine inspection check.', val: 184000, date: -44, status: 'Hold' },
    { id: 'ITM-08', ref: 'INT-2026-008', code: 'MUS-I-104', customerId: 'CUS-08', branchId: 'BR-CHN-01', category: 'Musical Instrument', description: 'Concert veena case — inspected intact (fictional)', weight: '1 unit (6.4 kg)', condition: 'Good', note: 'Awaiting pledge term review.', val: 52000, date: -9, status: 'Pledged' },
    { id: 'ITM-09', ref: 'INT-2026-009', code: 'COI-H-303', customerId: 'CUS-09', branchId: 'BR-CBE-03', category: 'Heirloom Coin', description: 'Mint sealed commemorative coin pouch (fictional)', weight: '20.0 g', condition: 'Sealed Packet', note: 'Active custody demo.', val: 118000, date: -36, status: 'In Custody' },
    { id: 'ITM-10', ref: 'INT-2026-010', code: 'SLV-A-203', customerId: 'CUS-10', branchId: 'BR-MDU-02', category: 'Silver Article', description: 'Engraved silver tumbler & tray set (fictional)', weight: '620 g', condition: 'Excellent', note: 'Renewal pending demo record.', val: 58000, date: -24, status: 'In Custody' },
    { id: 'ITM-11', ref: 'INT-2026-011', code: 'ORN-G-105', customerId: 'CUS-01', branchId: 'BR-CHN-01', category: 'Gold Ornament', description: 'Thin necklace strand in pouch B (fictional)', weight: '14.0 g', condition: 'Good', note: 'Intake logged, pledge not created yet.', val: 84000, date: -3, status: 'Intake Recorded' },
    { id: 'ITM-12', ref: 'INT-2026-012', code: 'OTH-L-304', customerId: 'CUS-09', branchId: 'BR-CBE-03', category: 'Other Lawful Item', description: 'Collectible brass compass box with lid (fictional)', weight: '1.1 kg', condition: 'Worn', note: 'Draft entry for testing intake workflow.', val: 26000, date: -1, status: 'Draft' },
  ]

  const items = itemSeed.map((s) => ({
    id: s.id,
    referenceCode: s.ref,
    itemCode: s.code,
    customerId: s.customerId,
    branchId: s.branchId,
    category: s.category,
    description: s.description,
    grossWeightLabel: s.weight,
    condition: s.condition,
    enteredValuationNote: s.note,
    enteredReferenceValue: s.val,
    photos: [
      {
        id: `PH-${s.id}`,
        label: `${s.category} demo visual`,
        dataUrl: generateFictionalItemArt(s.category, s.code),
        addedAt: isoTs(s.date),
      },
    ],
    intakeDate: isoDate(s.date),
    status: s.status,
    archived: false,
    createdBy: 'Karthik N. (Demo)',
    createdAt: isoTs(s.date),
    updatedAt: isoTs(Math.min(0, s.date + 1)),
  }))

  const pledges: PawnDeskState['pledges'] = [
    { id: 'PLN-01', loanRecordId: 'LD-CHN-2026-001', itemId: 'ITM-01', customerId: 'CUS-01', branchId: 'BR-CHN-01', approvedPrincipal: 90000, enteredRatePct: 1.5, rateUnit: 'monthly_pct', tenureMonths: 6, startDate: isoDate(-80), dueDate: isoDate(100), manualFeeRuleAmount: 450, manualFeeRuleLabel: 'Standard Packet Handling (Demo)', agreementReference: 'AGR-DEMO-001 (Fictional)', reviewerId: 'USR-05', reviewNote: 'Terms reviewed against counter note.', reviewedAt: isoTs(-79), status: 'Active', currentVersion: 2, createdBy: 'Karthik N. (Demo)', createdAt: isoTs(-80), updatedAt: isoTs(-20), archived: false },
    { id: 'PLN-02', loanRecordId: 'LD-CHN-2026-002', itemId: 'ITM-02', customerId: 'CUS-02', branchId: 'BR-CHN-01', approvedPrincipal: 120000, enteredRatePct: 1.25, rateUnit: 'monthly_pct', tenureMonths: 3, startDate: isoDate(-65), dueDate: isoDate(10), manualFeeRuleAmount: 500, manualFeeRuleLabel: 'Standard Packet Handling (Demo)', agreementReference: 'AGR-DEMO-002 (Fictional)', reviewerId: 'USR-05', reviewNote: 'Approved for vault custody.', reviewedAt: isoTs(-64), status: 'Due Soon', currentVersion: 1, createdBy: 'Karthik N. (Demo)', createdAt: isoTs(-65), updatedAt: isoTs(-10), archived: false },
    { id: 'PLN-03', loanRecordId: 'LD-CHN-2026-003', itemId: 'ITM-03', customerId: 'CUS-03', branchId: 'BR-CHN-01', approvedPrincipal: 42000, enteredRatePct: 15, rateUnit: 'annual_pct', tenureMonths: 6, startDate: isoDate(-50), dueDate: isoDate(130), manualFeeRuleAmount: 300, manualFeeRuleLabel: 'Counter Tagging Fee (Demo)', agreementReference: 'AGR-DEMO-003 (Fictional)', reviewerId: 'USR-05', reviewNote: 'Entered annual rate verified.', reviewedAt: isoTs(-49), status: 'Active', currentVersion: 1, createdBy: 'Karthik N. (Demo)', createdAt: isoTs(-50), updatedAt: isoTs(-49), archived: false },
    { id: 'PLN-04', loanRecordId: 'LD-MDU-2026-004', itemId: 'ITM-04', customerId: 'CUS-04', branchId: 'BR-MDU-02', approvedPrincipal: 65000, enteredRatePct: 1.4, rateUnit: 'monthly_pct', tenureMonths: 3, startDate: isoDate(-58), dueDate: isoDate(7), manualFeeRuleAmount: 350, manualFeeRuleLabel: 'Standard Packet Handling (Demo)', agreementReference: 'AGR-DEMO-004 (Fictional)', reviewerId: 'USR-05', reviewNote: 'Madurai desk review complete.', reviewedAt: isoTs(-57), status: 'Due Soon', currentVersion: 1, createdBy: 'Meenakshi V. (Demo)', createdAt: isoTs(-58), updatedAt: isoTs(-6), archived: false },
    { id: 'PLN-05', loanRecordId: 'LD-MDU-2026-005', itemId: 'ITM-05', customerId: 'CUS-05', branchId: 'BR-MDU-02', approvedPrincipal: 48000, enteredRatePct: 1.5, rateUnit: 'monthly_pct', tenureMonths: 3, startDate: isoDate(-115), dueDate: isoDate(-25), manualFeeRuleAmount: 350, manualFeeRuleLabel: 'Standard Packet Handling (Demo)', agreementReference: 'AGR-DEMO-005 (Fictional)', reviewerId: 'USR-05', reviewNote: 'Marked overdue for demo reminder review.', reviewedAt: isoTs(-114), status: 'Overdue', currentVersion: 1, createdBy: 'Meenakshi V. (Demo)', createdAt: isoTs(-115), updatedAt: isoTs(-2), archived: false },
    { id: 'PLN-06', loanRecordId: 'LD-CBE-2026-006', itemId: 'ITM-06', customerId: 'CUS-06', branchId: 'BR-CBE-03', approvedPrincipal: 45000, enteredRatePct: 1.25, rateUnit: 'monthly_pct', tenureMonths: 3, startDate: isoDate(-102), dueDate: isoDate(-12), manualFeeRuleAmount: 300, manualFeeRuleLabel: 'Counter Tagging Fee (Demo)', agreementReference: 'AGR-DEMO-006 (Fictional)', reviewerId: 'USR-05', reviewNote: 'Closed after full redemption settlement.', reviewedAt: isoTs(-101), status: 'Closed', currentVersion: 1, createdBy: 'Meenakshi V. (Demo)', createdAt: isoTs(-102), updatedAt: isoTs(-12), archived: false },
    { id: 'PLN-07', loanRecordId: 'LD-CBE-2026-007', itemId: 'ITM-07', customerId: 'CUS-07', branchId: 'BR-CBE-03', approvedPrincipal: 110000, enteredRatePct: 1.35, rateUnit: 'monthly_pct', tenureMonths: 6, startDate: isoDate(-44), dueDate: isoDate(136), manualFeeRuleAmount: 500, manualFeeRuleLabel: 'Vault Seal Fee (Demo)', agreementReference: 'AGR-DEMO-007 (Fictional)', reviewerId: 'USR-05', reviewNote: 'Placed on custody inspection hold.', reviewedAt: isoTs(-43), status: 'On Hold', currentVersion: 1, createdBy: 'Meenakshi V. (Demo)', createdAt: isoTs(-44), updatedAt: isoTs(-3), archived: false },
    { id: 'PLN-08', loanRecordId: 'LD-CHN-2026-008', itemId: 'ITM-08', customerId: 'CUS-08', branchId: 'BR-CHN-01', approvedPrincipal: 30000, enteredRatePct: 4.5, rateUnit: 'flat_period_pct', tenureMonths: 3, startDate: isoDate(-9), dueDate: isoDate(81), manualFeeRuleAmount: 250, manualFeeRuleLabel: 'Special Storage Tag (Demo)', agreementReference: 'AGR-DEMO-008 (Fictional)', reviewerId: 'USR-05', reviewNote: '', status: 'Pending Review', currentVersion: 1, createdBy: 'Karthik N. (Demo)', createdAt: isoTs(-9), updatedAt: isoTs(-1), archived: false },
    { id: 'PLN-09', loanRecordId: 'LD-CBE-2026-009', itemId: 'ITM-09', customerId: 'CUS-09', branchId: 'BR-CBE-03', approvedPrincipal: 72000, enteredRatePct: 1.2, rateUnit: 'monthly_pct', tenureMonths: 6, startDate: isoDate(-36), dueDate: isoDate(144), manualFeeRuleAmount: 400, manualFeeRuleLabel: 'Vault Seal Fee (Demo)', agreementReference: 'AGR-DEMO-009 (Fictional)', reviewerId: 'USR-05', reviewNote: 'Verified sealed packet count.', reviewedAt: isoTs(-35), status: 'Redemption Pending', currentVersion: 1, createdBy: 'Meenakshi V. (Demo)', createdAt: isoTs(-36), updatedAt: isoTs(-1), archived: false },
    { id: 'PLN-10', loanRecordId: 'LD-MDU-2026-010', itemId: 'ITM-10', customerId: 'CUS-10', branchId: 'BR-MDU-02', approvedPrincipal: 36000, enteredRatePct: 1.5, rateUnit: 'monthly_pct', tenureMonths: 3, startDate: isoDate(-24), dueDate: isoDate(66), manualFeeRuleAmount: 300, manualFeeRuleLabel: 'Counter Tagging Fee (Demo)', agreementReference: 'AGR-DEMO-010 (Fictional)', reviewerId: 'USR-05', reviewNote: 'Active pending renewal approval.', reviewedAt: isoTs(-23), status: 'Renewal Pending', currentVersion: 1, createdBy: 'Meenakshi V. (Demo)', createdAt: isoTs(-24), updatedAt: isoTs(-1), archived: false },
  ]

  const custody: PawnDeskState['custody'] = [
    { id: 'CST-01', referenceCode: 'CUS-LOG-001', itemId: 'ITM-01', loanId: 'PLN-01', branchId: 'BR-CHN-01', uniqueTag: 'TAG-CHN-A01', storageLocationLabel: 'Vault A · Shelf 1 · Box 01', status: 'In Vault', holdTransferRecord: 'None', custodyDate: isoDate(-79), reviewerId: 'USR-04', movements: [{ id: 'MV-01', date: isoDate(-79), action: 'Check-In', fromLocation: 'Intake Counter 1', toLocation: 'Vault A · Shelf 1 · Box 01', actor: 'Senthil P. (Demo)', reviewerId: 'USR-05', note: 'Sealed pouch tagged and logged.' }], archived: false, createdAt: isoTs(-79), updatedAt: isoTs(-79) },
    { id: 'CST-02', referenceCode: 'CUS-LOG-002', itemId: 'ITM-02', loanId: 'PLN-02', branchId: 'BR-CHN-01', uniqueTag: 'TAG-CHN-A02', storageLocationLabel: 'Vault A · Shelf 1 · Box 02', status: 'In Vault', holdTransferRecord: 'None', custodyDate: isoDate(-64), reviewerId: 'USR-04', movements: [{ id: 'MV-02', date: isoDate(-64), action: 'Check-In', fromLocation: 'Intake Counter 2', toLocation: 'Vault A · Shelf 1 · Box 02', actor: 'Senthil P. (Demo)', note: 'Cloth box sealed.' }], archived: false, createdAt: isoTs(-64), updatedAt: isoTs(-64) },
    { id: 'CST-03', referenceCode: 'CUS-LOG-003', itemId: 'ITM-03', loanId: 'PLN-03', branchId: 'BR-CHN-01', uniqueTag: 'TAG-CHN-B01', storageLocationLabel: 'Vault B · Drawer 2 · Slot 01', status: 'In Vault', holdTransferRecord: 'Moved from Box 08 during re-indexing', custodyDate: isoDate(-49), reviewerId: 'USR-04', movements: [{ id: 'MV-03A', date: isoDate(-49), action: 'Check-In', fromLocation: 'Intake Counter 1', toLocation: 'Vault A · Shelf 2 · Box 08', actor: 'Senthil P. (Demo)', note: 'Initial check-in.' }, { id: 'MV-03B', date: isoDate(-22), action: 'Location Move', fromLocation: 'Vault A · Shelf 2 · Box 08', toLocation: 'Vault B · Drawer 2 · Slot 01', actor: 'Senthil P. (Demo)', note: 'Dedicated watch tray.' }], archived: false, createdAt: isoTs(-49), updatedAt: isoTs(-22) },
    { id: 'CST-04', referenceCode: 'CUS-LOG-004', itemId: 'ITM-04', loanId: 'PLN-04', branchId: 'BR-MDU-02', uniqueTag: 'TAG-MDU-A01', storageLocationLabel: 'Vault M1 · Shelf 1 · Box 04', status: 'In Vault', holdTransferRecord: 'None', custodyDate: isoDate(-57), reviewerId: 'USR-04', movements: [{ id: 'MV-04', date: isoDate(-57), action: 'Check-In', fromLocation: 'Madurai Counter', toLocation: 'Vault M1 · Shelf 1 · Box 04', actor: 'Senthil P. (Demo)', note: 'Verified seal intact.' }], archived: false, createdAt: isoTs(-57), updatedAt: isoTs(-57) },
    { id: 'CST-05', referenceCode: 'CUS-LOG-005', itemId: 'ITM-05', loanId: 'PLN-05', branchId: 'BR-MDU-02', uniqueTag: 'TAG-MDU-C02', storageLocationLabel: 'Vault M2 · Rack 3 · Shelf 02', status: 'In Vault', holdTransferRecord: 'Overdue follow-up flag', custodyDate: isoDate(-114), reviewerId: 'USR-05', movements: [{ id: 'MV-05', date: isoDate(-114), action: 'Check-In', fromLocation: 'Madurai Counter', toLocation: 'Vault M2 · Rack 3 · Shelf 02', actor: 'Senthil P. (Demo)', note: 'Large silver crate.' }], archived: false, createdAt: isoTs(-114), updatedAt: isoTs(-10) },
    { id: 'CST-06', referenceCode: 'CUS-LOG-006', itemId: 'ITM-06', loanId: 'PLN-06', branchId: 'BR-CBE-03', uniqueTag: 'TAG-CBE-A01', storageLocationLabel: 'Vault C1 · Shelf 1 · Box 01', status: 'Released', holdTransferRecord: 'Released on redemption RDM-2026-001', custodyDate: isoDate(-101), reviewerId: 'USR-05', movements: [{ id: 'MV-06A', date: isoDate(-101), action: 'Check-In', fromLocation: 'Coimbatore Counter', toLocation: 'Vault C1 · Shelf 1 · Box 01', actor: 'Senthil P. (Demo)', note: 'Initial check-in.' }, { id: 'MV-06B', date: isoDate(-12), action: 'Release Handover', fromLocation: 'Vault C1 · Shelf 1 · Box 01', toLocation: 'Released to Customer Alias', actor: 'Senthil P. (Demo)', reviewerId: 'USR-05', note: 'Released after local review approval.' }], archived: false, createdAt: isoTs(-101), updatedAt: isoTs(-12) },
    { id: 'CST-07', referenceCode: 'CUS-LOG-007', itemId: 'ITM-07', loanId: 'PLN-07', branchId: 'BR-CBE-03', uniqueTag: 'TAG-CBE-H01', storageLocationLabel: 'Vault C1 · Hold Locker 02', status: 'On Hold', holdTransferRecord: 'Hold placed for periodic seal verification', custodyDate: isoDate(-43), reviewerId: 'USR-05', movements: [{ id: 'MV-07A', date: isoDate(-43), action: 'Check-In', fromLocation: 'Coimbatore Counter', toLocation: 'Vault C1 · Shelf 2 · Box 03', actor: 'Senthil P. (Demo)', note: 'Sealed coin blister.' }, { id: 'MV-07B', date: isoDate(-3), action: 'Hold Placed', fromLocation: 'Vault C1 · Shelf 2 · Box 03', toLocation: 'Vault C1 · Hold Locker 02', actor: 'Lakshmi D. (Demo)', reviewerId: 'USR-05', note: 'Routine dual-check hold.' }], archived: false, createdAt: isoTs(-43), updatedAt: isoTs(-3) },
    { id: 'CST-08', referenceCode: 'CUS-LOG-008', itemId: 'ITM-09', loanId: 'PLN-09', branchId: 'BR-CBE-03', uniqueTag: 'TAG-CBE-A04', storageLocationLabel: 'Vault C1 · Shelf 2 · Box 04', status: 'Inspection Review', holdTransferRecord: 'Awaiting release approval', custodyDate: isoDate(-35), reviewerId: 'USR-04', movements: [{ id: 'MV-08', date: isoDate(-35), action: 'Check-In', fromLocation: 'Coimbatore Counter', toLocation: 'Vault C1 · Shelf 2 · Box 04', actor: 'Senthil P. (Demo)', note: 'Stored coin pouch.' }], archived: false, createdAt: isoTs(-35), updatedAt: isoTs(-1) },
    { id: 'CST-09', referenceCode: 'CUS-LOG-009', itemId: 'ITM-10', loanId: 'PLN-10', branchId: 'BR-MDU-02', uniqueTag: 'TAG-MDU-B03', storageLocationLabel: 'Vault M2 · Rack 1 · Shelf 03', status: 'In Vault', holdTransferRecord: 'None', custodyDate: isoDate(-23), reviewerId: 'USR-04', movements: [{ id: 'MV-09', date: isoDate(-23), action: 'Check-In', fromLocation: 'Madurai Counter', toLocation: 'Vault M2 · Rack 1 · Shelf 03', actor: 'Senthil P. (Demo)', note: 'Wrapped tray set.' }], archived: false, createdAt: isoTs(-23), updatedAt: isoTs(-23) },
  ]

  const rn1Break = calculateRenewalBreakdown({
    principalBase: 90000,
    ratePct: 1.5,
    rateUnit: 'monthly_pct',
    periodMonths: 3,
    manualFeeComponent: 200,
    discountAmount: 0,
    recordedPayment: 4250,
  })
  const rn2Break = calculateRenewalBreakdown({
    principalBase: 36000,
    ratePct: 1.5,
    rateUnit: 'monthly_pct',
    periodMonths: 3,
    manualFeeComponent: 150,
    discountAmount: 100,
    recordedPayment: 1670,
  })

  const renewals: PawnDeskState['renewals'] = [
    {
      id: 'RNW-01',
      referenceCode: 'RNW-2026-001',
      loanId: 'PLN-01',
      branchId: 'BR-CHN-01',
      renewalDate: isoDate(-20),
      previousDueDate: isoDate(10),
      revisedDueDate: isoDate(100),
      revisedTermMonths: 3,
      revisedRatePct: 1.5,
      recordedPayment: 4250,
      manualFeeComponent: 200,
      discountAmount: 0,
      calculationBreakdown: rn1Break,
      versionNumber: 2,
      note: 'Recorded term extension memo — demo payment logged.',
      approvalStatus: 'Posted',
      reviewerId: 'USR-05',
      reviewNote: 'Verified arithmetic against entered terms.',
      reviewedAt: isoTs(-19),
      createdBy: 'Karthik N. (Demo)',
      createdAt: isoTs(-20),
      updatedAt: isoTs(-19),
    },
    {
      id: 'RNW-02',
      referenceCode: 'RNW-2026-002',
      loanId: 'PLN-10',
      branchId: 'BR-MDU-02',
      renewalDate: isoDate(-2),
      previousDueDate: isoDate(66),
      revisedDueDate: isoDate(156),
      revisedTermMonths: 3,
      revisedRatePct: 1.5,
      recordedPayment: 1670,
      manualFeeComponent: 150,
      discountAmount: 100,
      calculationBreakdown: rn2Break,
      versionNumber: 2,
      note: 'Requested 3-month extension awaiting reviewer approval.',
      approvalStatus: 'Pending Approval',
      createdBy: 'Karthik N. (Demo)',
      createdAt: isoTs(-2),
      updatedAt: isoTs(-2),
    },
  ]

  const tax1 = calculateTaxBreakdown(46987.5, 0)
  const tax2 = calculateTaxBreakdown(77584, 0)

  const redemptions: PawnDeskState['redemptions'] = [
    {
      id: 'RDM-01',
      referenceCode: 'RDM-2026-001',
      loanId: 'PLN-06',
      itemId: 'ITM-06',
      branchId: 'BR-CBE-03',
      requestedAction: 'Full Redemption',
      requestedDate: isoDate(-13),
      enteredSettlementAmount: tax1.base,
      taxLabel: 'Demo Service Tax (0% configurable)',
      taxRatePct: 0,
      taxAmount: tax1.taxAmount,
      totalWithTax: tax1.totalWithTax,
      recordedReceiptRef: 'RCP-CBE-2026-001',
      reviewerId: 'USR-05',
      reviewNote: 'Local review approved; seal checked before release.',
      reviewedAt: isoTs(-12),
      releasedAt: isoTs(-12),
      status: 'Released & Closed',
      handoverNote: 'Fictional handover completed in presence of custodian.',
      createdBy: 'Aravind B. (Demo)',
      createdAt: isoTs(-13),
      updatedAt: isoTs(-12),
    },
    {
      id: 'RDM-02',
      referenceCode: 'RDM-2026-002',
      loanId: 'PLN-09',
      itemId: 'ITM-09',
      branchId: 'BR-CBE-03',
      requestedAction: 'Full Redemption',
      requestedDate: isoDate(-1),
      enteredSettlementAmount: tax2.base,
      taxLabel: 'Demo Service Tax (0% configurable)',
      taxRatePct: 0,
      taxAmount: tax2.taxAmount,
      totalWithTax: tax2.totalWithTax,
      recordedReceiptRef: 'RCP-CBE-2026-002',
      reviewerId: 'USR-05',
      reviewNote: '',
      status: 'Pending Review',
      handoverNote: 'Awaiting authorised reviewer sign-off prior to release.',
      createdBy: 'Karthik N. (Demo)',
      createdAt: isoTs(-1),
      updatedAt: isoTs(-1),
    },
  ]

  // Build coherent ledger entries linked to pledges, renewals, and redemptions
  const ledger: PawnDeskState['ledger'] = []
  let seq = 1
  for (const p of pledges) {
    if (p.status === 'Pending Review' || p.status === 'Draft' || p.status === 'Rejected') continue
    const charge = calculateTermCharge(p.approvedPrincipal, p.enteredRatePct, p.rateUnit, p.tenureMonths)
    ledger.push({
      id: `LDG-${String(seq).padStart(3, '0')}`,
      referenceCode: `JRN-2026-${String(seq).padStart(3, '0')}`,
      loanId: p.id,
      branchId: p.branchId,
      transactionType: 'Disbursement Memo',
      direction: 'Debit',
      amount: p.approvedPrincipal,
      taxAmount: 0,
      postingState: 'Posted',
      outstandingEstimate: p.approvedPrincipal + charge + p.manualFeeRuleAmount,
      custodyStatusSnapshot: p.id === 'PLN-06' ? 'Released' : p.id === 'PLN-07' ? 'On Hold' : 'In Vault',
      entryDate: p.startDate,
      periodLabel: p.startDate.slice(0, 7),
      sourceModule: 'Pledge',
      sourceRecordId: p.id,
      description: `Fictional disbursement memo for ${p.loanRecordId}`,
      createdBy: 'Aravind B. (Demo)',
      createdAt: p.createdAt,
    })
    seq += 1
  }

  ledger.push({
    id: `LDG-${String(seq).padStart(3, '0')}`,
    referenceCode: `JRN-2026-${String(seq).padStart(3, '0')}`,
    loanId: 'PLN-01',
    branchId: 'BR-CHN-01',
    transactionType: 'Renewal Payment',
    direction: 'Credit',
    amount: 4250,
    taxAmount: 0,
    postingState: 'Posted',
    outstandingEstimate: 94300,
    custodyStatusSnapshot: 'In Vault',
    entryDate: isoDate(-20),
    periodLabel: isoDate(-20).slice(0, 7),
    sourceModule: 'Renewal',
    sourceRecordId: 'RNW-01',
    description: 'Demo renewal payment recorded for LD-CHN-2026-001 (RNW-2026-001)',
    createdBy: 'Aravind B. (Demo)',
    createdAt: isoTs(-19),
  })
  seq += 1

  ledger.push({
    id: `LDG-${String(seq).padStart(3, '0')}`,
    referenceCode: `JRN-2026-${String(seq).padStart(3, '0')}`,
    loanId: 'PLN-06',
    branchId: 'BR-CBE-03',
    transactionType: 'Redemption Settlement',
    direction: 'Credit',
    amount: 46987.5,
    taxAmount: 0,
    postingState: 'Posted',
    outstandingEstimate: 0,
    custodyStatusSnapshot: 'Released',
    entryDate: isoDate(-12),
    periodLabel: isoDate(-12).slice(0, 7),
    sourceModule: 'Redemption',
    sourceRecordId: 'RDM-01',
    description: 'Redemption settlement posted for LD-CBE-2026-006 (RCP-CBE-2026-001)',
    createdBy: 'Aravind B. (Demo)',
    createdAt: isoTs(-12),
  })
  seq += 1

  ledger.push({
    id: `LDG-${String(seq).padStart(3, '0')}`,
    referenceCode: `JRN-2026-${String(seq).padStart(3, '0')}`,
    loanId: 'PLN-02',
    branchId: 'BR-CHN-01',
    transactionType: 'Fee Charge',
    direction: 'Debit',
    amount: 500,
    taxAmount: 0,
    postingState: 'Posted',
    outstandingEstimate: 125500,
    custodyStatusSnapshot: 'In Vault',
    entryDate: isoDate(-64),
    periodLabel: isoDate(-64).slice(0, 7),
    sourceModule: 'Manual',
    description: 'Manual packet handling demo fee memo for LD-CHN-2026-002',
    createdBy: 'Aravind B. (Demo)',
    createdAt: isoTs(-64),
  })

  const auditLog: PawnDeskState['auditLog'] = [
    { id: 'AUD-01', timestamp: isoTs(-12, 16), actor: 'Lakshmi D. (Demo)', role: 'reviewer_demo', branchId: 'BR-CBE-03', module: 'redemptions', action: 'Released & Closed', entityType: 'RedemptionRecord', entityId: 'RDM-01', referenceCode: 'RDM-2026-001', summary: 'Approved release and closed pledge LD-CBE-2026-006 after seal check.' },
    { id: 'AUD-02', timestamp: isoTs(-19, 14), actor: 'Lakshmi D. (Demo)', role: 'reviewer_demo', branchId: 'BR-CHN-01', module: 'renewals', action: 'Posted Renewal', entityType: 'RenewalRecord', entityId: 'RNW-01', referenceCode: 'RNW-2026-001', summary: 'Posted renewal version 2 for LD-CHN-2026-001 with demo payment ₹4,250.' },
    { id: 'AUD-03', timestamp: isoTs(-3, 11), actor: 'Lakshmi D. (Demo)', role: 'reviewer_demo', branchId: 'BR-CBE-03', module: 'custody', action: 'Hold Placed', entityType: 'CustodyRecord', entityId: 'CST-07', referenceCode: 'TAG-CBE-H01', summary: 'Moved coin blister packet to Hold Locker 02 for periodic review.' },
    { id: 'AUD-04', timestamp: isoTs(-2, 15), actor: 'Karthik N. (Demo)', role: 'counter_clerk', branchId: 'BR-MDU-02', module: 'renewals', action: 'Submitted Renewal', entityType: 'RenewalRecord', entityId: 'RNW-02', referenceCode: 'RNW-2026-002', summary: 'Submitted 3-month renewal request for LD-MDU-2026-010.' },
    { id: 'AUD-05', timestamp: isoTs(-1, 10), actor: 'Karthik N. (Demo)', role: 'counter_clerk', branchId: 'BR-CBE-03', module: 'redemptions', action: 'Requested Redemption', entityType: 'RedemptionRecord', entityId: 'RDM-02', referenceCode: 'RDM-2026-002', summary: 'Submitted redemption review request for LD-CBE-2026-009.' },
  ]

  const communications: PawnDeskState['communications'] = [
    {
      id: 'COM-01',
      branchId: 'BR-MDU-02',
      recipientAlias: 'N. Ramesh Kumar (Fictional)',
      channel: 'WhatsApp Demo',
      eventType: 'Renewal Due',
      relatedRef: 'LD-MDU-2026-005',
      messageBody: 'DEMO NOTICE (NOT SENT): Dear N. Ramesh Kumar (Fictional), fictional pledge record LD-MDU-2026-005 passed its recorded demo due date. Please contact the West Masi Counter for a local review.',
      status: 'Draft',
      createdAt: isoTs(-2),
      updatedAt: isoTs(-2),
    },
    {
      id: 'COM-02',
      branchId: 'BR-CHN-01',
      recipientAlias: 'K. Kavitha (Fictional)',
      channel: 'WhatsApp Demo',
      eventType: 'Renewal Due',
      relatedRef: 'LD-CHN-2026-002',
      messageBody: 'DEMO NOTICE (NOT SENT): Dear K. Kavitha (Fictional), your fictional loan record LD-CHN-2026-002 has an upcoming due date in 10 days. — T. Nagar Heritage Desk.',
      status: 'Simulated Sent',
      createdAt: isoTs(-1),
      updatedAt: isoTs(-1),
    },
    {
      id: 'COM-03',
      branchId: 'BR-CBE-03',
      recipientAlias: 'P. Anitha (Fictional)',
      channel: 'Receipt Copy',
      eventType: 'Closed',
      relatedRef: 'RDM-2026-001',
      messageBody: 'DEMO RECEIPT MEMO (NOT SENT): Redemption RDM-2026-001 for LD-CBE-2026-006 is marked Released & Closed. Demo receipt ref: RCP-CBE-2026-001.',
      status: 'Simulated Sent',
      createdAt: isoTs(-12),
      updatedAt: isoTs(-12),
    },
  ]

  const notifications: PawnDeskState['notifications'] = [
    { id: 'NTF-01', branchId: 'BR-MDU-02', severity: 'alert', title: 'Overdue Demo Pledge', message: 'LD-MDU-2026-005 (West Masi Counter) is 25 days past its recorded due date.', linkTo: '/pledges/PLN-05', read: false, createdAt: isoTs(-1, 9) },
    { id: 'NTF-02', branchId: 'BR-CHN-01', severity: 'warning', title: 'Pledge Awaiting Review', message: 'LD-CHN-2026-008 is waiting for authorised reviewer sign-off.', linkTo: '/approvals', read: false, createdAt: isoTs(-1, 11) },
    { id: 'NTF-03', branchId: 'BR-CBE-03', severity: 'info', title: 'Redemption Pending Release', message: 'RDM-2026-002 for LD-CBE-2026-009 requires documented review before release.', linkTo: '/redemptions', read: false, createdAt: isoTs(-1, 14) },
    { id: 'NTF-04', branchId: 'BR-CBE-03', severity: 'warning', title: 'Custody Item On Hold', message: 'TAG-CBE-H01 is inside Vault C1 · Hold Locker 02 for inspection.', linkTo: '/custody', read: true, createdAt: isoTs(-3, 12) },
  ]

  return {
    schemaVersion: SCHEMA_VERSION,
    lastSavedAt: new Date().toISOString(),
    activeRole: 'business_admin',
    activeBranchId: 'ALL',
    branches,
    users,
    customers,
    items,
    pledges,
    custody,
    renewals,
    redemptions,
    ledger,
    auditLog,
    communications,
    notifications,
    settings: {
      companyName: 'Legendary One Heritage PawnDesk (Demo)',
      productName: 'LEO PawnDesk',
      tagline: 'Where Innovation Meets Excellence',
      websiteUrl: 'https://www.legendaryone.in',
      logoUrl: '/logo.png',
      gstinDemoPlaceholder: '33XXXXX0000X1Z5 (DEMO PLACEHOLDER)',
      defaultTaxLabel: 'Demo Service Tax (Configurable)',
      defaultTaxRatePct: 0,
      receiptFooterNote: 'Synthetic demo document generated locally in browser. Not a valid tax invoice, banking receipt, or legal pledge contract.',
      currencyCode: 'INR',
      currencySymbol: '₹',
      dateFormat: 'dd MMM yyyy',
      theme: 'light',
      defaultBranchId: 'ALL',
      dueSoonDays: 14,
      maxSingleLoanDemoCap: 2500000,
      prefixes: {
        item: 'INT-2026',
        loan: 'LD-2026',
        custody: 'TAG',
        renewal: 'RNW-2026',
        redemption: 'RDM-2026',
        ledger: 'JRN-2026',
        receipt: 'RCP-2026',
      },
      categories: [
        'Gold Ornament',
        'Silver Article',
        'Timepiece',
        'Heirloom Coin',
        'Musical Instrument',
        'Other Lawful Item',
      ],
      vaultLocations: [
        'Vault A · Shelf 1 · Box 01',
        'Vault A · Shelf 1 · Box 02',
        'Vault A · Shelf 2 · Box 03',
        'Vault B · Drawer 2 · Slot 01',
        'Vault M1 · Shelf 1 · Box 04',
        'Vault M2 · Rack 1 · Shelf 03',
        'Vault M2 · Rack 3 · Shelf 02',
        'Vault C1 · Shelf 1 · Box 01',
        'Vault C1 · Shelf 2 · Box 04',
        'Vault C1 · Hold Locker 02',
      ],
      workingHoursLabel: 'Mon–Sat · 09:30 to 19:00 IST (Demo Schedule)',
      defaultFeeRuleAmount: 350,
      defaultFeeRuleLabel: 'Standard Packet Handling (Demo)',
      notificationTemplates: {
        'Intake Recorded': 'DEMO NOTICE (NOT SENT): Dear {{alias}}, item {{ref}} has been recorded locally at {{branch}}. No external verification performed.',
        'Pledge Approved': 'DEMO NOTICE (NOT SENT): Dear {{alias}}, fictional pledge record {{ref}} has been reviewed and approved at {{branch}}.',
        'Renewal Due': 'DEMO NOTICE (NOT SENT): Dear {{alias}}, fictional pledge record {{ref}} has an upcoming/overdue date at {{branch}}. Please review at counter.',
        'Custody Hold': 'DEMO NOTICE (NOT SENT): Dear {{alias}}, item tag {{ref}} is placed on routine local custody review hold at {{branch}}.',
        'Redemption Ready': 'DEMO NOTICE (NOT SENT): Dear {{alias}}, redemption request {{ref}} is awaiting final handover review at {{branch}}.',
        'Closed': 'DEMO NOTICE (NOT SENT): Dear {{alias}}, pledge record {{ref}} is marked Released & Closed. Demo receipt stored locally.',
      },
    },
  }
}
