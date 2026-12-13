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
 * Admin data table. The look (shell, rounded body card, hover) lives in the
 * shared Table primitive and the .modern-table rules in globals.css.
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
    <Table>
      <TableHeader>
        <TableRow>
          {columns.map((col) => (
            <TableHead key={col.key}>{col.label}</TableHead>
          ))}
          {hasActions && <TableHead>إجراءات</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.length === 0 ? (
          <TableRow className="is-empty">
            <TableCell colSpan={colCount}>
              <div className="flex flex-col items-center gap-3 py-12 text-[var(--color-text-secondary)]">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--table-shell)]">
                  <Inbox className="h-6 w-6" aria-hidden="true" />
                </span>
                <p className="text-sm">{emptyMessage}</p>
              </div>
            </TableCell>
          </TableRow>
        ) : (
          data.map((item, i) => (
            <TableRow key={(item._id as string) ?? i}>
              {columns.map((col) => (
                <TableCell key={col.key}>
                  {col.render ? col.render(item) : String(item[col.key] ?? '')}
                </TableCell>
              ))}
              {hasActions && (
                <TableCell>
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
  )
}
