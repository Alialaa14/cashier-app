import { useIsFetching, useIsMutating } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { subscribeApiLoading } from '../api/client.ts'

export function Spinner({ size = 'md', className = '' }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const dimensions = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-8 w-8' : 'h-5 w-5'
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`animate-spin ${dimensions} ${className}`}
      fill="none"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.22" strokeWidth="3" />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function PageLoader({ label = 'جاري تحميل البيانات…' }: { label?: string }) {
  return (
    <div
      dir="rtl"
      role="status"
      aria-live="polite"
      className="flex min-h-[240px] flex-col items-center justify-center gap-3 p-8 text-center"
    >
      <div
        className="flex h-11 w-11 items-center justify-center rounded-2xl"
        style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
      >
        <Spinner size="md" />
      </div>
      <p className="text-sm font-semibold" style={{ color: 'var(--muted)' }}>
        {label}
      </p>
    </div>
  )
}

export function GlobalApiLoader() {
  const isFetching = useIsFetching()
  const isMutating = useIsMutating()
  const [apiPending, setApiPending] = useState(0)

  useEffect(() => {
    return subscribeApiLoading(setApiPending)
  }, [])

  const isLoading = isFetching > 0 || isMutating > 0 || apiPending > 0
  if (!isLoading) return null

  return (
    <>
      <div
        aria-hidden="true"
        className="no-print pointer-events-none fixed inset-x-0 top-0 z-50 h-1 overflow-hidden"
        style={{ backgroundColor: 'var(--accent-soft)' }}
      >
        <div
          className="h-full w-1/3 animate-pulse"
          style={{ backgroundColor: 'var(--accent)' }}
        />
      </div>

      <div
        data-testid="global-api-loader"
        aria-live="polite"
        dir="rtl"
        className="no-print pointer-events-none fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold shadow-lg"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--line)',
          color: 'var(--ink)',
        }}
      >
        <Spinner size="sm" />
        <span>جاري جلب البيانات…</span>
      </div>
    </>
  )
}
