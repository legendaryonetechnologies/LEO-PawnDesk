import { useState } from 'react'
import { Download, RotateCcw, Save, ShieldAlert, Upload } from 'lucide-react'
import * as XLSX from 'xlsx'
import {
  Button,
  DemoDisclaimerBanner,
  Field,
  inputClass,
  PageHeader,
  selectClass,
  StatusBadge,
} from '../components/ui/Primitives'
import { localPawnDeskRepository } from '../data/repository'
import { DEMO_ROLES, PERMISSIONS_MATRIX } from '../domain/permissions'
import type { DemoRoleId, ItemCategory, ItemCondition } from '../domain/types'
import { usePawnDeskStore } from '../store/usePawnDeskStore'
import { downloadTextFile } from '../utils/formatters'

type SettingsTab = 'brand' | 'branches' | 'roles' | 'import' | 'backup'

export function SettingsPage() {
  const state = usePawnDeskStore()
  const { settings, branches } = state
  const [tab, setTab] = useState<SettingsTab>('brand')

  const [companyName, setCompanyName] = useState(settings.companyName)
  const [gstinDemo, setGstinDemo] = useState(settings.gstinDemoPlaceholder)
  const [taxLabel, setTaxLabel] = useState(settings.defaultTaxLabel)
  const [taxRate, setTaxRate] = useState(String(settings.defaultTaxRatePct))
  const [receiptFooter, setReceiptFooter] = useState(settings.receiptFooterNote)
  const [dueSoonDays, setDueSoonDays] = useState(String(settings.dueSoonDays))
  const [currencySymbol, setCurrencySymbol] = useState(settings.currencySymbol)
  const [dateFormat, setDateFormat] = useState(settings.dateFormat)

  const [newBranchCode, setNewBranchCode] = useState('')
  const [newBranchName, setNewBranchName] = useState('')
  const [newBranchCity, setNewBranchCity] = useState('')

  const [backupError, setBackupError] = useState('')
  const [importReport, setImportReport] = useState<{ imported: number; skipped: number; errors: string[] } | null>(null)

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault()
    const res = state.updateSettings({
      companyName,
      gstinDemoPlaceholder: gstinDemo,
      defaultTaxLabel: taxLabel,
      defaultTaxRatePct: Number(taxRate) || 0,
      receiptFooterNote: receiptFooter,
      dueSoonDays: Math.max(1, Number(dueSoonDays) || 14),
      currencySymbol: currencySymbol || '₹',
      dateFormat,
    })
    if (!res.ok) state.addToast('error', 'Permission denied', res.error)
  }

  const handleExportJson = () => {
    const json = localPawnDeskRepository.exportJson(state)
    downloadTextFile(json, `leo-pawndesk-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json')
    state.addToast('success', 'Backup exported', 'Full JSON snapshot downloaded locally.')
  }

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setBackupError('')
    const reader = new FileReader()
    reader.onload = () => {
      const res = state.restoreFromBackupJson(String(reader.result ?? ''))
      if (!res.ok) setBackupError(res.error ?? 'Invalid backup JSON.')
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const handleCsvExcelImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const data = new Uint8Array(reader.result as ArrayBuffer)
        const wb = XLSX.read(data, { type: 'array' })
        const ws = wb.Sheets[wb.SheetNames[0]]
        const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws)
        const defaultBranch = branches[0]?.id ?? 'BR-CHN-01'
        const defaultCus = state.customers[0]?.id ?? 'CUS-01'
        const mapped = rawRows.map((r, i) => ({
          customerId: String(r.customerId || defaultCus),
          branchId: String(r.branchId || defaultBranch),
          itemCode: String(r.itemCode || r['Item Code'] || `IMP-${Date.now().toString().slice(-4)}-${i}`),
          category: (String(r.category || r.Category || 'Gold Ornament') as ItemCategory),
          description: String(r.description || r.Description || ''),
          grossWeightLabel: String(r.grossWeightLabel || r.Weight || '1 unit'),
          condition: (String(r.condition || r.Condition || 'Good') as ItemCondition),
          enteredValuationNote: String(r.enteredValuationNote || 'Imported demo item'),
          enteredReferenceValue: Number(r.enteredReferenceValue || r['Ref Value'] || 0),
          intakeDate: String(r.intakeDate || new Date().toISOString().slice(0, 10)),
        }))
        const report = state.importItemsBatch(mapped)
        setImportReport(report)
        state.addToast('info', 'Import complete', `${report.imported} imported, ${report.skipped} skipped.`)
      } catch (err) {
        setImportReport({ imported: 0, skipped: 1, errors: [err instanceof Error ? err.message : 'Unable to parse file.'] })
      }
    }
    reader.readAsArrayBuffer(file)
    e.target.value = ''
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings & Administration"
        subtitle="Typed local configuration, branches, demo roles permissions matrix, CSV/Excel import, JSON backup/restore, and reset."
        badge="Stored in Browser"
      />

      <DemoDisclaimerBanner compact />

      <div className="flex flex-wrap gap-1 bg-[var(--bg-subtle)] p-1 rounded-lg border border-[var(--border-color)] w-fit">
        {([
          ['brand', 'Brand & Billing'],
          ['branches', 'Branches'],
          ['roles', 'Demo Roles Matrix'],
          ['import', 'CSV / Excel Import'],
          ['backup', 'Backup & Reset'],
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

      {tab === 'brand' && (
        <form onSubmit={saveProfile} className="surface-card rounded-xl p-5 space-y-4 max-w-2xl">
          <h2 className="text-sm font-semibold">Company Profile, Tax Labels & Print Defaults</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="Company Display Name">
              <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className={inputClass} />
            </Field>
            <Field label="GSTIN Demo Placeholder">
              <input value={gstinDemo} onChange={(e) => setGstinDemo(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Default Demo Tax Label">
              <input value={taxLabel} onChange={(e) => setTaxLabel(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Configurable Tax Rate %">
              <input type="number" min={0} max={100} step="0.1" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Currency Symbol">
              <input value={currencySymbol} onChange={(e) => setCurrencySymbol(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Date Format">
              <select value={dateFormat} onChange={(e) => setDateFormat(e.target.value as typeof dateFormat)} className={selectClass}>
                <option value="dd MMM yyyy">dd MMM yyyy</option>
                <option value="yyyy-MM-dd">yyyy-MM-dd</option>
                <option value="dd/MM/yyyy">dd/MM/yyyy</option>
              </select>
            </Field>
            <Field label="Due-Soon Alert Window (Days)">
              <input type="number" min={1} max={90} value={dueSoonDays} onChange={(e) => setDueSoonDays(e.target.value)} className={inputClass} />
            </Field>
          </div>
          <Field label="Printable Receipt Footer Note">
            <textarea rows={2} value={receiptFooter} onChange={(e) => setReceiptFooter(e.target.value)} className={inputClass} />
          </Field>
          <Button type="submit" variant="primary"><Save className="w-3.5 h-3.5" /> Save Settings</Button>
        </form>
      )}

      {tab === 'branches' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {branches.map((b) => (
              <div key={b.id} className="surface-card rounded-xl p-4 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <strong className="text-sm">{b.name}</strong>
                  <StatusBadge label={b.code} tone="gold" />
                </div>
                <div className="text-[var(--text-secondary)]">{b.city} · {b.addressLabel}</div>
                <div className="text-[var(--text-muted)]">Locker Capacity: {b.lockerCapacity}</div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!newBranchCode.trim() || !newBranchName.trim()) return
              const res = state.addBranch({
                code: newBranchCode.trim().toUpperCase(),
                name: newBranchName.trim(),
                city: newBranchCity.trim() || 'Tamil Nadu',
                addressLabel: 'Demo Office Label (Fictional)',
                phonePlaceholder: '+91-00000-00000',
                lockerCapacity: 25,
                isActive: true,
              })
              if (!res.ok) state.addToast('error', 'Failed', res.error)
              else {
                state.addToast('success', 'Branch added', newBranchName)
                setNewBranchCode('')
                setNewBranchName('')
                setNewBranchCity('')
              }
            }}
            className="surface-card rounded-xl p-4 flex flex-wrap items-end gap-3 max-w-2xl"
          >
            <Field label="Code"><input value={newBranchCode} onChange={(e) => setNewBranchCode(e.target.value)} placeholder="TRY-04" className={`${inputClass} w-28`} /></Field>
            <Field label="Branch Name"><input value={newBranchName} onChange={(e) => setNewBranchName(e.target.value)} placeholder="Trichy Heritage Desk" className={inputClass} /></Field>
            <Field label="City"><input value={newBranchCity} onChange={(e) => setNewBranchCity(e.target.value)} placeholder="Trichy" className={`${inputClass} w-36`} /></Field>
            <Button type="submit" variant="primary">Add Branch</Button>
          </form>
        </div>
      )}

      {tab === 'roles' && (
        <div className="surface-card rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
            <strong>Demo roles — not secure authentication.</strong> Matrix controls visible routes and allowed local actions.
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-color)]">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Module</th>
                  {(Object.keys(DEMO_ROLES) as DemoRoleId[]).map((r) => (
                    <th key={r} className="px-3.5 py-2.5 font-semibold">{DEMO_ROLES[r].shortLabel}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {(['intake', 'pledges', 'custody', 'renewals', 'redemptions', 'ledger', 'approvals', 'reports', 'settings'] as const).map((mod) => (
                  <tr key={mod}>
                    <td className="px-3.5 py-2 font-medium capitalize">{mod}</td>
                    {(Object.keys(DEMO_ROLES) as DemoRoleId[]).map((r) => (
                      <td key={r} className="px-3.5 py-2 text-[11px] text-[var(--text-secondary)]">
                        {PERMISSIONS_MATRIX[r][mod].join(', ')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'import' && (
        <div className="surface-card rounded-xl p-5 space-y-4 max-w-2xl">
          <h2 className="text-sm font-semibold">CSV / Excel Pledged Item Import</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Upload a <code>.csv</code> or <code>.xlsx</code> file with columns: <code>itemCode</code>, <code>category</code>, <code>description</code>, <code>grossWeightLabel</code>, <code>condition</code>, <code>enteredReferenceValue</code>.
          </p>
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-medium cursor-pointer hover:bg-emerald-800">
            <Upload className="w-3.5 h-3.5" /> Select CSV / Excel File
            <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleCsvExcelImport} />
          </label>
          {importReport && (
            <div className="surface-subtle rounded-lg p-3 text-xs space-y-1">
              <div className="font-semibold">Imported: {importReport.imported} · Skipped: {importReport.skipped}</div>
              {importReport.errors.map((err, idx) => (
                <div key={idx} className="text-rose-600 dark:text-rose-400">{err}</div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'backup' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl">
          <div className="surface-card rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold">JSON Backup & Validated Restore</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Restore validates all required collections and cross-entity IDs before replacing state. Failed imports never overwrite good data.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={handleExportJson}><Download className="w-3.5 h-3.5" /> Export JSON</Button>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] text-xs font-medium cursor-pointer hover:bg-[var(--bg-subtle)]">
                <Upload className="w-3.5 h-3.5" /> Restore JSON
                <input type="file" accept=".json" className="hidden" onChange={handleImportJson} />
              </label>
            </div>
            {backupError && <p className="text-xs text-rose-600 dark:text-rose-400">{backupError}</p>}
          </div>

          <div className="surface-card rounded-xl p-5 space-y-3 border-rose-500/30">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <ShieldAlert className="w-4 h-4" />
              <h2 className="text-sm font-semibold">Reset Demo Data</h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Restores the original synthetic Tamil Nadu dataset and clears all locally added edits in this browser.
            </p>
            <Button
              variant="danger"
              onClick={() => {
                if (window.confirm('Reset all local edits and restore initial synthetic LEO PawnDesk demo data?')) {
                  state.resetDemoData()
                }
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Demo Data
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
