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
}

export default function DataTable({
  columns,
  data,
  onEdit,
  onDelete,
}: DataTableProps) {
  const hasActions = Boolean(onEdit || onDelete)
  return (
    <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      <Table>
        <TableHeader>
          <TableRow className="border-[var(--color-border)] bg-[var(--color-background)] hover:bg-[var(--color-background)]">
            {columns.map((col) => (
              <TableHead
                key={col.key}
                className="px-4 py-3 text-right text-xs font-semibold text-[var(--color-text-secondary)]"
              >
                {col.label}
              </TableHead>
            ))}
            {hasActions && (
              <TableHead className="px-4 py-3 text-right text-xs font-semibold text-[var(--color-text-secondary)]">
                إجراءات
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell
                colSpan={columns.length + (hasActions ? 1 : 0)}
                className="py-12 text-center text-[var(--color-text-secondary)]"
              >
                <div className="flex flex-col items-center gap-2">
                  <Inbox className="h-8 w-8 opacity-50" aria-hidden="true" />
                  <span className="text-sm">لا توجد بيانات</span>
                </div>
              </TableCell>
            </TableRow>
          ) : (
            data.map((item, i) => (
              <TableRow
                key={i}
                className="border-[var(--color-border)] transition-colors hover:bg-[var(--color-background)]"
              >
                {columns.map((col) => (
                  <TableCell key={col.key} className="px-4 py-3 text-[var(--color-text)]">
                    {col.render ? col.render(item) : String(item[col.key] ?? '')}
                  </TableCell>
                ))}
                {hasActions && (
                  <TableCell className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {onEdit && (
                        <button
                          type="button"
                          onClick={() => onEdit(item)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          تعديل
                        </button>
                      )}
                      {onDelete && (
                        <button
                          type="button"
                          onClick={() => onDelete(item)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-error)] transition-colors hover:border-[var(--color-error)] hover:bg-[var(--color-error-soft)]"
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
  )
}
