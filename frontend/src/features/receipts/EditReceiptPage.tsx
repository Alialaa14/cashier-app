import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { getReceipt } from '../../api/resources.ts'
import { cachePolicy } from '../../lib/cache.ts'
import { CashierPage } from './CashierPage.tsx'

export function EditReceiptPage() {
  const { id } = useParams()
  const receiptId = Number(id)

  const receiptQuery = useQuery({
    queryKey: ['receipt', receiptId] as const,
    queryFn: () => getReceipt(receiptId),
    enabled: Number.isInteger(receiptId) && receiptId > 0,
    ...cachePolicy.receipt,
  })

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

  return <CashierPage key={receiptQuery.data.id} editingReceipt={receiptQuery.data} />
}
