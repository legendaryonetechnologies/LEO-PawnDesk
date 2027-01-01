import { useState } from 'react'
import { Bot, Send, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, inputClass, PageHeader, StatusBadge } from '../components/ui/Primitives'
import { formatCurrency, isLoanDueSoon, isLoanOverdue } from '../domain/calculations'
import { computeDashboardMetrics, filterByBranch } from '../store/selectors'
import { usePawnDeskStore } from '../store/usePawnDeskStore'

interface AssistantReply {
  id: string
  question: string
  answer: string
  filterNote: string
  links: Array<{ label: string; to: string }>
}

const SUGGESTED = [
  'How many pledged items are in custody?',
  'Which loans are overdue or due soon?',
  'What are the pending review approvals?',
  'Summarize recorded ledger totals',
  'List items currently on hold',
]

export function AssistantPage() {
  const state = usePawnDeskStore()
  const { activeBranchId, settings } = state
  const [input, setInput] = useState('')
  const [history, setHistory] = useState<AssistantReply[]>([])

  const runLocalQuery = (raw: string) => {
    const q = raw.trim().toLowerCase()
    if (!q) return
    const metrics = computeDashboardMetrics(state)
    const pledges = filterByBranch(state.pledges, activeBranchId)
    const custody = filterByBranch(state.custody, activeBranchId)
    const scopeText = activeBranchId === 'ALL' ? 'All branches' : `Branch ${activeBranchId}`

    // Safety abstention for advice / prediction / external requests
    if (
      q.includes('recommend') ||
      q.includes('interest rate should') ||
      q.includes('legal') ||
      q.includes('predict') ||
      q.includes('appraise') ||
      q.includes('credit score')
    ) {
      setHistory((h) => [
        {
          id: String(Date.now()),
          question: raw,
          answer:
            'I must abstain from giving financial, lending, interest-rate, appraisal, legal, or predictive advice. This is a simulated local lookup assistant limited to verified counts and records stored in your browser.',
          filterNote: `Guardrail applied · Scope: ${scopeText}`,
          links: [],
        },
        ...h,
      ])
      return
    }

    let answer = ''
    let filterNote = `Rule-based local selector · Scope: ${scopeText}`
    let links: Array<{ label: string; to: string }> = []

    if (q.includes('overdue') || q.includes('due')) {
      const overdue = pledges.filter((p) => isLoanOverdue(p))
      const dueSoon = pledges.filter((p) => isLoanDueSoon(p, settings.dueSoonDays))
      answer = `Found ${overdue.length} overdue pledge(s) and ${dueSoon.length} due within ${settings.dueSoonDays} days.`
      filterNote = `Filtered pledges by recorded dueDate relative to today · Scope: ${scopeText}`
      links = [...overdue, ...dueSoon].slice(0, 5).map((p) => ({ label: `${p.loanRecordId} (Due ${p.dueDate})`, to: `/pledges/${p.id}` }))
    } else if (q.includes('hold')) {
      const holds = custody.filter((c) => c.status === 'On Hold')
      answer = `There are currently ${holds.length} custody record(s) marked "On Hold".`
      links = holds.map((c) => ({ label: `${c.uniqueTag} · ${c.storageLocationLabel}`, to: '/custody' }))
    } else if (q.includes('pending') || q.includes('approval') || q.includes('review')) {
      answer = `Pending queue total: ${metrics.pendingReviewsCount} item(s) across pledges (${pledges.filter((p) => p.status === 'Pending Review').length}), renewals, and redemptions (${metrics.redemptionsPendingCount}).`
      links = [{ label: 'Open Approvals Workbench', to: '/approvals' }]
    } else if (q.includes('custody') || q.includes('vault') || q.includes('item')) {
      answer = `There are ${metrics.pledgedItemsInCustody} pledged item(s) in active custody out of ${metrics.totalVaultCapacity} configured vault slots.`
      links = [{ label: 'Open Custody & Vault Grid', to: '/custody' }]
    } else if (q.includes('ledger') || q.includes('balance') || q.includes('total')) {
      answer = `Posted ledger summary: Debits ${formatCurrency(metrics.ledgerDebitsTotal, settings.currencySymbol)}, Credits ${formatCurrency(metrics.ledgerCreditsTotal, settings.currencySymbol)}, Net Recorded Balance ${formatCurrency(metrics.ledgerNetPosted, settings.currencySymbol)} across ${metrics.ledgerEntriesCount} posted entry(ies).`
      links = [{ label: 'Open Ledger & Books', to: '/ledger' }]
    } else {
      answer =
        'No matching rule-based query found. Try asking about custody counts, overdue/due loans, pending approvals, holds, or recorded ledger totals. No data was fabricated.'
      filterNote = 'Abstained — unsupported keyword query'
    }

    setHistory((h) => [{ id: String(Date.now()), question: raw, answer, filterNote, links }, ...h])
    setInput('')
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Local Assistant Demo"
        subtitle="Rule-based lookup over your stored fictional records. No external AI, no API calls, no financial or legal recommendations."
        badge="Simulated local assistant — no external AI"
      />

      <div className="surface-card rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          {SUGGESTED.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => runLocalQuery(s)}
              className="px-3 py-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/8 text-xs font-medium text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/15 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Sparkles className="w-3 h-3" /> {s}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            runLocalQuery(input)
          }}
          className="flex gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about stored counts (e.g. 'overdue loans', 'items on hold', 'ledger totals')..."
            className={inputClass}
          />
          <Button type="submit" variant="primary">
            <Send className="w-3.5 h-3.5" /> Query
          </Button>
        </form>
      </div>

      <div className="space-y-3">
        {history.length === 0 ? (
          <div className="surface-card rounded-xl p-8 text-center text-xs text-[var(--text-muted)] space-y-2">
            <Bot className="w-7 h-7 mx-auto text-gold-600 dark:text-gold-400" />
            <p>Select a suggested question above to inspect live verified metrics from your local store.</p>
          </div>
        ) : (
          history.map((item) => (
            <div key={item.id} className="surface-card rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[var(--text-primary)]">Q: {item.question}</div>
                <StatusBadge label="Verified Local" tone="emerald" />
              </div>
              <p className="text-sm text-[var(--text-primary)] leading-relaxed">{item.answer}</p>
              <div className="text-[11px] text-[var(--text-muted)]">{item.filterNote}</div>
              {item.links.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {item.links.map((l) => (
                    <Link key={l.label} to={l.to} className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline">
                      → {l.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
