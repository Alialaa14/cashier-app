import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useCallback, useId, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getReceipts } from '../../api/resources.ts'
import { DataTable, type DataColumn } from '../../components/DataTable.tsx'
import { Money } from '../../components/Money.tsx'
import { Pagination } from '../../components/Pagination.tsx'
import { SearchInput } from '../../components/SearchInput.tsx'
import { useDebounce } from '../../hooks/useDebounce.ts'
import { cachePolicy } from '../../lib/cache.ts'
import { formatCairo } from '../../lib/dates.ts'
import type { Receipt } from '../../types/domain.ts'

export function ReceiptsPage() {
  const navigate = useNavigate()
  const fromId = useId()
  const toId = useId()

  const [searchInput, setSearchInput] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebounce(searchInput, 300)

  const query = { page, limit: 20, search: debouncedSearch, from, to }

  const receiptsQuery = useQuery({
    queryKey: ['receipts', query] as const,
    queryFn: () => getReceipts(query),
    ...cachePolicy.receipts,
    placeholderData: keepPreviousData,
  })

  const handleSearchChange = useCallback((value: string) => {
    setSearchInput(value)
    setPage(1)
  }, [])

  const columns: DataColumn<Receipt>[] = [
    {
      key: 'receiptNo',
      header: 'رقم الفاتورة',
      render: (row) => (
        <span className="tabular-nums font-bold" style={{ color: 'var(--ink)' }}>
          #{row.receiptNo}
        </span>
      ),
    },
    {
      key: 'createdAt',
      header: 'التاريخ',
      render: (row) => (
        <span className="tabular-nums text-xs" style={{ color: 'var(--muted)' }}>
          {formatCairo(row.createdAt)}
        </span>
      ),
    },
    {
      key: 'customerName',
      header: 'العميل',
      render: (row) => (
        <span dir="auto" className="text-sm">
          {row.customerName ?? 'عميل نقدي'}
        </span>
      ),
    },
    {
      key: 'paymentMethod',
      header: 'الدفع',
      render: (row) => (
        <span className="text-xs font-semibold">
          {row.paymentMethod === 'card' ? 'بطاقة' : 'نقدي'}
        </span>
      ),
    },
    {
      key: 'items',
      header: 'الخدمات',
      render: (row) => (
        <span className="tabular-nums text-xs" style={{ color: 'var(--muted)' }}>
          {row.items.length}
        </span>
      ),
    },
    {
      key: 'updatedAt',
      header: 'آخر تعديل',
      render: (row) =>
        row.updatedAt ? (
          <div>
            <span className="tabular-nums block text-xs" style={{ color: 'var(--text)' }}>
              {formatCairo(row.updatedAt)}
            </span>
            {row.updatedBy ? (
              <span dir="auto" className="block text-[11px]" style={{ color: 'var(--muted)' }}>
                {row.updatedBy.fullName}
              </span>
            ) : null}
          </div>
        ) : (
          <span className="text-xs" style={{ color: 'var(--muted)' }}>
            —
          </span>
        ),
    },
    {
      key: 'total',
      header: 'الإجمالي',
      align: 'end',
      render: (row) => <Money amount={row.total} tone="sales" />,
    },
    {
      key: 'actions',
      header: 'إجراءات',
      align: 'end',
      render: (row) => (
        <div className="flex justify-end gap-2">
          <Link
            to={`/receipts/${row.id}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex min-h-[36px] items-center rounded-xl border px-3 text-xs font-semibold"
            style={{ borderColor: 'var(--line)', color: 'var(--accent)' }}
          >
            عرض
          </Link>
          <Link
            to={`/receipts/${row.id}/edit`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex min-h-[36px] items-center rounded-xl border px-3 text-xs font-semibold"
            style={{ borderColor: 'var(--line)', color: 'var(--text)' }}
          >
            تعديل
          </Link>
        </div>
      ),
    },
  ]

  const rows = receiptsQuery.data?.data ?? []
  const meta = receiptsQuery.data?.meta

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--ink)' }}>
            سجل الفواتير
          </h1>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            استعراض الفواتير السابقة، البحث بالتاريخ أو العميل، وإعادة الطباعة.
          </p>
        </div>
        <Link
          to="/receipts/new"
          className="nc-control inline-flex items-center px-5 text-sm font-bold text-white"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          فاتورة جديدة
        </Link>
      </div>

      <div className="nc-card grid grid-cols-1 gap-4 p-4 md:grid-cols-12">
        <div className="md:col-span-6">
          <SearchInput
            label="بحث في الفواتير"
            placeholder="ابحث برقم الفاتورة أو العميل أو الخدمة…"
            value={searchInput}
            onChange={handleSearchChange}
          />
        </div>
        <div className="md:col-span-3">
          <label htmlFor={fromId} className="mb-1.5 block text-sm font-semibold" style={{ color: 'var(--text)' }}>
            من تاريخ
          </label>
          <input
            id={fromId}
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value)
              setPage(1)
            }}
            className="nc-control w-full border px-3 text-sm"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)' }}
          />
        </div>
        <div className="md:col-span-3">
          <label htmlFor={toId} className="mb-1.5 block text-sm font-semibold" style={{ color: 'var(--text)' }}>
            إلى تاريخ
          </label>
          <input
            id={toId}
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value)
              setPage(1)
            }}
            className="nc-control w-full border px-3 text-sm"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)' }}
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        getRowKey={(row) => row.id}
        isLoading={receiptsQuery.isLoading}
        error={
          receiptsQuery.isError
            ? receiptsQuery.error instanceof Error
              ? receiptsQuery.error.message
              : 'تعذر تحميل الفواتير'
            : null
        }
        onRetry={() => void receiptsQuery.refetch()}
        emptyTitle="لا توجد فواتير"
        emptyDescription="ستظهر الفواتير المكتملة هنا."
        onRowClick={(row) => navigate(`/receipts/${row.id}`)}
        footer={
          meta ? (
            <Pagination
              page={page}
              totalPages={meta.totalPages}
              total={meta.total}
              onPageChange={setPage}
              isFetching={receiptsQuery.isFetching}
            />
          ) : null
        }
      />
    </div>
  )
}
