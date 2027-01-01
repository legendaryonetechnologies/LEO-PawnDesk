import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'

export interface ExportColumn<T extends Record<string, unknown>> {
  header: string
  accessor: (row: T) => string | number
}

export function exportRowsToCsv<T extends Record<string, unknown>>(
  filename: string,
  rows: T[],
  columns: ExportColumn<T>[],
) {
  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '')
    if (str.includes('"') || str.includes(',') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }
  const headerLine = columns.map((c) => escapeCsv(c.header)).join(',')
  const bodyLines = rows.map((r) => columns.map((c) => escapeCsv(c.accessor(r))).join(','))
  const csv = [headerLine, ...bodyLines].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function exportRowsToExcel<T extends Record<string, unknown>>(
  filename: string,
  sheetName: string,
  rows: T[],
  columns: ExportColumn<T>[],
) {
  const mapped = rows.map((r) => {
    const obj: Record<string, string | number> = {}
    for (const col of columns) {
      obj[col.header] = col.accessor(r)
    }
    return obj
  })
  const ws = XLSX.utils.json_to_sheet(mapped)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31))
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`)
}

export function exportRowsToPdf<T extends Record<string, unknown>>(params: {
  filename: string
  title: string
  subtitle: string
  companyName: string
  rows: T[]
  columns: ExportColumn<T>[]
}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })
  doc.setFontSize(14)
  doc.setTextColor(11, 107, 79) // Emerald
  doc.text(`${params.companyName} — LEO PawnDesk`, 40, 40)

  doc.setFontSize(12)
  doc.setTextColor(24, 28, 32)
  doc.text(params.title, 40, 60)

  doc.setFontSize(9)
  doc.setTextColor(104, 115, 126)
  doc.text(`${params.subtitle} · Synthetic Demo Data — Not an official financial or tax document`, 40, 76)

  autoTable(doc, {
    startY: 92,
    head: [params.columns.map((c) => c.header)],
    body: params.rows.map((r) => params.columns.map((c) => String(c.accessor(r) ?? ''))),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [22, 25, 29], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [247, 245, 240] },
  })

  const pageHeight = doc.internal.pageSize.getHeight()
  doc.setFontSize(8)
  doc.setTextColor(120, 120, 120)
  doc.text(
    'Powered by Legendary One · Where Innovation Meets Excellence · Local Browser Demo',
    40,
    pageHeight - 20,
  )

  doc.save(params.filename.endsWith('.pdf') ? params.filename : `${params.filename}.pdf`)
}
