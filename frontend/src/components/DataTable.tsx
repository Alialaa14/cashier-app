import type { ReactNode } from 'react'
import { Spinner } from './Loader.tsx'

export type DataColumn<T> = {
  key: string
  header: string
  align?: 'start' | 'end'
  className?: string
  render: (row: T) => ReactNode
}

type DataTableProps<T> = {
  columns: DataColumn<T>[]
  data: T[]
  getRowKey: (row: T) => string | number
  isLoading?: boolean
  error?: string | null
  onRetry?: () => void
  emptyTitle?: string
  emptyDescription?: string
  onRowClick?: (row: T) => void
  footer?: ReactNode
}

export function DataTable<T>({
  columns,
  data,
  getRowKey,
  isLoading = false,
  error = null,
  onRetry,
  emptyTitle = 'لا توجد بيانات',
  emptyDescription = 'جرّب تغيير البحث أو إضافة عنصر جديد.',
  onRowClick,
  footer,
}: DataTableProps<T>) {
  if (isLoading) {
    return (
      <div className="nc-card flex flex-col items-center justify-center gap-2.5 p-8 text-center" role="status" aria-live="polite">
        <span style={{ color: 'var(--accent)' }}>
          <Spinner size="md" />
        </span>
        <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>
          جاري التحميل…
        </p>
      </div>
    )
  }

  if (error) {
    return (
      <div
        className="nc-card flex flex-wrap items-center justify-between gap-4 p-6"
        role="alert"
        style={{ borderColor: 'var(--danger)' }}
      >
        <div>
          <p className="text-sm font-semibold" style={{ color: 'var(--danger)' }}>
            تعذر تحميل البيانات
          </p>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            {error}
          </p>
        </div>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="nc-control px-4 text-sm font-semibold text-white"
            style={{ backgroundColor: 'var(--ink)' }}
          >
            إعادة المحاولة
          </button>
        ) : null}
      </div>
    )
  }

  if (data.length === 0) {
    return (
      <div className="nc-card overflow-hidden">
        <div className="p-10 text-center">
          <p className="text-base font-semibold" style={{ color: 'var(--text)' }}>
            {emptyTitle}
          </p>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            {emptyDescription}
          </p>
        </div>
        {footer}
      </div>
    )
  }

  return (
    <div className="nc-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-start text-sm">
          <thead>
            <tr className="border-b" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)' }}>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`px-4 py-3.5 text-xs font-bold ${
                    col.align === 'end' ? 'text-end' : 'text-start'
                  } ${col.className ?? ''}`}
                  style={{ color: 'var(--muted)' }}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr
                key={getRowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`border-b transition-colors last:border-b-0 ${onRowClick ? 'cursor-pointer hover:bg-[#eff4ff]' : 'hover:bg-[#f9fafb]'}`}
                style={{ borderColor: 'var(--line)' }}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-4 py-3.5 align-middle ${
                      col.align === 'end' ? 'text-end' : 'text-start'
                    } ${col.className ?? ''}`}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {footer}
    </div>
  )
}
