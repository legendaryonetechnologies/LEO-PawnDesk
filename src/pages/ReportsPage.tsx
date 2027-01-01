import { useMemo, useState } from 'react'
import { Download, FileSpreadsheet, FileText, Printer } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Button, DemoDisclaimerBanner, PageHeader, selectClass, StatusBadge } from '../components/ui/Primitives'
import { computeLoanEstimatedOutstanding, formatCurrency, safePercent } from '../domain/calculations'
import { filterByBranch } from '../store/selectors'
import { usePawnDeskStore } from '../store/usePawnDeskStore'
import { exportRowsToCsv, exportRowsToExcel, exportRowsToPdf } from '../utils/exporters'

type ReportTab = 'portfolio' | 'custody' | 'ledger'

export function ReportsPage() {
  const state = usePawnDeskStore()
  const { activeBranchId, settings, branches, items, customers } = state
  const [tab, setTab] = useState<ReportTab>('portfolio')
  const [statusFilter, setStatusFilter] = useState('ALL')

  const portfolioRows = useMemo(() => {
    return filterByBranch(state.pledges, activeBranchId)
      .filter((p) => !p.archived)
      .filter((p) => (statusFilter === 'ALL' ? true : p.status === statusFilter))
      .map((p) => ({
        loanId: p.loanRecordId,
        branch: branches.find((b) => b.id === p.branchId)?.code ?? p.branchId,
        customer: customers.find((c) => c.id === p.customerId)?.aliasName ?? '',
        item: items.find((i) => i.id === p.itemId)?.itemCode ?? '',
        principal: p.approvedPrincipal,
        estBalance: computeLoanEstimatedOutstanding(p, state.ledger),
        dueDate: p.dueDate,
        status: p.status,
      }))
  }, [state.pledges, state.ledger, activeBranchId, statusFilter, branches, customers, items])

  const custodyRows = useMemo(() => {
    return filterByBranch(state.custody, activeBranchId).map((c) => ({
      tag: c.uniqueTag,
      branch: branches.find((b) => b.id === c.branchId)?.code ?? c.branchId,
      item: items.find((i) => i.id === c.itemId)?.itemCode ?? '',
      location: c.storageLocationLabel,
      custodyDate: c.custodyDate,
      movements: c.movements.length,
      status: c.status,
    }))
  }, [state.custody, activeBranchId, branches, items])

  const ledgerRows = useMemo(() => {
    return filterByBranch(state.ledger, activeBranchId).map((e) => ({
      ref: e.referenceCode,
      date: e.entryDate,
      type: e.transactionType,
      direction: e.direction,
      amount: e.amount,
      state: e.postingState,
      description: e.description,
    }))
  }, [state.ledger, activeBranchId])

  const activeData = tab === 'portfolio' ? portfolioRows : tab === 'custody' ? custodyRows : ledgerRows
  const activeCols =
    tab === 'portfolio'
      ? [
          { header: 'Loan ID', accessor: (r: Record<string, unknown>) => String(r.loanId) },
          { header: 'Branch', accessor: (r: Record<string, unknown>) => String(r.branch) },
          { header: 'Customer Alias', accessor: (r: Record<string, unknown>) => String(r.customer) },
          { header: 'Item', accessor: (r: Record<string, unknown>) => String(r.item) },
          { header: 'Principal', accessor: (r: Record<string, unknown>) => Number(r.principal) },
          { header: 'Est. Balance', accessor: (r: Record<string, unknown>) => Number(r.estBalance) },
          { header: 'Due Date', accessor: (r: Record<string, unknown>) => String(r.dueDate) },
          { header: 'Status', accessor: (r: Record<string, unknown>) => String(r.status) },
        ]
      : tab === 'custody'
        ? [
            { header: 'Unique Tag', accessor: (r: Record<string, unknown>) => String(r.tag) },
            { header: 'Branch', accessor: (r: Record<string, unknown>) => String(r.branch) },
            { header: 'Item', accessor: (r: Record<string, unknown>) => String(r.item) },
            { header: 'Location', accessor: (r: Record<string, unknown>) => String(r.location) },
            { header: 'Custody Date', accessor: (r: Record<string, unknown>) => String(r.custodyDate) },
            { header: 'Moves', accessor: (r: Record<string, unknown>) => Number(r.movements) },
            { header: 'Status', accessor: (r: Record<string, unknown>) => String(r.status) },
          ]
        : [
            { header: 'Ref', accessor: (r: Record<string, unknown>) => String(r.ref) },
            { header: 'Date', accessor: (r: Record<string, unknown>) => String(r.date) },
            { header: 'Type', accessor: (r: Record<string, unknown>) => String(r.type) },
            { header: 'Direction', accessor: (r: Record<string, unknown>) => String(r.direction) },
            { header: 'Amount', accessor: (r: Record<string, unknown>) => Number(r.amount) },
            { header: 'State', accessor: (r: Record<string, unknown>) => String(r.state) },
            { header: 'Description', accessor: (r: Record<string, unknown>) => String(r.description) },
          ]

  const branchOccupancyChart = useMemo(() => {
    const scoped = activeBranchId === 'ALL' ? branches : branches.filter((b) => b.id === activeBranchId)
    return scoped.map((b) => {
      const used = state.custody.filter((c) => c.branchId === b.id && ['In Vault', 'On Hold', 'Inspection Review'].includes(c.status)).length
      return { name: b.code, Used: used, Capacity: b.lockerCapacity, Pct: safePercent(used, b.lockerCapacity) }
    })
  }, [branches, activeBranchId, state.custody])

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports Centre"
        subtitle="Filtered operational, custody, and ledger reports. Exported CSV/Excel/PDF rows exactly match the visible table."
        actions={
          <>
            <Button variant="ghost" onClick={() => exportRowsToCsv(`leo-pawndesk-${tab}.csv`, activeData as Record<string, unknown>[], activeCols)}>
              <Download className="w-3.5 h-3.5" /> CSV
            </Button>
            <Button variant="ghost" onClick={() => exportRowsToExcel(`leo-pawndesk-${tab}.xlsx`, tab, activeData as Record<string, unknown>[], activeCols)}>
              <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
            </Button>
            <Button
              variant="ghost"
              onClick={() =>
                exportRowsToPdf({
                  filename: `leo-pawndesk-${tab}.pdf`,
                  title: `${tab.toUpperCase()} Report`,
                  subtitle: `${activeData.length} rows · Branch scope: ${activeBranchId}`,
                  companyName: settings.companyName,
                  rows: activeData as Record<string, unknown>[],
                  columns: activeCols,
                })
              }
            >
              <FileText className="w-3.5 h-3.5" /> PDF
            </Button>
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" /> Print
            </Button>
          </>
        }
      />

      <DemoDisclaimerBanner compact />

      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-1 bg-[var(--bg-subtle)] p-1 rounded-lg border border-[var(--border-color)]">
          {([
            ['portfolio', 'Pledge Portfolio'],
            ['custody', 'Custody Occupancy'],
            ['ledger', 'Ledger Statement'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${tab === key ? 'bg-[var(--bg-card)] shadow text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'portfolio' && (
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${selectClass} w-auto py-1.5 text-xs`}>
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Due Soon">Due Soon</option>
            <option value="Overdue">Overdue</option>
            <option value="Pending Review">Pending Review</option>
            <option value="On Hold">On Hold</option>
            <option value="Closed">Closed</option>
          </select>
        )}
      </div>

      {/* Vault Utilization Chart */}
      <div className="surface-card rounded-xl p-4">
        <h2 className="text-sm font-semibold mb-2">Vault Locker Utilization by Branch</h2>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={branchOccupancyChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(104,115,126,0.18)" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
              <Tooltip contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px', fontSize: '12px' }} />
              <Bar dataKey="Used" fill="#0B6B4F" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Capacity" fill="#C49B47" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Underlying Export-Matched Table */}
      <div className="surface-card rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-color)] flex items-center justify-between text-xs">
          <span className="font-semibold">Underlying Rows ({activeData.length})</span>
          {tab === 'portfolio' && (
            <span className="text-[var(--text-secondary)] tabular-nums">
              Total Principal: <strong>{formatCurrency(portfolioRows.reduce((s, r) => s + r.principal, 0), settings.currencySymbol)}</strong>
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-b border-[var(--border-color)]">
              <tr>
                {activeCols.map((c) => <th key={c.header} className="px-3.5 py-2.5 font-semibold whitespace-nowrap">{c.header}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {(activeData as Record<string, unknown>[]).map((row, idx) => (
                <tr key={idx} className="hover:bg-[var(--bg-subtle)]/50">
                  {activeCols.map((c) => {
                    const val = c.accessor(row)
                    return (
                      <td key={c.header} className="px-3.5 py-2.5 tabular-nums whitespace-nowrap">
                        {c.header === 'Status' || c.header === 'State' ? <StatusBadge label={String(val)} /> : String(val)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
