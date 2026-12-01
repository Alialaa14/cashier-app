import { dehydrate, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../features/auth/AuthProvider.tsx'
import { useAuth } from '../hooks/useAuth.ts'
import { QUERY_CACHE_KEY, shouldPersistQuery } from './cache.ts'
import { persistOptions } from './persist.ts'
import { queryClient } from './queryClient.ts'

describe('query cache persistence & logout', () => {
  it('dehydrates products and receipt-settings only', () => {
    const qc = new QueryClient()
    qc.setQueryData(['products', { page: 1, limit: 20, search: '' }], { data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } })
    qc.setQueryData(['receipt-settings'], { shopName: 'Barber Counter' })
    qc.setQueryData(['receipts', { page: 1 }], { data: [] })
    qc.setQueryData(['users'], [])
    qc.setQueryData(['expenses'], [])
    qc.setQueryData(['report-today'], { totalSales: '0.00', totalExpenses: '0.00', net: '0.00' })

    const dehydrated = dehydrate(qc, {
      shouldDehydrateQuery: (q) => Boolean(persistOptions.dehydrateOptions?.shouldDehydrateQuery?.(q)),
    })

    const keys = dehydrated.queries.map((q) => q.queryKey[0])
    expect(keys).toEqual(['products', 'receipt-settings'])
    expect(shouldPersistQuery('products')).toBe(true)
    expect(shouldPersistQuery('receipt-settings')).toBe(true)
    expect(shouldPersistQuery('receipts')).toBe(false)
    expect(shouldPersistQuery('users')).toBe(false)
  })

  it('removes the persisted cache key on logout', () => {
    localStorage.setItem(QUERY_CACHE_KEY, JSON.stringify({ clientState: { queries: [] } }))

    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <AuthProvider
          initialUser={{ id: 1, username: 'admin', fullName: 'Admin', role: 'ADMIN', isActive: true }}
          initialToken="token"
        >
          {children}
        </AuthProvider>
      </QueryClientProvider>
    )

    const { result } = renderHook(() => useAuth(), { wrapper })

    expect(localStorage.getItem(QUERY_CACHE_KEY)).not.toBeNull()

    act(() => {
      result.current.logout()
    })

    expect(localStorage.getItem(QUERY_CACHE_KEY)).toBeNull()
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
  })
})
