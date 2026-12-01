import { useQuery } from '@tanstack/react-query'
import Decimal from 'decimal.js'
import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { getIncomeReport } from '../../api/resources.ts'
import { Money } from '../../components/Money.tsx'
import { cachePolicy } from '../../lib/cache.ts'
import { cairoDateKey } from '../../lib/dates.ts'

function todayKey(): string {
  return cairoDateKey(new Date().toISOString())
}

export function DashboardPage() {
  const today = todayKey()
  const [fromInput, setFromInput] = useState(today)
  const [toInput, setToInput] = useState(today)
  const [appliedRange, setAppliedRange] = useState({ from: today, to: today })

  const fromId = useId()
  const toId = useId()

  const reportQuery = useQuery({
    queryKey: ['report-income', appliedRange] as const,
    queryFn: () => getIncomeReport(appliedRange),
    ...cachePolicy.reportToday,
  })

  const report = reportQuery.data
  const netTone = report && new Decimal(report.net).isNegative() ? 'danger' : 'sales'

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    setAppliedRange({ from: fromInput || today, to: toInput || fromInput || today })
  }

  function handleResetToday() {
    const t = todayKey()
    setFromInput(t)
    setToInput(t)
    setAppliedRange({ from: t, to: t })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--ink)' }}>
            تقرير الدخل
          </h1>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            ملخص المبيعات والمصروفات وصافي الدخل حسب التاريخ (بتوقيت القاهرة).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetToday}
            className="nc-control border px-4 text-sm font-semibold"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)', color: 'var(--text)' }}
          >
            اليوم
          </button>
          <button
            type="button"
            onClick={() => void reportQuery.refetch()}
            disabled={reportQuery.isFetching}
            className="nc-control border px-4 text-sm font-semibold"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)', color: 'var(--text)' }}
          >
            {reportQuery.isFetching ? 'جاري التحديث…' : 'تحديث'}
          </button>
        </div>
      </div>

      <form onSubmit={handleSearch} className="nc-card grid grid-cols-1 items-end gap-4 p-4 md:grid-cols-12">
        <div className="md:col-span-4">
          <label htmlFor={fromId} className="mb-1.5 block text-sm font-semibold" style={{ color: 'var(--text)' }}>
            من تاريخ
          </label>
          <input
            id={fromId}
            type="date"
            value={fromInput}
            onChange={(e) => setFromInput(e.target.value)}
            className="nc-control w-full border px-3.5 text-sm"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)' }}
          />
        </div>
        <div className="md:col-span-4">
          <label htmlFor={toId} className="mb-1.5 block text-sm font-semibold" style={{ color: 'var(--text)' }}>
            إلى تاريخ
          </label>
          <input
            id={toId}
            type="date"
            value={toInput}
            onChange={(e) => setToInput(e.target.value)}
            className="nc-control w-full border px-3.5 text-sm"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)' }}
          />
        </div>
        <div className="md:col-span-4">
          <button
            type="submit"
            className="nc-control w-full px-5 text-sm font-bold text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            بحث في الدخل
          </button>
        </div>
      </form>

      {reportQuery.isLoading ? (
        <div className="nc-card p-8 text-center" role="status">
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            جاري تحميل التقرير…
          </p>
        </div>
      ) : reportQuery.isError || !report ? (
        <div className="nc-card flex items-center justify-between gap-4 p-6" role="alert">
          <p className="text-sm font-medium" style={{ color: 'var(--danger)' }}>
            {reportQuery.error instanceof Error ? reportQuery.error.message : 'تعذر تحميل التقرير'}
          </p>
          <button
            type="button"
            onClick={() => void reportQuery.refetch()}
            className="nc-control px-4 text-sm font-semibold text-white"
            style={{ backgroundColor: 'var(--ink)' }}
          >
            إعادة المحاولة
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="nc-card p-6">
            <p className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
              إجمالي المبيعات
            </p>
            <div className="mt-3 text-3xl">
              <Money amount={report.totalSales} tone="sales" />
            </div>
            <Link
              to="/receipts"
              className="mt-4 inline-block text-xs font-bold"
              style={{ color: 'var(--accent)' }}
            >
              عرض الفواتير ←
            </Link>
          </div>

          <div className="nc-card p-6">
            <p className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
              إجمالي المصروفات
            </p>
            <div className="mt-3 text-3xl">
              <Money amount={report.totalExpenses} tone="danger" />
            </div>
            <Link
              to="/expenses"
              className="mt-4 inline-block text-xs font-bold"
              style={{ color: 'var(--accent)' }}
            >
              إدارة المصروفات ←
            </Link>
          </div>

          <div className="nc-card p-6">
            <p className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
              صافي الدخل
            </p>
            <div className="mt-3 text-3xl">
              <Money amount={report.net} tone={netTone} />
            </div>
            <p className="tabular-nums mt-4 text-xs" style={{ color: 'var(--muted)' }}>
              الفترة: {report.from} إلى {report.to}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
