import { useState } from 'react'
import { Check, Copy, MessageSquareText, Plus, Send } from 'lucide-react'
import { Button, Field, inputClass, PageHeader, selectClass, StatusBadge } from '../components/ui/Primitives'
import type { CommunicationDraft } from '../domain/types'
import { usePawnDeskStore } from '../store/usePawnDeskStore'
import { formatDateTimeSafe } from '../utils/formatters'

export function CommunicationsPage() {
  const state = usePawnDeskStore()
  const { settings, branches, customers, activeBranchId } = state
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const [eventType, setEventType] = useState<CommunicationDraft['eventType']>('Renewal Due')
  const [recipientAlias, setRecipientAlias] = useState(customers[0]?.aliasName ?? 'Demo Customer Alias')
  const [relatedRef, setRelatedRef] = useState(state.pledges[0]?.loanRecordId ?? 'LD-DEMO-001')
  const [branchId, setBranchId] = useState(activeBranchId === 'ALL' ? branches[0]?.id ?? '' : activeBranchId)
  const [body, setBody] = useState(() =>
    settings.notificationTemplates['Renewal Due']
      .replace('{{alias}}', customers[0]?.aliasName ?? 'Demo Alias')
      .replace('{{ref}}', state.pledges[0]?.loanRecordId ?? 'LD-DEMO-001')
      .replace('{{branch}}', branches[0]?.name ?? 'Demo Branch'),
  )

  const applyTemplate = (ev: CommunicationDraft['eventType'], alias: string, ref: string, bId: string) => {
    const bName = branches.find((b) => b.id === bId)?.name ?? 'Demo Branch'
    setEventType(ev)
    setBody(
      settings.notificationTemplates[ev]
        .replace('{{alias}}', alias)
        .replace('{{ref}}', ref)
        .replace('{{branch}}', bName),
    )
  }

  const handleSave = (status: 'Draft' | 'Simulated Sent') => {
    state.createCommunicationDraft({
      branchId,
      recipientAlias,
      channel: 'WhatsApp Demo',
      eventType,
      relatedRef,
      messageBody: body,
      status,
    })
    state.addToast(
      status === 'Simulated Sent' ? 'info' : 'success',
      status === 'Simulated Sent' ? 'Marked Simulated Sent (local only)' : 'Draft saved locally',
      'No real WhatsApp message was sent.',
    )
  }

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Communications (Local Demo)"
        subtitle="WhatsApp notification demo draft preview. Never sends actual messages or connects to external messaging services."
        badge="Simulated only"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="surface-card rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquareText className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <h2 className="text-sm font-semibold">WhatsApp Notification Demo Composer</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Event Template">
              <select
                value={eventType}
                onChange={(e) => applyTemplate(e.target.value as CommunicationDraft['eventType'], recipientAlias, relatedRef, branchId)}
                className={selectClass}
              >
                {Object.keys(settings.notificationTemplates).map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </Field>
            <Field label="Branch">
              <select
                value={branchId}
                onChange={(e) => {
                  setBranchId(e.target.value)
                  applyTemplate(eventType, recipientAlias, relatedRef, e.target.value)
                }}
                className={selectClass}
              >
                {branches.map((b) => <option key={b.id} value={b.id}>{b.code} · {b.name}</option>)}
              </select>
            </Field>
            <Field label="Fictional Recipient Alias">
              <input value={recipientAlias} onChange={(e) => setRecipientAlias(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Related Reference">
              <input value={relatedRef} onChange={(e) => setRelatedRef(e.target.value)} className={inputClass} />
            </Field>
          </div>

          <Field label="Editable Demo Message Body" hint="Always keep messages free of real personal phone numbers or sensitive data.">
            <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} className={inputClass} />
          </Field>

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => handleSave('Draft')}>
              <Plus className="w-3.5 h-3.5" /> Save Draft
            </Button>
            <Button variant="primary" onClick={() => handleSave('Simulated Sent')}>
              <Send className="w-3.5 h-3.5" /> Mark Simulated Sent
            </Button>
          </div>
        </div>

        <div className="surface-card rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold">Local Draft & Simulated Log ({state.communications.length})</h2>
          <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
            {state.communications.map((c) => (
              <div key={c.id} className="surface-subtle rounded-lg p-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{c.recipientAlias} · {c.relatedRef}</span>
                  <StatusBadge label={c.status} />
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">{c.messageBody}</p>
                <div className="flex items-center justify-between pt-1 text-[10px] text-[var(--text-muted)]">
                  <span>{c.eventType} · {formatDateTimeSafe(c.createdAt)}</span>
                  <button
                    type="button"
                    onClick={() => copyText(c.id, c.messageBody)}
                    className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    {copiedId === c.id ? <><Check className="w-3 h-3" /> Copied</> : <><Copy className="w-3 h-3" /> Copy</>}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
