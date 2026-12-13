'use client'

import { ReactNode } from 'react'
import { Inbox, Pencil, Trash2 } from 'lucide-react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

interface Column {
  key: string
  label: string
  render?: (item: Record<string, unknown>) => ReactNode
}

interface DataTableProps {
  columns: Column[]
  data: Record<string, unknown>[]
  onEdit?: (item: Record<string, unknown>) => void
  onDelete?: (item: Record<string, unknown>) => void
  emptyMessage?: string
}

/*
 * Admin data table. Style follows the reference: a muted header with column
 * dividers, thin row dividers, a soft hover, and quiet ghost action buttons.
 */
export default function DataTable({
  columns,
  data,
  onEdit,
  onDelete,
  emptyMessage = 'لا توجد بيانات',
}: DataTableProps) {
  const hasActions = Boolean(onEdit || onDelete)
  const colCount = columns.length + (hasActions ? 1 : 0)

  return (
    // Rounded body panel on a tinted frame. The inner box clips the header and rows to its corners.
    <div className="rounded-[var(--radius-lg)] bg-[var(--color-background)] p-2">
      <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      <Table>
        <TableHeader>
          <TableRow className="border-[var(--color-border)] bg-[var(--color-background)] hover:bg-[var(--color-background)]">
            {columns.map((col) => (
              <TableHead
                key={col.key}
                className="h-11 border-s border-[var(--color-border)] px-4 text-right text-xs font-medium text-[var(--color-text-secondary)] first:border-s-0"
              >
                {col.label}
              </TableHead>
            ))}
            {hasActions && (
              <TableHead className="h-11 border-s border-[var(--color-border)] px-4 text-right text-xs font-medium text-[var(--color-text-secondary)] first:border-s-0">
                إجراءات
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={colCount} className="py-16 text-center">
                <div className="flex flex-col items-center gap-3 text-[var(--color-text-secondary)]">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-background)]">
                    <Inbox className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <p className="text-sm">{emptyMessage}</p>
                </div>
              </TableCell>
            </TableRow>
          ) : (
            data.map((item, i) => (
              <TableRow
                key={(item._id as string) ?? i}
                className="border-[var(--color-border)] transition-colors hover:bg-[var(--color-background)]"
              >
                {columns.map((col) => (
                  <TableCell
                    key={col.key}
                    className="px-4 py-3.5 align-middle text-sm text-[var(--color-text)]"
                  >
                    {col.render ? col.render(item) : String(item[col.key] ?? '')}
                  </TableCell>
                ))}
                {hasActions && (
                  <TableCell className="px-4 py-3.5 align-middle">
                    <div className="flex items-center gap-1">
                      {onEdit && (
                        <button
                          type="button"
                          onClick={() => onEdit(item)}
                          className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-primary)] transition-colors hover:bg-[var(--color-primary-soft)]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          تعديل
                        </button>
                      )}
                      {onDelete && (
                        <button
                          type="button"
                          onClick={() => onDelete(item)}
                          className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-error)] transition-colors hover:bg-[var(--color-error-soft)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          حذف
                        </button>
                      )}
                    </div>
                  </TableCell>
                )}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
      </div>
    </div>
  )
}
