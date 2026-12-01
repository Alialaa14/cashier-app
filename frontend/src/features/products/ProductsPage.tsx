import { zodResolver } from '@hookform/resolvers/zod'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import {
  createProduct,
  deleteProduct,
  productsQueryOptions,
  updateProduct,
} from '../../api/resources.ts'
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx'
import { DataTable, type DataColumn } from '../../components/DataTable.tsx'
import { Money } from '../../components/Money.tsx'
import { Pagination } from '../../components/Pagination.tsx'
import { SearchInput } from '../../components/SearchInput.tsx'
import { useDebounce } from '../../hooks/useDebounce.ts'
import { normalizeEgp, sanitizeMoneyInput } from '../../lib/money.ts'
import { productSchema } from '../../lib/schemas.ts'
import type { Product } from '../../types/domain.ts'

type ProductValues = z.infer<typeof productSchema>

export function ProductsPage() {
  const queryClient = useQueryClient()
  const [searchInput, setSearchInput] = useState('')
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebounce(searchInput, 300)

  const [editing, setEditing] = useState<Product | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [deleting, setDeleting] = useState<Product | null>(null)

  const nameId = useId()
  const descId = useId()
  const priceId = useId()

  const productsQuery = useQuery({
    ...productsQueryOptions({ page, limit: 20, search: debouncedSearch }),
    placeholderData: keepPreviousData,
  })

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<ProductValues>({
    resolver: zodResolver(productSchema),
    defaultValues: { name: '', description: '', price: '' },
  })

  const saveMutation = useMutation({
    mutationFn: (values: ProductValues) => {
      const payload = {
        name: values.name.trim(),
        description: values.description.trim(),
        price: normalizeEgp(values.price),
      }
      return editing ? updateProduct(editing.id, payload) : createProduct(payload)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      setFormOpen(false)
      setEditing(null)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteProduct(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      setDeleting(null)
    },
  })

  const handleSearchChange = useCallback((value: string) => {
    setSearchInput(value)
    setPage(1)
  }, [])

  function openCreate() {
    setEditing(null)
    reset({ name: '', description: '', price: '' })
    saveMutation.reset()
    setFormOpen(true)
  }

  function openEdit(product: Product) {
    setEditing(product)
    reset({
      name: product.name,
      description: product.description ?? '',
      price: product.price,
    })
    saveMutation.reset()
    setFormOpen(true)
  }

  const priceRegistration = register('price')

  const columns: DataColumn<Product>[] = [
    {
      key: 'name',
      header: 'الخدمة',
      render: (row) => (
        <span dir="auto" className="font-semibold" style={{ color: 'var(--ink)' }}>
          {row.name}
        </span>
      ),
    },
    {
      key: 'description',
      header: 'الوصف',
      render: (row) => (
        <span dir="auto" className="text-sm" style={{ color: 'var(--muted)' }}>
          {row.description ?? '—'}
        </span>
      ),
    },
    {
      key: 'price',
      header: 'السعر',
      align: 'end',
      render: (row) => <Money amount={row.price} tone="sales" />,
    },
    {
      key: 'actions',
      header: 'إجراءات',
      align: 'end',
      render: (row) => (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => openEdit(row)}
            className="nc-control border px-3 text-xs font-semibold"
            style={{ borderColor: 'var(--line)', color: 'var(--text)' }}
          >
            تعديل
          </button>
          <button
            type="button"
            onClick={() => {
              deleteMutation.reset()
              setDeleting(row)
            }}
            className="nc-control border px-3 text-xs font-semibold"
            style={{ borderColor: 'var(--line)', color: 'var(--danger)' }}
          >
            حذف
          </button>
        </div>
      ),
    },
  ]

  const rows = productsQuery.data?.data ?? []
  const meta = productsQuery.data?.meta

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--ink)' }}>
            الخدمات والأسعار
          </h1>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            إدارة خدمات الصالون والأسعار بالجنيه المصري (ج.م).
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="nc-control px-5 text-sm font-bold text-white"
          style={{ backgroundColor: 'var(--ink)' }}
        >
          إضافة خدمة
        </button>
      </div>

      <div className="nc-card p-4">
        <SearchInput
          label="بحث في الخدمات"
          placeholder="ابحث باسم الخدمة أو الوصف…"
          value={searchInput}
          onChange={handleSearchChange}
        />
      </div>

      <DataTable
        columns={columns}
        data={rows}
        getRowKey={(row) => row.id}
        isLoading={productsQuery.isLoading}
        error={
          productsQuery.isError
            ? productsQuery.error instanceof Error
              ? productsQuery.error.message
              : 'تعذر تحميل الخدمات'
            : null
        }
        onRetry={() => void productsQuery.refetch()}
        emptyTitle="لا توجد خدمات"
        emptyDescription="أضف أول خدمة أو جرّب كلمة بحث أخرى."
        footer={
          meta ? (
            <Pagination
              page={page}
              totalPages={meta.totalPages}
              total={meta.total}
              onPageChange={setPage}
              isFetching={productsQuery.isFetching}
            />
          ) : null
        }
      />

      {formOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
          onClick={() => !saveMutation.isPending && setFormOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editing ? 'تعديل خدمة' : 'إضافة خدمة'}
            className="nc-card w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold" style={{ color: 'var(--ink)' }}>
              {editing ? 'تعديل خدمة' : 'إضافة خدمة'}
            </h2>

            <form
              onSubmit={handleSubmit((values) => saveMutation.mutate(values))}
              className="mt-4 space-y-4"
              noValidate
            >
              {saveMutation.isError ? (
                <div
                  role="alert"
                  className="rounded-xl border px-3 py-2 text-xs font-medium"
                  style={{ borderColor: 'var(--danger)', backgroundColor: '#fef3f2', color: 'var(--danger)' }}
                >
                  {saveMutation.error instanceof Error ? saveMutation.error.message : 'تعذر حفظ الخدمة'}
                </div>
              ) : null}

              <div>
                <label htmlFor={nameId} className="mb-1 block text-sm font-semibold">
                  اسم الخدمة
                </label>
                <input
                  id={nameId}
                  type="text"
                  dir="auto"
                  {...register('name')}
                  className="nc-control w-full border px-3.5 text-sm"
                  style={{ borderColor: errors.name ? 'var(--danger)' : 'var(--line)' }}
                />
                {errors.name ? (
                  <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                    {errors.name.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor={priceId} className="mb-1 block text-sm font-semibold">
                  السعر (ج.م)
                </label>
                <input
                  id={priceId}
                  type="text"
                  dir="ltr"
                  inputMode="decimal"
                  placeholder="80.00"
                  name={priceRegistration.name}
                  ref={priceRegistration.ref}
                  onBlur={priceRegistration.onBlur}
                  onChange={(e) => {
                    const sanitized = sanitizeMoneyInput(e.target.value)
                    e.target.value = sanitized
                    setValue('price', sanitized, { shouldValidate: true })
                  }}
                  className="nc-control tabular-nums w-full border px-3.5 text-sm font-semibold"
                  style={{ borderColor: errors.price ? 'var(--danger)' : 'var(--line)' }}
                />
                {errors.price ? (
                  <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                    {errors.price.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor={descId} className="mb-1 block text-sm font-semibold">
                  الوصف (اختياري)
                </label>
                <input
                  id={descId}
                  type="text"
                  dir="auto"
                  {...register('description')}
                  className="nc-control w-full border px-3.5 text-sm"
                  style={{ borderColor: errors.description ? 'var(--danger)' : 'var(--line)' }}
                />
                {errors.description ? (
                  <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                    {errors.description.message}
                  </p>
                ) : null}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={saveMutation.isPending}
                  onClick={() => setFormOpen(false)}
                  className="nc-control border px-4 text-sm font-semibold"
                  style={{ borderColor: 'var(--line)' }}
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="nc-control px-5 text-sm font-bold text-white disabled:opacity-50"
                  style={{ backgroundColor: 'var(--ink)' }}
                >
                  {saveMutation.isPending ? 'جاري الحفظ…' : 'حفظ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="حذف الخدمة"
        description={
          deleting
            ? `هل تريد حذف "${deleting.name}" من القائمة النشطة؟ ستظل الفواتير السابقة محتفظة ببياناتها.`
            : ''
        }
        confirmLabel="حذف"
        isPending={deleteMutation.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  )
}
