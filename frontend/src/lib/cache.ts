const PERSISTED_KEYS = new Set(['products', 'receipt-settings'])

export const QUERY_CACHE_KEY = 'cashier-query-cache'

export function shouldPersistQuery(key: unknown): boolean {
  return typeof key === 'string' && PERSISTED_KEYS.has(key)
}

export function clearPersistedQueryCache(): void {
  localStorage.removeItem(QUERY_CACHE_KEY)
}

export const cachePolicy = {
  products: { staleTime: 5 * 60 * 1000, gcTime: 12 * 60 * 60 * 1000 },
  receiptSettings: { staleTime: 10 * 60 * 1000, gcTime: 12 * 60 * 60 * 1000 },
  receipts: { staleTime: 30 * 1000 },
  receipt: { staleTime: 2 * 60 * 1000 },
  users: { staleTime: 60 * 1000 },
  expenses: { staleTime: 30 * 1000 },
  reportToday: { staleTime: 15 * 1000 },
} as const
