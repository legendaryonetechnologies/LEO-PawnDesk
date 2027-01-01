import {
  computeLoanEstimatedOutstanding,
  isLoanDueSoon,
  isLoanOverdue,
  roundMoney,
} from '../domain/calculations'
import type { PawnDeskState } from '../domain/types'

export function filterByBranch<T extends { branchId: string }>(
  list: T[],
  activeBranchId: string,
): T[] {
  if (!activeBranchId || activeBranchId === 'ALL') return list
  return list.filter((item) => item.branchId === activeBranchId)
}

export interface DashboardMetrics {
  pledgedItemsInCustody: number
  totalVaultCapacity: number
  renewalsDueCount: number
  overdueCount: number
  dueSoonCount: number
  recordedBalancesTotal: number
  totalPrincipalActive: number
  redemptionsClosedCount: number
  redemptionsPendingCount: number
  holdsCount: number
  pendingReviewsCount: number
  ledgerNetPosted: number
  ledgerDebitsTotal: number
  ledgerCreditsTotal: number
  ledgerEntriesCount: number
}

export function computeDashboardMetrics(state: PawnDeskState): DashboardMetrics {
  const branches =
    state.activeBranchId === 'ALL'
      ? state.branches
      : state.branches.filter((b) => b.id === state.activeBranchId)
  const totalVaultCapacity = branches.reduce((acc, b) => acc + b.lockerCapacity, 0)

  const custody = filterByBranch(state.custody, state.activeBranchId).filter((c) => !c.archived)
  const pledges = filterByBranch(state.pledges, state.activeBranchId).filter((p) => !p.archived)
  const renewals = filterByBranch(state.renewals, state.activeBranchId)
  const redemptions = filterByBranch(state.redemptions, state.activeBranchId)
  const ledger = filterByBranch(state.ledger, state.activeBranchId).filter(
    (e) => e.postingState === 'Posted',
  )

  const pledgedItemsInCustody = custody.filter((c) =>
    ['In Vault', 'On Hold', 'Inspection Review', 'In Transfer'].includes(c.status),
  ).length

  const overdueCount = pledges.filter((p) => isLoanOverdue(p)).length
  const dueSoonCount = pledges.filter((p) => isLoanDueSoon(p, state.settings.dueSoonDays)).length
  const renewalsDueCount = overdueCount + dueSoonCount

  const activePledges = pledges.filter(
    (p) => !['Closed', 'Rejected', 'Cancelled', 'Draft'].includes(p.status),
  )
  const totalPrincipalActive = roundMoney(
    activePledges.reduce((sum, p) => sum + p.approvedPrincipal, 0),
  )
  const recordedBalancesTotal = roundMoney(
    activePledges.reduce((sum, p) => sum + computeLoanEstimatedOutstanding(p, state.ledger), 0),
  )

  const redemptionsClosedCount = redemptions.filter((r) => r.status === 'Released & Closed').length
  const redemptionsPendingCount = redemptions.filter((r) => r.status === 'Pending Review').length

  const holdsCount =
    custody.filter((c) => c.status === 'On Hold').length

  const pendingReviewsCount =
    pledges.filter((p) => p.status === 'Pending Review').length +
    renewals.filter((r) => r.approvalStatus === 'Pending Approval').length +
    redemptionsPendingCount

  const ledgerDebitsTotal = roundMoney(
    ledger.filter((e) => e.direction === 'Debit').reduce((sum, e) => sum + e.amount, 0),
  )
  const ledgerCreditsTotal = roundMoney(
    ledger.filter((e) => e.direction === 'Credit').reduce((sum, e) => sum + e.amount, 0),
  )
  const ledgerNetPosted = roundMoney(ledgerDebitsTotal - ledgerCreditsTotal)

  return {
    pledgedItemsInCustody,
    totalVaultCapacity,
    renewalsDueCount,
    overdueCount,
    dueSoonCount,
    recordedBalancesTotal,
    totalPrincipalActive,
    redemptionsClosedCount,
    redemptionsPendingCount,
    holdsCount,
    pendingReviewsCount,
    ledgerNetPosted,
    ledgerDebitsTotal,
    ledgerCreditsTotal,
    ledgerEntriesCount: ledger.length,
  }
}
