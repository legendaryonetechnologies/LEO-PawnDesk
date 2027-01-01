import { format, parseISO } from 'date-fns'

export function formatDateSafe(
  iso: string | undefined,
  pattern: 'dd MMM yyyy' | 'yyyy-MM-dd' | 'dd/MM/yyyy' = 'dd MMM yyyy',
): string {
  if (!iso) return '—'
  try {
    const parsed = parseISO(iso)
    if (Number.isNaN(parsed.getTime())) return iso
    return format(parsed, pattern)
  } catch {
    return iso
  }
}

export function formatDateTimeSafe(iso: string | undefined): string {
  if (!iso) return '—'
  try {
    const parsed = parseISO(iso)
    if (Number.isNaN(parsed.getTime())) return iso
    return format(parsed, 'dd MMM yyyy, HH:mm')
  } catch {
    return iso
  }
}

export function downloadTextFile(content: string, filename: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
