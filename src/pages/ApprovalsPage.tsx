import { useMemo } from 'react'
import { CheckCircle2, ClipboardCheck, Lock, XCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, DemoDisclaimerBanner, EmptyState, PageHeader, StatusBadge } from '../components/ui/Primitives'
import { formatCurrency } from '../domain/calculations'
import { canAccess } from '../domain/permissions'
import { filterByBranch } from '../store/selectors'
import { usePawnDeskStore } from '../store/usePawnDeskStore'

export function ApprovalsPage() {
  const state = usePawnDeskStore()
  const { activeBranchId, activeRole, settings } = state
  const canApprove = canAccess(activeRole, 'approvals', 'approve')

  const pendingPledges = useMemo(
    () => filterByBranch(state.pledges, activeBranchId).filter((p) => p.status === 'Pending Review'),
    [state.pledges, activeBranchId],
  )
  const pendingRenewals = useMemo(
    () => filterByBranch(state.renewals, activeBranchId).filter((r) => r.approvalStatus === 'Pending Approval'),
    [state.renewals, activeBranchId],
  )
  const pendingRedemptions = useMemo(
    () => filterByBranch(state.redemptions, activeBranchId).filter((r) => r.status === 'Pending Review'),
    [state.redemptions, activeBranchId],
  )
  const holds = useMemo(
    () => filterByBranch(state.custody, activeBranchId).filter((c) => c.status === 'On Hold'),
    [state.custody, activeBranchId],
  )

  const totalPending = pendingPledges.length + pendingRenewals.length + pendingRedemptions.length

  return (
    <div className="space-y-5">
      <PageHeader
        title="Approvals & Review Workbench"
        subtitle="Centralized manual review queue for pledges, renewals, redemptions, and custody holds."
        badge={`${totalPending} pending`}
      />

      <DemoDisclaimerBanner compact />

      {!canApprove && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-300">
          Your current demo role (<strong>{activeRole}</strong>) has read-only access here. Switch to <strong>Authorised Reviewer Demo</strong> or <strong>Business Admin</strong> to approve or reject items.
        </div>
      )}

      {totalPending === 0 && holds.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="w-5 h-5" />}
          title="All review queues are clear"
          description="No pending pledges, renewals, redemptions, or custody holds in the selected branch scope."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Pledges */}
          <div className="surface-card rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold flex items-center justify-between">
              <span>Pledge Terms Awaiting Review</span>
              <StatusBadge label={`${pendingPledges.length}`} tone="amber" />
            </h2>
            {pendingPledges.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">None pending.</p>
            ) : (
              pendingPledges.map((p) => (
                <div key={p.id} className="surface-subtle rounded-lg p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <Link to={`/pledges/${p.id}`} className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline tabular-nums">
                      {p.loanRecordId}
                    </Link>
                    <span className="font-semibold tabular-nums">{formatCurrency(p.approvedPrincipal, settings.currencySymbol)}</span>
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">Due {p.dueDate} · Agreement: {p.agreementReference}</div>
                  {canApprove && (
                    <div className="flex gap-1.5 pt-1">
                      <Button size="sm" variant="primary" onClick={() => { state.reviewPledge(p.id, 'approve', 'Approved via workbench.'); state.addToast('success', 'Pledge approved', p.loanRecordId) }}>
                        <CheckCircle2 className="w-3 h-3" /> Approve
                      </Button>
                      <Button size="sm" variant="gold" onClick={() => state.reviewPledge(p.id, 'hold', 'Held via workbench.')}>
                        <Lock className="w-3 h-3" /> Hold
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => state.reviewPledge(p.id, 'reject', 'Rejected via workbench.')}>
                        <XCircle className="w-3 h-3" /> Reject
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Renewals */}
          <div className="surface-card rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold flex items-center justify-between">
              <span>Renewals Awaiting Approval</span>
              <StatusBadge label={`${pendingRenewals.length}`} tone="amber" />
            </h2>
            {pendingRenewals.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">None pending.</p>
            ) : (
              pendingRenewals.map((r) => (
                <div key={r.id} className="surface-subtle rounded-lg p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold tabular-nums">{r.referenceCode} (v{r.versionNumber})</span>
                    <span className="font-semibold tabular-nums">{formatCurrency(r.recordedPayment, settings.currencySymbol)}</span>
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">{r.previousDueDate} → {r.revisedDueDate} · {r.note}</div>
                  {canApprove && (
                    <div className="flex gap-1.5 pt-1">
                      <Button size="sm" variant="primary" onClick={() => { state.reviewRenewal(r.id, 'approve_post', 'Approved via workbench.'); state.addToast('success', 'Renewal posted', r.referenceCode) }}>
                        <CheckCircle2 className="w-3 h-3" /> Approve & Post
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => state.reviewRenewal(r.id, 'reject', 'Rejected via workbench.')}>
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Redemptions */}
          <div className="surface-card rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold flex items-center justify-between">
              <span>Redemptions Awaiting Release</span>
              <StatusBadge label={`${pendingRedemptions.length}`} tone="gold" />
            </h2>
            {pendingRedemptions.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">None pending.</p>
            ) : (
              pendingRedemptions.map((r) => (
                <div key={r.id} className="surface-subtle rounded-lg p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold tabular-nums">{r.referenceCode}</span>
                    <span className="font-semibold tabular-nums">{formatCurrency(r.totalWithTax, settings.currencySymbol)}</span>
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">Receipt: {r.recordedReceiptRef} · {r.handoverNote}</div>
                  {canApprove && (
                    <div className="flex gap-1.5 pt-1">
                      <Button size="sm" variant="primary" onClick={() => { state.reviewRedemption(r.id, 'approve_release', 'Released via workbench.'); state.addToast('success', 'Released & Closed', r.referenceCode) }}>
                        <CheckCircle2 className="w-3 h-3" /> Approve Release
                      </Button>
                      <Button size="sm" variant="gold" onClick={() => state.reviewRedemption(r.id, 'hold', 'Held via workbench.')}>Hold</Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Custody Holds */}
          <div className="surface-card rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold flex items-center justify-between">
              <span>Active Custody Holds</span>
              <StatusBadge label={`${holds.length}`} tone="rose" />
            </h2>
            {holds.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No items currently on hold.</p>
            ) : (
              holds.map((c) => (
                <div key={c.id} className="surface-subtle rounded-lg p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold tabular-nums">{c.uniqueTag}</span>
                    <StatusBadge label={c.status} />
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">{c.storageLocationLabel} · {c.holdTransferRecord}</div>
                  <Link to="/custody" className="text-[11px] text-emerald-700 dark:text-emerald-400 hover:underline inline-block pt-1">
                    Manage in Custody & Vault →
                  </Link>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
