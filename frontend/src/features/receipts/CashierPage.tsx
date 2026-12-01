import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  createReceipt,
  logReceiptPrint,
  productsQueryOptions,
  updateReceipt,
} from '../../api/resources.ts'
import { Money } from '../../components/Money.tsx'
import { Pagination } from '../../components/Pagination.tsx'
import { Receipt } from '../../components/Receipt.tsx'
import { SearchInput } from '../../components/SearchInput.tsx'
import { useCart } from '../../hooks/useCart.ts'
import { useDebounce } from '../../hooks/useDebounce.ts'
import { calculateChange, formatEgp, normalizeEgp, sanitizeMoneyInput } from '../../lib/money.ts'
import { printReceipt } from '../../lib/print.ts'
import type { Product, Receipt as ReceiptType } from '../../types/domain.ts'

type CashierPageProps = {
  editingReceipt?: ReceiptType
}

export function CashierPage({ editingReceipt }: CashierPageProps = {}) {
  const isEditing = Boolean(editingReceipt)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const searchRef = useRef<HTMLInputElement | null>(null)
  const customerId = useId()
  const discountId = useId()
  const receivedId = useId()

  const [searchInput, setSearchInput] = useState('')
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebounce(searchInput, 300)

  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card'>(() =>
    editingReceipt?.paymentMethod === 'card' ? 'card' : 'cash',
  )
  const [amountReceived, setAmountReceived] = useState(() =>
    editingReceipt && editingReceipt.paymentMethod === 'cash' ? editingReceipt.amountReceived : '',
  )
  const [customerName, setCustomerName] = useState(() => editingReceipt?.customerName ?? '')
  const [completedReceipt, setCompletedReceipt] = useState<ReceiptType | null>(null)
  const pendingAutoPrintIdRef = useRef<number | null>(null)
  const [isPrinting, setIsPrinting] = useState(false)
  const [printError, setPrintError] = useState<string | null>(null)

  const initialCart = useMemo(
    () =>
      editingReceipt
        ? {
            items: editingReceipt.items
              .filter((item): item is typeof item & { productId: number } => item.productId !== null)
              .map((item) => ({
                productId: item.productId,
                name: item.nameSnapshot,
                unitPrice: item.unitPrice,
                qty: 1 as const,
              })),
            discount: editingReceipt.discount,
          }
        : undefined,
    [editingReceipt],
  )

  const {
    items,
    discount,
    idempotencyKey,
    totals,
    addItem,
    toggleItem,
    removeItem,
    setDiscount,
    clear,
  } = useCart(initialCart)

  const productsQuery = useQuery({
    ...productsQueryOptions({ page, limit: 20, search: debouncedSearch }),
    placeholderData: keepPreviousData,
  })

  const products = productsQuery.data?.data ?? []
  const meta = productsQuery.data?.meta
  const selectedIds = useMemo(() => new Set(items.map((item) => item.productId)), [items])

  const handleSearchChange = useCallback((next: string) => {
    setSearchInput(next)
    setPage(1)
  }, [])

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && products.length > 0) {
      event.preventDefault()
      addItem(products[0])
      setCompletedReceipt(null)
      setPrintError(null)
    }
  }

  const changeState = useMemo(() => {
    if (items.length === 0 || totals.error) {
      return { change: '0.00', error: null as string | null }
    }
    if (paymentMethod === 'card') {
      return { change: '0.00', error: null as string | null }
    }
    if (!amountReceived.trim() || amountReceived.trim() === '.') {
      return { change: '0.00', error: 'أدخل المبلغ المدفوع' }
    }
    try {
      const change = calculateChange(totals.total, amountReceived)
      return { change, error: null as string | null }
    } catch (error) {
      return {
        change: '0.00',
        error: error instanceof Error ? error.message : 'تحقق من المبلغ المدفوع',
      }
    }
  }, [items.length, totals.error, totals.total, paymentMethod, amountReceived])

  const triggerPrint = useCallback(async (receipt: ReceiptType) => {
    setPrintError(null)
    setIsPrinting(true)
    try {
      await printReceipt()
      try {
        const updated = await logReceiptPrint(receipt.id)
        setCompletedReceipt(updated)
      } catch {
        // Printing succeeded; logging reprint failure shouldn't block the counter.
      }
    } catch (error) {
      setPrintError(
        error instanceof Error ? error.message : 'تعذرت الطباعة. تم حفظ الفاتورة — يمكنك إعادة المحاولة.',
      )
    } finally {
      setIsPrinting(false)
    }
  }, [])

  // Wait until React commits <Receipt id="receipt" /> to the DOM before opening the print dialog.
  useEffect(() => {
    if (completedReceipt && pendingAutoPrintIdRef.current === completedReceipt.id) {
      pendingAutoPrintIdRef.current = null
      void triggerPrint(completedReceipt)
    }
  }, [completedReceipt, triggerPrint])

  const payMutation = useMutation({
    mutationFn: () => {
      const normalizedDiscount = discount.trim() && discount.trim() !== '.' ? normalizeEgp(discount) : '0.00'
      const normalizedReceived =
        paymentMethod === 'card' ? totals.total : normalizeEgp(amountReceived)

      if (editingReceipt) {
        return updateReceipt(editingReceipt.id, {
          items: items.map((item) => ({ productId: item.productId, qty: 1 })),
          discount: normalizedDiscount,
          paymentMethod,
          amountReceived: paymentMethod === 'card' ? null : normalizedReceived,
          customerName: customerName.trim(),
        })
      }

      return createReceipt({
        items: items.map((item) => ({ productId: item.productId, qty: 1 })),
        discount: normalizedDiscount,
        paymentMethod,
        amountReceived: normalizedReceived,
        customerName: customerName.trim(),
        idempotencyKey,
      })
    },
    onSuccess: (receipt) => {
      if (editingReceipt) {
        queryClient.setQueryData(['receipt', receipt.id], receipt)
        void queryClient.invalidateQueries({ queryKey: ['receipts'] })
        void queryClient.invalidateQueries({ queryKey: ['report-income'] })
        void queryClient.invalidateQueries({ queryKey: ['report-today'] })
        void navigate(`/receipts/${receipt.id}`, { state: { updated: true } })
        return
      }
      pendingAutoPrintIdRef.current = receipt.id
      setCompletedReceipt(receipt)
      clear()
      setAmountReceived('')
      setCustomerName('')
      setPaymentMethod('cash')
      void queryClient.invalidateQueries({ queryKey: ['receipts'] })
      void queryClient.invalidateQueries({ queryKey: ['report-income'] })
    },
  })

  const canPay =
    items.length > 0 &&
    !totals.error &&
    !changeState.error &&
    !payMutation.isPending

  function handleSelectProduct(product: Product) {
    toggleItem(product)
    setCompletedReceipt(null)
    setPrintError(null)
  }

  function handleNewSale() {
    setCompletedReceipt(null)
    setPrintError(null)
    searchRef.current?.focus()
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--ink)' }}>
            {editingReceipt ? `تعديل الفاتورة #${editingReceipt.receiptNo}` : 'نقطة البيع (الكاشير)'}
          </h1>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            {editingReceipt
              ? 'حدّث الخدمات في السلة أو الخصم أو بيانات الدفع ثم احفظ التعديلات.'
              : 'اختر الخدمات المطلوبة للعميل (خدمة واحدة لكل نوع)، ثم أتمم الدفع والطباعة.'}
          </p>
        </div>
        {editingReceipt ? (
          <Link
            to={`/receipts/${editingReceipt.id}`}
            className="nc-control inline-flex items-center border px-4 text-sm font-semibold"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)', color: 'var(--text)' }}
          >
            رجوع للفاتورة
          </Link>
        ) : null}
      </div>

      <div className="print-grid grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Right in RTL: Services Picker (5 cols) */}
        <section className="no-print space-y-4 lg:col-span-5">
          <div className="nc-card p-4">
            <SearchInput
              inputRef={searchRef}
              autoFocus
              label="ابحث عن خدمة"
              placeholder="ابحث بالاسم أو الوصف (Enter يضيف أول نتيجة)…"
              value={searchInput}
              onChange={handleSearchChange}
              onKeyDown={handleSearchKeyDown}
            />
          </div>

          {productsQuery.isLoading ? (
            <div className="nc-card p-8 text-center" role="status">
              <p className="text-sm" style={{ color: 'var(--muted)' }}>
                جاري تحميل الخدمات…
              </p>
            </div>
          ) : productsQuery.isError ? (
            <div className="nc-card flex items-center justify-between gap-4 p-6" role="alert">
              <p className="text-sm font-medium" style={{ color: 'var(--danger)' }}>
                {productsQuery.error instanceof Error ? productsQuery.error.message : 'تعذر تحميل الخدمات'}
              </p>
              <button
                type="button"
                onClick={() => void productsQuery.refetch()}
                className="nc-control px-4 text-sm font-semibold text-white"
                style={{ backgroundColor: 'var(--ink)' }}
              >
                إعادة المحاولة
              </button>
            </div>
          ) : products.length === 0 ? (
            <div className="nc-card p-10 text-center">
              <p className="text-base font-semibold" style={{ color: 'var(--text)' }}>
                لا توجد خدمات مطابقة
              </p>
              <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
                جرّب كلمة بحث أخرى أو أضف خدمات من صفحة الخدمات.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3">
                {products.map((product) => {
                  const selected = selectedIds.has(product.id)
                  return (
                    <button
                      key={product.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => handleSelectProduct(product)}
                      className="nc-card flex min-h-[76px] items-center justify-between gap-3 p-4 text-start transition-colors"
                      style={{
                        backgroundColor: selected ? 'var(--accent-soft)' : 'var(--surface)',
                        borderColor: selected ? 'var(--accent)' : 'var(--line)',
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p dir="auto" className="truncate text-base font-bold" style={{ color: 'var(--ink)' }}>
                            {product.name}
                          </p>
                          {selected ? (
                            <span
                              className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold"
                              style={{ backgroundColor: 'var(--accent)', color: '#ffffff' }}
                            >
                              ✓ مضاف
                            </span>
                          ) : null}
                        </div>
                        {product.description ? (
                          <p dir="auto" className="mt-0.5 truncate text-xs" style={{ color: 'var(--muted)' }}>
                            {product.description}
                          </p>
                        ) : null}
                      </div>
                      <Money amount={product.price} tone="sales" className="shrink-0 text-base" />
                    </button>
                  )
                })}
              </div>

              {meta && meta.totalPages > 1 ? (
                <div className="nc-card overflow-hidden">
                  <Pagination
                    page={page}
                    totalPages={meta.totalPages}
                    total={meta.total}
                    onPageChange={setPage}
                    isFetching={productsQuery.isFetching}
                  />
                </div>
              ) : null}
            </div>
          )}
        </section>

        {/* Left in RTL: Larger Cart & Checkout OR Completed Receipt (7 cols) */}
        <section className="lg:col-span-7">
          {completedReceipt ? (
            <div className="space-y-4">
              <div className="no-print nc-card space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-base font-bold" style={{ color: 'var(--sales)' }}>
                      تم حفظ الفاتورة #{completedReceipt.receiptNo} بنجاح
                    </p>
                    <p className="text-sm" style={{ color: 'var(--muted)' }}>
                      الباقي للعميل: <Money amount={completedReceipt.changeGiven} />
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={isPrinting}
                      onClick={() => void triggerPrint(completedReceipt)}
                      className="nc-control border px-4 text-sm font-semibold disabled:opacity-50"
                      style={{ borderColor: 'var(--line)', color: 'var(--text)' }}
                    >
                      {isPrinting ? 'جاري الطباعة…' : printError ? 'إعادة الطباعة' : 'طباعة'}
                    </button>
                    <button
                      type="button"
                      onClick={handleNewSale}
                      className="nc-control px-5 text-sm font-bold text-white"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      فاتورة جديدة
                    </button>
                  </div>
                </div>

                {printError ? (
                  <div
                    role="alert"
                    className="rounded-xl border px-3.5 py-2.5 text-xs font-medium"
                    style={{
                      borderColor: 'var(--warning)',
                      backgroundColor: '#fffaeb',
                      color: 'var(--warning)',
                    }}
                  >
                    {printError}
                  </div>
                ) : null}
              </div>

              <Receipt receipt={completedReceipt} />
            </div>
          ) : (
            <div className="no-print nc-card flex flex-col gap-5 p-6">
              <div className="flex items-center justify-between border-b pb-4" style={{ borderColor: 'var(--line)' }}>
                <div>
                  <h2 className="text-xl font-bold" style={{ color: 'var(--ink)' }}>
                    سلة الفاتورة
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--muted)' }}>
                    {items.length === 0 ? 'لم يتم اختيار خدمات بعد' : `عدد الخدمات المختارة: ${items.length}`}
                  </p>
                </div>
                {items.length > 0 ? (
                  <button
                    type="button"
                    onClick={clear}
                    className="nc-control border px-3.5 text-xs font-semibold"
                    style={{ borderColor: 'var(--line)', color: 'var(--danger)' }}
                  >
                    إفراغ السلة
                  </button>
                ) : null}
              </div>

              {items.length === 0 ? (
                <div
                  className="flex min-h-[160px] items-center justify-center rounded-xl border border-dashed p-8 text-center"
                  style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)' }}
                >
                  <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>
                    السلة فارغة. اختر خدمة من القائمة لإضافتها للفاتورة.
                  </p>
                </div>
              ) : (
                <ul className="min-h-[160px] divide-y" style={{ borderColor: 'var(--line)' }}>
                  {items.map((item) => (
                    <li key={item.productId} className="flex items-center justify-between gap-4 py-3.5">
                      <div className="min-w-0 flex-1">
                        <p dir="auto" className="truncate text-base font-bold" style={{ color: 'var(--ink)' }}>
                          {item.name}
                        </p>
                        <p className="text-xs" style={{ color: 'var(--muted)' }}>
                          خدمة واحدة
                        </p>
                      </div>
                      <Money amount={item.unitPrice} tone="sales" className="shrink-0 text-base" />
                      <button
                        type="button"
                        aria-label={`حذف ${item.name}`}
                        onClick={() => removeItem(item.productId)}
                        className="nc-control border px-3.5 text-xs font-semibold"
                        style={{ borderColor: 'var(--line)', color: 'var(--danger)' }}
                      >
                        حذف
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor={customerId} className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                    اسم العميل (اختياري)
                  </label>
                  <input
                    id={customerId}
                    type="text"
                    dir="auto"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="عميل نقدي"
                    className="nc-control w-full border px-3.5 text-sm"
                    style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)' }}
                  />
                </div>
                <div>
                  <label htmlFor={discountId} className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                    الخصم (ج.م)
                  </label>
                  <input
                    id={discountId}
                    type="text"
                    dir="ltr"
                    inputMode="decimal"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="nc-control tabular-nums w-full border px-3.5 text-sm font-semibold"
                    style={{
                      borderColor: totals.error ? 'var(--danger)' : 'var(--line)',
                      backgroundColor: 'var(--surface)',
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <span className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                    طريقة الدفع
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cash')}
                      aria-pressed={paymentMethod === 'cash'}
                      className="nc-control border text-sm font-bold"
                      style={{
                        backgroundColor: paymentMethod === 'cash' ? 'var(--accent-soft)' : 'var(--surface)',
                        borderColor: paymentMethod === 'cash' ? 'var(--accent)' : 'var(--line)',
                        color: paymentMethod === 'cash' ? 'var(--accent)' : 'var(--text)',
                      }}
                    >
                      نقدي
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('card')}
                      aria-pressed={paymentMethod === 'card'}
                      className="nc-control border text-sm font-bold"
                      style={{
                        backgroundColor: paymentMethod === 'card' ? 'var(--accent-soft)' : 'var(--surface)',
                        borderColor: paymentMethod === 'card' ? 'var(--accent)' : 'var(--line)',
                        color: paymentMethod === 'card' ? 'var(--accent)' : 'var(--text)',
                      }}
                    >
                      بطاقة
                    </button>
                  </div>
                </div>

                {paymentMethod === 'cash' ? (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor={receivedId} className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                        المبلغ المدفوع (ج.م)
                      </label>
                      {items.length > 0 && !totals.error ? (
                        <button
                          type="button"
                          onClick={() => setAmountReceived(totals.total)}
                          className="text-xs font-bold"
                          style={{ color: 'var(--accent)' }}
                        >
                          المبلغ بالكامل ({formatEgp(totals.total)})
                        </button>
                      ) : null}
                    </div>
                    <input
                      id={receivedId}
                      type="text"
                      dir="ltr"
                      inputMode="decimal"
                      value={amountReceived}
                      onChange={(e) => setAmountReceived(sanitizeMoneyInput(e.target.value))}
                      placeholder="0.00"
                      className="nc-control tabular-nums w-full border px-3.5 text-base font-bold"
                      style={{
                        borderColor: changeState.error && amountReceived ? 'var(--danger)' : 'var(--line)',
                        backgroundColor: 'var(--surface)',
                      }}
                    />
                  </div>
                ) : (
                  <div className="flex items-end">
                    <div
                      className="nc-control flex w-full items-center justify-center border px-3 text-xs font-semibold"
                      style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)', color: 'var(--muted)' }}
                    >
                      سيتم تحصيل كامل الإجمالي بالبطاقة
                    </div>
                  </div>
                )}
              </div>

              {/* Reserved height totals block */}
              <div
                className="min-h-[144px] space-y-2.5 rounded-xl border p-4 text-sm"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)' }}
              >
                <div className="flex justify-between">
                  <span style={{ color: 'var(--muted)' }}>المجموع الفرعي</span>
                  <Money amount={totals.subtotal} />
                </div>
                <div className="flex justify-between">
                  <span style={{ color: 'var(--muted)' }}>الخصم</span>
                  <Money amount={totals.discount} />
                </div>
                <div className="flex items-baseline justify-between border-t pt-2.5" style={{ borderColor: 'var(--line)' }}>
                  <span className="text-base font-bold" style={{ color: 'var(--ink)' }}>
                    الإجمالي المطلوب
                  </span>
                  <Money amount={totals.total} tone="sales" className="text-2xl" />
                </div>
                <div className="flex min-h-[22px] justify-between text-xs">
                  <span style={{ color: 'var(--muted)' }}>الباقي للعميل</span>
                  <span className="tabular-nums font-bold" style={{ color: 'var(--text)' }}>
                    {formatEgp(changeState.change)}
                  </span>
                </div>
              </div>

              {totals.error ? (
                <p role="alert" className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
                  {totals.error}
                </p>
              ) : null}

              {payMutation.isError ? (
                <div
                  role="alert"
                  className="rounded-xl border px-3.5 py-2.5 text-xs font-medium"
                  style={{
                    borderColor: 'var(--danger)',
                    backgroundColor: '#fef3f2',
                    color: 'var(--danger)',
                  }}
                >
                  {payMutation.error instanceof Error ? payMutation.error.message : 'فشلت عملية الدفع. حاول مرة أخرى.'}
                </div>
              ) : null}

              <button
                type="button"
                disabled={!canPay}
                onClick={() => payMutation.mutate()}
                className="nc-control min-h-[52px] w-full px-4 text-base font-bold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {payMutation.isPending
                  ? isEditing
                    ? 'جاري الحفظ…'
                    : 'جاري التنفيذ…'
                  : isEditing
                    ? 'حفظ التعديلات'
                    : 'دفع وطباعة'}
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
