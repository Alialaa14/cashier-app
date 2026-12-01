type PaginationProps = {
  page: number
  totalPages: number
  total?: number
  onPageChange: (nextPage: number) => void
  isFetching?: boolean
}

export function Pagination({
  page,
  totalPages,
  total,
  onPageChange,
  isFetching = false,
}: PaginationProps) {
  const safeTotalPages = Math.max(totalPages, 1)

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3"
      style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)' }}
    >
      <div className="tabular-nums text-sm" style={{ color: 'var(--muted)' }}>
        صفحة <span className="font-semibold" style={{ color: 'var(--text)' }}>{page}</span> من{' '}
        <span className="font-semibold" style={{ color: 'var(--text)' }}>{safeTotalPages}</span>
        {typeof total === 'number' ? <span> ({total} إجمالي)</span> : null}
        {isFetching ? <span className="ms-2 text-xs">جاري التحديث…</span> : null}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="nc-control border px-4 text-sm font-semibold transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--line)',
            color: 'var(--text)',
          }}
        >
          السابق
        </button>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= safeTotalPages}
          className="nc-control border px-4 text-sm font-semibold transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--line)',
            color: 'var(--text)',
          }}
        >
          التالي
        </button>
      </div>
    </div>
  )
}
