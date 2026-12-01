import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { createExpense, deleteExpense, getExpenses, updateExpense } from '../../api/resources.ts'
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx'
import { DataTable, type DataColumn } from '../../components/DataTable.tsx'
import { Money } from '../../components/Money.tsx'
import { SearchInput } from '../../components/SearchInput.tsx'
import { useDebounce } from '../../hooks/useDebounce.ts'
import { cachePolicy } from '../../lib/cache.ts'
import { cairoDateKey, formatCairo } from '../../lib/dates.ts'
import { normalizeEgp, sanitizeMoneyInput } from '../../lib/money.ts'
import { expenseSchema } from '../../lib/schemas.ts'
import type { Expense } from '../../types/domain.ts'

type ExpenseValues = z.infer<typeof expenseSchema>

function todayCairoDate(): string {
  return cairoDateKey(new Date().toISOString())
}

export function ExpensesPage() {
  const queryClient = useQueryClient()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Expense | null>(null)
  const [deleting, setDeleting] = useState<Expense | null>(null)
  const [searchInput, setSearchInput] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const debouncedSearch = useDebounce(searchInput, 300)

  const titleId = useId()
  const amountId = useId()
  const spentAtId = useId()
  const noteId = useId()
  const fromId = useId()
  const toId = useId()

  const expenseQueryParams = { search: debouncedSearch, from, to }
  const expensesQuery = useQuery({
    queryKey: ['expenses', expenseQueryParams] as const,
    queryFn: () => getExpenses(expenseQueryParams),
    ...cachePolicy.expenses,
  })

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<ExpenseValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: { title: '', amount: '', note: '', spentAt: todayCairoDate() },
  })

  const saveMutation = useMutation({
    mutationFn: (values: ExpenseValues) => {
      const payload = {
        title: values.title.trim(),
        amount: normalizeEgp(values.amount),
        note: values.note.trim(),
        spentAt: `${values.spentAt}T12:00:00.000Z`,
      }
      return editing ? updateExpense(editing.id, payload) : createExpense(payload)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['expenses'] })
      void queryClient.invalidateQueries({ queryKey: ['report-income'] })
      setFormOpen(false)
      setEditing(null)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteExpense,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['expenses'] })
      void queryClient.invalidateQueries({ queryKey: ['report-income'] })
      setDeleting(null)
    },
  })

  function openCreate() {
    setEditing(null)
    reset({ title: '', amount: '', note: '', spentAt: todayCairoDate() })
    saveMutation.reset()
    setFormOpen(true)
  }

  function openEdit(expense: Expense) {
    setEditing(expense)
    reset({
      title: expense.title,
      amount: expense.amount,
      note: expense.note ?? '',
      spentAt: cairoDateKey(expense.spentAt),
    })
    saveMutation.reset()
    setFormOpen(true)
  }

  const amountRegistration = register('amount')

  const columns: DataColumn<Expense>[] = [
    {
      key: 'title',
      header: 'المصروف',
      render: (row) => (
        <div>
          <p dir="auto" className="font-semibold" style={{ color: 'var(--ink)' }}>
            {row.title}
          </p>
          {row.note ? (
            <p dir="auto" className="text-xs" style={{ color: 'var(--muted)' }}>
              {row.note}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'spentAt',
      header: 'التاريخ',
      render: (row) => (
        <span className="tabular-nums text-xs" style={{ color: 'var(--muted)' }}>
          {formatCairo(row.spentAt)}
        </span>
      ),
    },
    {
      key: 'amount',
      header: 'المبلغ',
      align: 'end',
      render: (row) => <Money amount={row.amount} tone="danger" />,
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
            onClick={() => setDeleting(row)}
            className="nc-control border px-3 text-xs font-semibold"
            style={{ borderColor: 'var(--line)', color: 'var(--danger)' }}
          >
            حذف
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--ink)' }}>
            المصروفات
          </h1>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            تسجيل المستلزمات والإيجار والمصروفات اليومية بالجنيه المصري.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="nc-control px-5 text-sm font-bold text-white"
          style={{ backgroundColor: 'var(--ink)' }}
        >
          إضافة مصروف
        </button>
      </div>

      <div className="nc-card grid grid-cols-1 gap-4 p-4 md:grid-cols-12">
        <div className="md:col-span-6">
          <SearchInput
            label="بحث في المصروفات"
            placeholder="ابحث بالعنوان أو الملاحظات…"
            value={searchInput}
            onChange={setSearchInput}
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
            onChange={(e) => setFrom(e.target.value)}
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
            onChange={(e) => setTo(e.target.value)}
            className="nc-control w-full border px-3 text-sm"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)' }}
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={expensesQuery.data ?? []}
        getRowKey={(row) => row.id}
        isLoading={expensesQuery.isLoading}
        error={
          expensesQuery.isError
            ? expensesQuery.error instanceof Error
              ? expensesQuery.error.message
              : 'تعذر تحميل المصروفات'
            : null
        }
        onRetry={() => void expensesQuery.refetch()}
        emptyTitle="لا توجد مصروفات مسجلة"
        emptyDescription="أضف المصروفات ليتم احتسابها في تقرير الدخل."
      />

      {formOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
          onClick={() => !saveMutation.isPending && setFormOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editing ? 'تعديل مصروف' : 'إضافة مصروف'}
            className="nc-card w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold" style={{ color: 'var(--ink)' }}>
              {editing ? 'تعديل مصروف' : 'إضافة مصروف'}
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
                  {saveMutation.error instanceof Error ? saveMutation.error.message : 'تعذر حفظ المصروف'}
                </div>
              ) : null}

              <div>
                <label htmlFor={titleId} className="mb-1 block text-sm font-semibold">
                  البند
                </label>
                <input
                  id={titleId}
                  type="text"
                  dir="auto"
                  {...register('title')}
                  className="nc-control w-full border px-3.5 text-sm"
                  style={{ borderColor: errors.title ? 'var(--danger)' : 'var(--line)' }}
                />
                {errors.title ? (
                  <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                    {errors.title.message}
                  </p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor={amountId} className="mb-1 block text-sm font-semibold">
                    المبلغ (ج.م)
                  </label>
                  <input
                    id={amountId}
                    type="text"
                    dir="ltr"
                    inputMode="decimal"
                    placeholder="150.00"
                    name={amountRegistration.name}
                    ref={amountRegistration.ref}
                    onBlur={amountRegistration.onBlur}
                    onChange={(e) => {
                      const sanitized = sanitizeMoneyInput(e.target.value)
                      e.target.value = sanitized
                      setValue('amount', sanitized, { shouldValidate: true })
                    }}
                    className="nc-control tabular-nums w-full border px-3.5 text-sm font-semibold"
                    style={{ borderColor: errors.amount ? 'var(--danger)' : 'var(--line)' }}
                  />
                  {errors.amount ? (
                    <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                      {errors.amount.message}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor={spentAtId} className="mb-1 block text-sm font-semibold">
                    التاريخ
                  </label>
                  <input
                    id={spentAtId}
                    type="date"
                    {...register('spentAt')}
                    className="nc-control w-full border px-3.5 text-sm"
                    style={{ borderColor: errors.spentAt ? 'var(--danger)' : 'var(--line)' }}
                  />
                  {errors.spentAt ? (
                    <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                      {errors.spentAt.message}
                    </p>
                  ) : null}
                </div>
              </div>

              <div>
                <label htmlFor={noteId} className="mb-1 block text-sm font-semibold">
                  ملاحظة (اختياري)
                </label>
                <input
                  id={noteId}
                  type="text"
                  dir="auto"
                  {...register('note')}
                  className="nc-control w-full border px-3.5 text-sm"
                  style={{ borderColor: 'var(--line)' }}
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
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
        title="حذف المصروف"
        description={deleting ? `هل تريد حذف المصروف "${deleting.title}"؟` : ''}
        confirmLabel="حذف"
        isPending={deleteMutation.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  )
}
