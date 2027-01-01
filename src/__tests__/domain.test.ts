import { describe, expect, it } from 'vitest'
import {
  calculateRenewalBreakdown,
  calculateTaxBreakdown,
  calculateTermCharge,
  roundMoney,
  safePercent,
} from '../domain/calculations'
import { canAccess } from '../domain/permissions'
import { validateBackupPayload } from '../domain/validators'
import { createSeedState } from '../data/seedData'
import { computeDashboardMetrics } from '../store/selectors'

describe('LEO PawnDesk domain calculations', () => {
  it('computes monthly, annual, and flat term charges transparently', () => {
    expect(calculateTermCharge(100000, 1.5, 'monthly_pct', 3)).toBe(4500)
    expect(calculateTermCharge(120000, 12, 'annual_pct', 6)).toBe(7200)
    expect(calculateTermCharge(50000, 4, 'flat_period_pct', 6)).toBe(2000)
  })

  it('rounds currency safely to 2 decimals', () => {
    expect(roundMoney(100.125)).toBe(100.13)
    expect(roundMoney(46987.504)).toBe(46987.5)
  })

  it('calculates renewal breakdown with fee, discount, and payment', () => {
    const b = calculateRenewalBreakdown({
      principalBase: 50000,
      ratePct: 1.5,
      rateUnit: 'monthly_pct',
      periodMonths: 2,
      manualFeeComponent: 300,
      discountAmount: 100,
      recordedPayment: 1700,
    })
    expect(b.computedChargeComponent).toBe(1500)
    expect(b.totalComputedDue).toBe(51700)
    expect(b.remainingBalanceAfter).toBe(50000)
  })

  it('calculates configurable demo tax breakdown safely', () => {
    const t = calculateTaxBreakdown(10000, 18)
    expect(t.taxAmount).toBe(1800)
    expect(t.totalWithTax).toBe(11800)
  })

  it('guards denominator zero in safePercent', () => {
    expect(safePercent(5, 0)).toBe(0)
    expect(safePercent(1, 4)).toBe(25)
  })
})

describe('LEO PawnDesk permissions & seed integrity', () => {
  it('enforces demo role permissions matrix', () => {
    expect(canAccess('counter_clerk', 'intake', 'create')).toBe(true)
    expect(canAccess('counter_clerk', 'pledges', 'approve')).toBe(false)
    expect(canAccess('reviewer_demo', 'redemptions', 'approve')).toBe(true)
    expect(canAccess('accounts', 'ledger', 'create')).toBe(true)
    expect(canAccess('inventory_custodian', 'custody', 'edit')).toBe(true)
  })

  it('validates seed state backup structure and cross-entity references', () => {
    const seed = createSeedState()
    expect(validateBackupPayload(seed).ok).toBe(true)
    const bad = { ...seed, pledges: [{ id: 'X', itemId: 'MISSING' }] }
    expect(validateBackupPayload(bad).ok).toBe(false)
  })

  it('computes coherent dashboard metrics from seed state', () => {
    const seed = createSeedState()
    const metrics = computeDashboardMetrics(seed)
    expect(metrics.pledgedItemsInCustody).toBeGreaterThan(0)
    expect(metrics.overdueCount).toBeGreaterThanOrEqual(1)
    expect(metrics.holdsCount).toBeGreaterThanOrEqual(1)
    expect(metrics.redemptionsClosedCount).toBe(1)
    expect(metrics.ledgerEntriesCount).toBeGreaterThan(5)
  })
})
