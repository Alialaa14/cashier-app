import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client'
import { QUERY_CACHE_KEY, shouldPersistQuery } from './cache.ts'
import { queryClient } from './queryClient.ts'

export const queryPersister = createSyncStoragePersister({
  storage: typeof window !== 'undefined' ? window.localStorage : undefined,
  key: QUERY_CACHE_KEY,
})

export const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister: queryPersister,
  maxAge: 12 * 60 * 60 * 1000,
  dehydrateOptions: {
    shouldDehydrateQuery: (query) =>
      query.state.status === 'success' && shouldPersistQuery(query.queryKey[0]),
  },
}

export function clearAllClientCaches(): void {
  queryClient.clear()
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(QUERY_CACHE_KEY)
  }
}
