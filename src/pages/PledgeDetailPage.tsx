import { useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  Printer,
  RefreshCw,
  ShieldCheck,
  Vault,
  XCircle,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import {
  Button,
  DemoDisclaimerBanner,
  EmptyState,
  StatusBadge,
} from '../components/ui/Primitives'
import {
  calculateTermCharge,
  computeLoanEstimatedOutstanding,
  formatCurrency,
  formatRateUnitLabel,
} from '../domain/calculations'
import { canAccess } from '../domain/permissions'
import { usePawnDeskStore } from '../store/usePawnDeskStore'
import { formatDateSafe, formatDateTimeSafe } from '../utils/formatters'

export function PledgeDetailPage() {
  const { id } = useParams<{ id: string }>()
  const state = usePawnDeskStore()
  const { settings, activeRole } = state
  const [reviewNote, setReviewNote] = useState('')

  const pledge = state.pledges.find((p) => p.id === id)
  if (!pledge) {
    return (
      <EmptyState
        icon={<Vault className="w-5 h-5" />}
        title="Pledge record not found"
        description="This fictional pledge ID may have been reset or removed."
        action={<Link to="/pledges"><Button variant="primary">Back to Pledges</Button></Link>}
      />
    )
  }

  const item = state.items.find((i) => i.id === pledge.itemId)
  const customer = state.customers.find((c) => c.id === pledge.customerId)
  const branch = state.branches.find((b) => b.id === pledge.branchId)
  const custody = state.custody.find((c) => c.itemId === pledge.itemId)
  const renewals = state.renewals.filter((r) => r.loanId === pledge.id)
  const redemptions = state.redemptions.filter((r) => r.loanId === pledge.id)
  const ledger = state.ledger.filter((e) => e.loanId === pledge.id)
  const reviewer = state.users.find((u) => u.id === pledge.reviewerId)

  const termCharge = calculateTermCharge(
    pledge.approvedPrincipal,
    pledge.enteredRatePct,
    pledge.rateUnit,
    pledge.tenureMonths,
  )
  const estBalance = computeLoanEstimatedOutstanding(pledge, state.ledger)
  const canApprove = canAccess(activeRole, 'pledges', 'approve')

  const timelineSteps = [
    {
      label: 'Item Intake Recorded',
      done: Boolean(item),
      date: item?.intakeDate,
      detail: item ? `${item.itemCode} (${item.category})` : 'Pending',
    },
    {
      label: 'Loan Terms Reviewed',
      done: ['Active', 'Due Soon', 'Overdue', 'On Hold', 'Renewal Pending', 'Redemption Pending', 'Closed'].includes(pledge.status),
      date: pledge.reviewedAt,
      detail: pledge.reviewedAt ? `v${pledge.currentVersion} · ${reviewer?.name ?? 'Reviewer'}` : pledge.status,
    },
    {
      label: 'Vault Custody Assigned',
      done: Boolean(custody),
      date: custody?.custodyDate,
      detail: custody ? `${custody.uniqueTag} · ${custody.storageLocationLabel}` : 'Not yet assigned',
    },
    {
      label: 'Renewals / Payments',
      done: renewals.some((r) => r.approvalStatus === 'Posted'),
      date: renewals[0]?.renewalDate,
      detail: `${renewals.length} recorded renewal version(s)`,
    },
    {
      label: 'Redemption & Closure',
      done: pledge.status === 'Closed',
      date: redemptions.find((r) => r.status === 'Released & Closed')?.releasedAt,
      detail: pledge.status === 'Closed' ? 'Released & Closed' : redemptions[0]?.status ?? 'Open',
    },
  ]

  const act = (decision: 'approve' | 'reject' | 'hold' | 'reopen') => {
    const res = state.reviewPledge(pledge.id, decision, reviewNote || `Reviewer decision: ${decision}`)
    if (!res.ok) state.addToast('error', 'Action blocked', res.error)
    else {
      state.addToast('success', 'Pledge updated', `${pledge.loanRecordId} transitioned (${decision}).`)
      setReviewNote('')
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3">
          <Link to="/pledges">
            <Button variant="secondary" size="sm"><ArrowLeft className="w-3.5 h-3.5" /> Back</Button>
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-semibold tabular-nums">{pledge.loanRecordId}</h1>
              <StatusBadge label={pledge.status} />
              <span className="text-[11px] text-[var(--text-muted)]">v{pledge.currentVersion}</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              {customer?.aliasName} · {branch?.name} · Agreement: {pledge.agreementReference}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link to="/custody"><Button variant="secondary" size="sm"><Vault className="w-3.5 h-3.5" /> Custody</Button></Link>
          <Link to="/renewals"><Button variant="secondary" size="sm"><RefreshCw className="w-3.5 h-3.5" /> Renew</Button></Link>
          <Link to="/redemptions"><Button variant="gold" size="sm"><ShieldCheck className="w-3.5 h-3.5" /> Redeem</Button></Link>
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer className="w-3.5 h-3.5" /> Print Card
          </Button>
        </div>
      </div>

      {/* Print-Only Header */}
      <div className="print-only pb-4 mb-4 border-b border-gray-300">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-lg font-bold">{settings.companyName}</div>
            <div className="text-xs text-gray-600">LEO PawnDesk — Synthetic Demo Pledge Card (Not a Legal Contract)</div>
          </div>
          <div className="text-right text-xs">
            <div className="font-bold">{pledge.loanRecordId}</div>
            <div>{branch?.name}</div>
          </div>
        </div>
      </div>

      <DemoDisclaimerBanner compact />

      {/* Loan Lifecycle Timeline */}
      <div className="surface-card rounded-xl p-5">
        <h2 className="text-sm font-semibold mb-4">Loan Lifecycle Timeline</h2>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          {timelineSteps.map((step, idx) => (
            <div
              key={step.label}
              className={`rounded-lg p-3 border text-xs ${
                step.done
                  ? 'border-emerald-500/40 bg-emerald-500/8'
                  : 'border-[var(--border-color)] bg-[var(--bg-subtle)]/60'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                <span
                  className={`w-5 h-5 rounded-full text-[10px] flex items-center justify-center shrink-0 ${
                    step.done
                      ? 'bg-emerald-700 text-white'
                      : 'bg-[var(--border-color)] text-[var(--text-secondary)]'
                  }`}
                >
                  {idx + 1}
                </span>
                <span className="truncate">{step.label}</span>
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-1.5">{step.detail}</div>
              {step.date && (
                <div className="text-[10px] text-[var(--text-muted)] mt-0.5">{formatDateSafe(step.date, settings.dateFormat)}</div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Item Card */}
        <div className="surface-card rounded-xl overflow-hidden">
          {item && (
            <>
              <img src={item.photos[0]?.dataUrl} alt={item.description} className="w-full h-44 object-cover bg-charcoal-900" />
              <div className="p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <strong className="tabular-nums text-sm">{item.itemCode}</strong>
                  <StatusBadge label={item.status} />
                </div>
                <p className="text-[var(--text-secondary)]">{item.description}</p>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border-color)]">
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">Weight / Size</div>
                    <div className="font-medium">{item.grossWeightLabel}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">Condition</div>
                    <div className="font-medium">{item.condition}</div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-[10px] text-[var(--text-muted)]">Entered Reference Value</div>
                    <div className="font-semibold tabular-nums">{formatCurrency(item.enteredReferenceValue, settings.currencySymbol)}</div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Terms Breakdown */}
        <div className="surface-card rounded-xl p-4 space-y-3 text-xs lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Entered Loan Terms & Arithmetic Snapshot</h2>
            <span className="text-[11px] text-[var(--text-muted)]">No automated lending advice</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="surface-subtle rounded-lg p-3">
              <div className="text-[10px] text-[var(--text-muted)]">Entered Principal</div>
              <div className="text-base font-semibold tabular-nums mt-0.5">{formatCurrency(pledge.approvedPrincipal, settings.currencySymbol)}</div>
            </div>
            <div className="surface-subtle rounded-lg p-3">
              <div className="text-[10px] text-[var(--text-muted)]">Term Charge (Arithmetic)</div>
              <div className="text-base font-semibold tabular-nums mt-0.5">{formatCurrency(termCharge, settings.currencySymbol)}</div>
              <div className="text-[10px] text-[var(--text-muted)]">{pledge.enteredRatePct}{formatRateUnitLabel(pledge.rateUnit)} · {pledge.tenureMonths}m</div>
            </div>
            <div className="surface-subtle rounded-lg p-3">
              <div className="text-[10px] text-[var(--text-muted)]">Est. Recorded Balance</div>
              <div className="text-base font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">{formatCurrency(estBalance, settings.currencySymbol)}</div>
            </div>
            <div className="p-2">
              <div className="text-[10px] text-[var(--text-muted)]">Start Date</div>
              <div className="font-medium">{formatDateSafe(pledge.startDate, settings.dateFormat)}</div>
            </div>
            <div className="p-2">
              <div className="text-[10px] text-[var(--text-muted)]">Due Date</div>
              <div className="font-medium">{formatDateSafe(pledge.dueDate, settings.dateFormat)}</div>
            </div>
            <div className="p-2">
              <div className="text-[10px] text-[var(--text-muted)]">Manual Fee Rule</div>
              <div className="font-medium tabular-nums">{formatCurrency(pledge.manualFeeRuleAmount, settings.currencySymbol)}</div>
            </div>
          </div>

          {pledge.reviewNote && (
            <div className="text-[11px] px-3 py-2 rounded-lg bg-gold-500/10 border border-gold-500/25">
              <strong>Latest Review Note:</strong> {pledge.reviewNote}
            </div>
          )}

          {/* Reviewer Controls */}
          {canApprove && pledge.status !== 'Closed' && (
            <div className="pt-3 border-t border-[var(--border-color)] space-y-2 no-print">
              <input
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Add reviewer note for decision..."
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs"
              />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="primary" onClick={() => act('approve')}>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Post Memo
                </Button>
                <Button size="sm" variant="gold" onClick={() => act('hold')}>
                  <Lock className="w-3.5 h-3.5" /> Place On Hold
                </Button>
                <Button size="sm" variant="danger" onClick={() => act('reject')}>
                  <XCircle className="w-3.5 h-3.5" /> Reject
                </Button>
                {(pledge.status === 'On Hold' || pledge.status === 'Rejected') && (
                  <Button size="sm" variant="secondary" onClick={() => act('reopen')}>
                    Reopen Review
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Custody + Ledger Subtables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="surface-card rounded-xl p-4 space-y-2.5">
          <h3 className="text-sm font-semibold">Custody & Movement History</h3>
          {custody ? (
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold tabular-nums">{custody.uniqueTag} · {custody.storageLocationLabel}</span>
                <StatusBadge label={custody.status} />
              </div>
              <div className="divide-y divide-[var(--border-color)]">
                {custody.movements.map((m) => (
                  <div key={m.id} className="py-2">
                    <div className="font-medium">{m.action} · {m.date}</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">{m.fromLocation} → {m.toLocation}</div>
                    <div className="text-[10px] text-[var(--text-muted)]">{m.actor} · {m.note}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">No vault custody tag assigned yet. Assign one in <Link to="/custody" className="underline text-emerald-700">Custody & Vault</Link>.</p>
          )}
        </div>

        <div className="surface-card rounded-xl p-4 space-y-2.5">
          <h3 className="text-sm font-semibold">Linked Ledger Entries</h3>
          {ledger.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">No posted ledger entries for this pledge yet.</p>
          ) : (
            <div className="divide-y divide-[var(--border-color)] text-xs">
              {ledger.map((e) => (
                <div key={e.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium tabular-nums">{e.referenceCode} · {e.transactionType}</div>
                    <div className="text-[11px] text-[var(--text-secondary)] truncate">{e.description}</div>
                    <div className="text-[10px] text-[var(--text-muted)]">{formatDateTimeSafe(e.createdAt)}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`font-semibold tabular-nums ${e.direction === 'Credit' ? 'text-emerald-700 dark:text-emerald-400' : ''}`}>
                      {e.direction === 'Credit' ? '+' : '-'}{formatCurrency(e.amount, settings.currencySymbol)}
                    </div>
                    <StatusBadge label={e.postingState} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
