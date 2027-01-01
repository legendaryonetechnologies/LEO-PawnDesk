import { addMonths, differenceInCalendarDays, isBefore, parseISO, startOfDay } from 'date-fns'
import type {
  LedgerEntry,
  PledgeLoan,
  RateUnit,
  RenewalCalculationBreakdown,
} from './types'

/**
 * Currency-safe rounding to 2 decimal places.
 */
export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round((value + Number.EPSILON) * 100) / 100
}

/**
 * Format INR (or user-configured currency symbol) consistently.
 */
export function formatCurrency(amount: number, symbol = '₹'): string {
  const safe = roundMoney(amount)
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Math.abs(safe))
  return `${safe < 0 ? '-' : ''}${symbol}${formatted}`
}

/**
 * Compute transparent user-entered charge component from supplied terms.
 * This is purely arithmetic based on human-entered inputs — NOT a rate recommendation.
 */
export function calculateTermCharge(
  principal: number,
  ratePct: number,
  rateUnit: RateUnit,
  tenureMonths: number,
): number {
  const p = Math.max(0, Number(principal) || 0)
  const r = Math.max(0, Number(ratePct) || 0)
  const m = Math.max(0, Number(tenureMonths) || 0)

  let charge = 0
  if (rateUnit === 'monthly_pct') {
    charge = p * (r / 100) * m
  } else if (rateUnit === 'annual_pct') {
    charge = p * (r / 100) * (m / 12)
  } else {
    // flat_period_pct
    charge = p * (r / 100)
  }
  return roundMoney(charge)
}

export function calculateRenewalBreakdown(params: {
  principalBase: number
  ratePct: number
  rateUnit: RateUnit
  periodMonths: number
  manualFeeComponent: number
  discountAmount: number
  recordedPayment: number
}): RenewalCalculationBreakdown {
  const principalBase = roundMoney(Math.max(0, params.principalBase))
  const computedChargeComponent = calculateTermCharge(
    principalBase,
    params.ratePct,
    params.rateUnit,
    params.periodMonths,
  )
  const manualFeeComponent = roundMoney(Math.max(0, params.manualFeeComponent))
  const discountAmount = roundMoney(Math.max(0, params.discountAmount))
  const totalComputedDue = roundMoney(
    Math.max(0, principalBase + computedChargeComponent + manualFeeComponent - discountAmount),
  )
  const recordedPayment = roundMoney(Math.max(0, params.recordedPayment))
  const remainingBalanceAfter = roundMoney(Math.max(0, totalComputedDue - recordedPayment))

  return {
    principalBase,
    ratePctApplied: params.ratePct,
    rateUnit: params.rateUnit,
    periodMonths: params.periodMonths,
    computedChargeComponent,
    manualFeeComponent,
    discountAmount,
    totalComputedDue,
    recordedPayment,
    remainingBalanceAfter,
  }
}

export function calculateTaxBreakdown(amount: number, taxRatePct: number) {
  const base = roundMoney(Math.max(0, amount))
  const rate = Math.max(0, Math.min(100, Number(taxRatePct) || 0))
  const taxAmount = roundMoney(base * (rate / 100))
  const totalWithTax = roundMoney(base + taxAmount)
  return { base, rate, taxAmount, totalWithTax }
}

export function computeDueDate(startDateIso: string, tenureMonths: number): string {
  const parsed = parseISO(startDateIso)
  if (Number.isNaN(parsed.getTime())) {
    return startDateIso
  }
  const d = addMonths(parsed, Math.max(1, Math.round(tenureMonths)))
  return d.toISOString().slice(0, 10)
}

export function getDaysUntilDue(dueDateIso: string, refDate: Date = new Date()): number {
  const due = startOfDay(parseISO(dueDateIso))
  if (Number.isNaN(due.getTime())) return 0
  return differenceInCalendarDays(due, startOfDay(refDate))
}

export function isLoanOverdue(loan: PledgeLoan, refDate: Date = new Date()): boolean {
  if (loan.archived) return false
  if (['Closed', 'Rejected', 'Cancelled', 'Draft'].includes(loan.status)) return false
  const due = startOfDay(parseISO(loan.dueDate))
  if (Number.isNaN(due.getTime())) return false
  return isBefore(due, startOfDay(refDate))
}

export function isLoanDueSoon(
  loan: PledgeLoan,
  dueSoonDays = 14,
  refDate: Date = new Date(),
): boolean {
  if (loan.archived) return false
  if (['Closed', 'Rejected', 'Cancelled', 'Draft'].includes(loan.status)) return false
  const days = getDaysUntilDue(loan.dueDate, refDate)
  return days >= 0 && days <= dueSoonDays
}

export function computeLoanEstimatedOutstanding(
  loan: PledgeLoan,
  ledgerEntries: LedgerEntry[],
): number {
  if (['Closed', 'Rejected', 'Cancelled'].includes(loan.status)) return 0
  const termCharge = calculateTermCharge(
    loan.approvedPrincipal,
    loan.enteredRatePct,
    loan.rateUnit,
    loan.tenureMonths,
  )
  const expectedTotal = loan.approvedPrincipal + termCharge + loan.manualFeeRuleAmount

  // Credits recorded against this loan (excluding reversed entries)
  const loanEntries = ledgerEntries.filter(
    (e) => e.loanId === loan.id && e.postingState === 'Posted',
  )
  const credits = loanEntries
    .filter((e) => e.direction === 'Credit' && e.transactionType !== 'Reversal')
    .reduce((sum, e) => sum + e.amount, 0)

  // Adjustments/debits beyond initial disbursement
  const extraDebits = loanEntries
    .filter(
      (e) =>
        e.direction === 'Debit' &&
        e.transactionType !== 'Disbursement Memo' &&
        e.transactionType !== 'Reversal',
    )
    .reduce((sum, e) => sum + e.amount, 0)

  return roundMoney(Math.max(0, expectedTotal + extraDebits - credits))
}

export function formatRateUnitLabel(unit: RateUnit): string {
  switch (unit) {
    case 'monthly_pct':
      return '% / mo'
    case 'annual_pct':
      return '% / yr'
    case 'flat_period_pct':
      return '% flat'
  }
}

export function safePercent(numerator: number, denominator: number): number {
  if (!denominator || denominator <= 0) return 0
  return roundMoney((numerator / denominator) * 100)
}
