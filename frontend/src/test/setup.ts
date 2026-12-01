import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, vi } from 'vitest'
import { setToken } from '../api/client.ts'
import { clearPersistedQueryCache } from '../lib/cache.ts'
import { resetDb } from '../mocks/db.ts'
import { handlers } from '../mocks/handlers.ts'

export const server = setupServer(...handlers)

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' })
})

beforeEach(() => {
  vi.stubGlobal('print', vi.fn())
})

afterEach(() => {
  vi.unstubAllGlobals()
  server.resetHandlers()
  resetDb()
  setToken(null)
  sessionStorage.clear()
  clearPersistedQueryCache()
  cleanup()
})

afterAll(() => {
  server.close()
})
