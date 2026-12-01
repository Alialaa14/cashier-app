export class ApiError extends Error {
  readonly statusCode: number

  constructor(statusCode: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
  }
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

let token: string | null = null
let onUnauthorized: (() => void) | null = null

let pendingCount = 0
const loadingListeners = new Set<(count: number) => void>()

function notifyLoadingListeners(): void {
  for (const listener of loadingListeners) {
    listener(pendingCount)
  }
}

export function subscribeApiLoading(listener: (count: number) => void): () => void {
  loadingListeners.add(listener)
  listener(pendingCount)
  return () => {
    loadingListeners.delete(listener)
  }
}

export function getPendingApiCount(): number {
  return pendingCount
}

export function setToken(next: string | null): void {
  token = next
}

export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler
}

type ApiOptions = RequestInit & { idempotencyKey?: string }

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const headers = new Headers(options.headers)
  const { idempotencyKey, ...init } = options
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (idempotencyKey) headers.set('Idempotency-Key', idempotencyKey)

  const targetUrl = /^https?:\/\//i.test(path) ? path : `${API_BASE_URL}${path}`

  pendingCount += 1
  notifyLoadingListeners()

  try {
    const response = await fetch(targetUrl, { ...init, headers })
    if (response.status === 401 && token) onUnauthorized?.()
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { message?: string | string[] } | null
      const message = Array.isArray(body?.message) ? body.message.join(', ') : body?.message ?? 'Request failed'
      throw new ApiError(response.status, message)
    }
    if (response.status === 204) return undefined as T
    const contentType = response.headers.get('content-type') ?? ''
    if (!contentType.includes('application/json')) {
      throw new ApiError(
        response.status,
        'Expected JSON from the API, but received a non-JSON response. Make sure the backend or mock worker is running.',
      )
    }
    return (await response.json()) as T
  } finally {
    pendingCount = Math.max(0, pendingCount - 1)
    notifyLoadingListeners()
  }
}
