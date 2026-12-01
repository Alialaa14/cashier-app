import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { getReceipt, logReceiptPrint } from '../../api/resources.ts'
import { Receipt } from '../../components/Receipt.tsx'
import { cachePolicy } from '../../lib/cache.ts'
import { formatCairo } from '../../lib/dates.ts'
import { printReceipt } from '../../lib/print.ts'

export function ReceiptDetailPage() {
  const { id } = useParams()
  const location = useLocation()
  const receiptId = Number(id)
  const queryClient = useQueryClient()
  const [printError, setPrintError] = useState<string | null>(null)
  const [isPrinting, setIsPrinting] = useState(false)
  const justUpdated = Boolean((location.state as { updated?: boolean } | null)?.updated)

  const receiptQuery = useQuery({
    queryKey: ['receipt', receiptId] as const,
    queryFn: () => getReceipt(receiptId),
    enabled: Number.isInteger(receiptId) && receiptId > 0,
    ...cachePolicy.receipt,
  })

  async function handlePrint() {
    if (!receiptQuery.data) return
    setPrintError(null)
    setIsPrinting(true)
    try {
      await printReceipt()
      const updated = await logReceiptPrint(receiptQuery.data.id)
      queryClient.setQueryData(['receipt', receiptId], updated)
      void queryClient.invalidateQueries({ queryKey: ['receipts'] })
    } catch (error) {
      setPrintError(
        error instanceof Error ? error.message : 'تعذرت الطباعة. تحقق من الطابعة وأعد المحاولة.',
      )
    } finally {
      setIsPrinting(false)
    }
  }

  if (receiptQuery.isLoading) {
    return (
      <div className="nc-card p-8 text-center" role="status">
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          جاري تحميل الفاتورة…
        </p>
      </div>
    )
  }

  if (receiptQuery.isError || !receiptQuery.data) {
    return (
      <div className="nc-card space-y-4 p-6" role="alert">
        <p className="text-sm font-semibold" style={{ color: 'var(--danger)' }}>
          {receiptQuery.error instanceof Error ? receiptQuery.error.message : 'الفاتورة غير موجودة'}
        </p>
        <Link
          to="/receipts"
          className="nc-control inline-flex items-center border px-4 text-sm font-semibold"
          style={{ borderColor: 'var(--line)', color: 'var(--text)' }}
        >
          العودة للفواتير
        </Link>
      </div>
    )
  }

  const receipt = receiptQuery.data
  const hasPrintedBefore = receipt.prints.length > 0

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/receipts"
            className="nc-control inline-flex items-center border px-4 text-sm font-semibold"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)', color: 'var(--text)' }}
          >
            رجوع
          </Link>
          <div>
            <h1 className="text-2xl font-bold" style={{ color: 'var(--ink)' }}>
              فاتورة #{receipt.receiptNo}
            </h1>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              عدد مرات الطباعة: {receipt.prints.length}
              {receipt.updatedAt ? (
                <>
                  {' · '}
                  آخر تعديل: {formatCairo(receipt.updatedAt)}
                  {receipt.updatedBy ? ` · بواسطة ${receipt.updatedBy.fullName}` : ''}
                </>
              ) : null}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/receipts/${receipt.id}/edit`}
            className="nc-control inline-flex items-center border px-4 text-sm font-semibold"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)', color: 'var(--accent)' }}
          >
            تعديل
          </Link>
          <button
            type="button"
            disabled={isPrinting}
            onClick={() => void handlePrint()}
            className="nc-control px-5 text-sm font-bold text-white disabled:opacity-50"
            style={{ backgroundColor: 'var(--ink)' }}
          >
            {isPrinting ? 'جاري الطباعة…' : printError ? 'إعادة الطباعة' : hasPrintedBefore ? 'إعادة طباعة' : 'طباعة'}
          </button>
        </div>
      </div>

      {justUpdated ? (
        <div
          role="status"
          className="no-print mx-auto max-w-md rounded-xl border px-4 py-3 text-sm font-semibold"
          style={{
            borderColor: 'var(--sales)',
            backgroundColor: '#ecfdf3',
            color: 'var(--sales)',
          }}
        >
          تم تحديث الفاتورة #{receipt.receiptNo} بنجاح
        </div>
      ) : null}

      {printError ? (
        <div
          role="alert"
          className="no-print mx-auto max-w-md rounded-xl border px-4 py-3 text-sm font-medium"
          style={{
            borderColor: 'var(--warning)',
            backgroundColor: '#fffaeb',
            color: 'var(--warning)',
          }}
        >
          {printError}
        </div>
      ) : null}

      <Receipt receipt={receipt} />
    </div>
  )
}
