'use client'

import { ReactNode, useEffect, useRef } from 'react'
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
  /** Extra row actions, shown before تعديل / حذف. */
  renderActions?: (item: Record<string, unknown>) => ReactNode
  emptyMessage?: string
  /** Row selection for bulk actions. Shown when both are given. */
  selectedIds?: ReadonlySet<string>
  onSelectionChange?: (ids: Set<string>) => void
  /** Accessible name for a row's checkbox, e.g. the point's name. */
  rowLabel?: (item: Record<string, unknown>) => string
}

const checkbox =
  'h-4 w-4 cursor-pointer rounded-[var(--radius-xs)] accent-[var(--color-primary)] align-middle'

/** Header checkbox that also shows the "some rows selected" state. */
function SelectAll({ checked, indeterminate, onChange }: { checked: boolean; indeterminate: boolean; onChange: (v: boolean) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate
  }, [indeterminate])
  return (
    <input
      ref={ref}
      type="checkbox"
      className={checkbox}
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      aria-label="تحديد كل الصفوف الظاهرة"
    />
  )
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
  renderActions,
  emptyMessage = 'لا توجد بيانات',
  selectedIds,
  onSelectionChange,
  rowLabel,
}: DataTableProps) {
  const hasActions = Boolean(onEdit || onDelete || renderActions)
  const selectable = Boolean(selectedIds && onSelectionChange)
  const colCount = columns.length + (hasActions ? 1 : 0) + (selectable ? 1 : 0)

  const ids = data.map((item) => String(item._id))
  const selectedCount = selectable ? ids.filter((id) => selectedIds!.has(id)).length : 0

  function toggleAll(on: boolean) {
    const next = new Set(selectedIds)
    for (const id of ids) {
      if (on) next.add(id)
      else next.delete(id)
    }
    onSelectionChange!(next)
  }

  function toggleOne(id: string, on: boolean) {
    const next = new Set(selectedIds)
    if (on) next.add(id)
    else next.delete(id)
    onSelectionChange!(next)
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          {selectable && (
            <TableHead className="w-10">
              <SelectAll
                checked={ids.length > 0 && selectedCount === ids.length}
                indeterminate={selectedCount > 0 && selectedCount < ids.length}
                onChange={toggleAll}
              />
            </TableHead>
          )}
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
            <TableRow
              key={(item._id as string) ?? i}
              data-state={selectable && selectedIds!.has(String(item._id)) ? 'selected' : undefined}
            >
              {selectable && (
                <TableCell className="w-10">
                  <input
                    type="checkbox"
                    className={checkbox}
                    checked={selectedIds!.has(String(item._id))}
                    onChange={(e) => toggleOne(String(item._id), e.target.checked)}
                    aria-label={`تحديد ${rowLabel ? rowLabel(item) : 'الصف'}`}
                  />
                </TableCell>
              )}
              {columns.map((col) => (
                <TableCell key={col.key}>
                  {col.render ? col.render(item) : String(item[col.key] ?? '')}
                </TableCell>
              ))}
              {hasActions && (
                <TableCell>
                  <div className="flex items-center gap-1">
                    {renderActions?.(item)}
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
