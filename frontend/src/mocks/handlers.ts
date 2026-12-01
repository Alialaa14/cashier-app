import { http, HttpResponse, type JsonBodyType } from 'msw'
import type { ReceiptSettings, Role } from '../types/domain.ts'
import { readSession, store } from './db.ts'

function fail(status: number, message: string) {
  const error = status === 401 ? 'Unauthorized' : status === 403 ? 'Forbidden' : status === 409 ? 'Conflict' : status === 404 ? 'Not Found' : 'Bad Request'
  return HttpResponse.json({ statusCode: status, message, error }, { status })
}

function run<T>(work: () => T) {
  try {
    return HttpResponse.json(work() as JsonBodyType)
  } catch (error) {
    const status = typeof error === 'object' && error && 'status' in error ? Number(error.status) : 400
    const message = error instanceof Error ? error.message : 'Request failed'
    return fail(status, message)
  }
}

function userFrom(request: Request) {
  return readSession(request.headers.get('Authorization'))
}

function requireUser(request: Request) {
  const user = userFrom(request)
  if (!user) return fail(401, 'Unauthorized')
  return user
}

function requireAdmin(request: Request) {
  const user = requireUser(request)
  if (user instanceof Response) return user
  if (user.role !== 'ADMIN') return fail(403, 'Forbidden')
  return user
}

export const handlers = [
  http.post('/auth/login', async ({ request }) => {
    const body = (await request.json()) as { username: string; password: string }
    return run(() => store.login(body.username, body.password))
  }),

  http.get('/auth/me', ({ request }) => {
    const user = requireUser(request)
    if (user instanceof Response) return user
    return HttpResponse.json({
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      isActive: user.isActive,
    })
  }),

  http.get('/users', ({ request }) => {
    const admin = requireAdmin(request)
    if (admin instanceof Response) return admin
    return HttpResponse.json(store.listUsers())
  }),

  http.post('/users', async ({ request }) => {
    const admin = requireAdmin(request)
    if (admin instanceof Response) return admin
    const body = (await request.json()) as { username: string; password: string; fullName: string; role: Role }
    return run(() => store.createUser(body))
  }),

  http.patch('/users/me', async ({ request }) => {
    const user = requireUser(request)
    if (user instanceof Response) return user
    const body = (await request.json()) as {
      username?: string
      fullName?: string
      password?: string
      currentPassword?: string
    }
    return run(() => store.updateSelf(user.id, body))
  }),

  http.patch('/users/:id', async ({ request, params }) => {
    const admin = requireAdmin(request)
    if (admin instanceof Response) return admin
    const body = (await request.json()) as { fullName: string; role: Role; isActive: boolean }
    return run(() => store.updateUser(admin.id, Number(params.id), body))
  }),

  http.delete('/users/:id', ({ request, params }) => {
    const admin = requireAdmin(request)
    if (admin instanceof Response) return admin
    return run(() => {
      store.deleteUser(admin.id, Number(params.id))
      return { ok: true }
    })
  }),

  http.get('/products', ({ request }) => {
    const user = requireUser(request)
    if (user instanceof Response) return user
    const url = new URL(request.url)
    return HttpResponse.json(
      store.listProducts(Number(url.searchParams.get('page') ?? 1), Number(url.searchParams.get('limit') ?? 20), url.searchParams.get('search') ?? ''),
    )
  }),

  http.post('/products', async ({ request }) => {
    const admin = requireAdmin(request)
    if (admin instanceof Response) return admin
    const body = (await request.json()) as { name: string; description: string; price: string }
    return run(() => store.createProduct(body))
  }),

  http.patch('/products/:id', async ({ request, params }) => {
    const admin = requireAdmin(request)
    if (admin instanceof Response) return admin
    const body = (await request.json()) as { name: string; description: string; price: string }
    return run(() => store.updateProduct(Number(params.id), body))
  }),

  http.delete('/products/:id', ({ request, params }) => {
    const admin = requireAdmin(request)
    if (admin instanceof Response) return admin
    return run(() => {
      store.deleteProduct(Number(params.id))
      return { ok: true }
    })
  }),

  http.get('/receipt-settings', ({ request }) => {
    const user = requireUser(request)
    if (user instanceof Response) return user
    return HttpResponse.json(store.settings())
  }),

  http.put('/receipt-settings', async ({ request }) => {
    const admin = requireAdmin(request)
    if (admin instanceof Response) return admin
    const body = (await request.json()) as ReceiptSettings
    return HttpResponse.json(store.saveSettings(body))
  }),

  http.post('/receipts', async ({ request }) => {
    const user = requireUser(request)
    if (user instanceof Response) return user
    const body = (await request.json()) as {
      items: { productId: number; qty: number }[]
      discount: string
      paymentMethod: string
      amountReceived: string
      customerName: string
    }
    return run(() => store.createReceipt(body, request.headers.get('Idempotency-Key'), user.id))
  }),

  http.get('/receipts', ({ request }) => {
    const user = requireUser(request)
    if (user instanceof Response) return user
    const url = new URL(request.url)
    return HttpResponse.json(
      store.listReceipts(
        Number(url.searchParams.get('page') ?? 1),
        Number(url.searchParams.get('limit') ?? 20),
        url.searchParams.get('search') ?? '',
        url.searchParams.get('from') ?? '',
        url.searchParams.get('to') ?? '',
      ),
    )
  }),

  http.get('/receipts/:id', ({ request, params }) => {
    const user = requireUser(request)
    if (user instanceof Response) return user
    return run(() => store.getReceipt(Number(params.id)))
  }),

  http.patch('/receipts/:id', async ({ request, params }) => {
    const user = requireUser(request)
    if (user instanceof Response) return user
    const body = (await request.json()) as {
      items?: { productId: number; qty: number }[]
      discount?: string
      paymentMethod?: 'cash' | 'card'
      amountReceived?: string | null
      customerName?: string | null
    }
    return run(() => store.updateReceipt(Number(params.id), body, user.id))
  }),

  http.post('/receipts/:id/print', ({ request, params }) => {
    const user = requireUser(request)
    if (user instanceof Response) return user
    return run(() => store.printReceipt(Number(params.id)))
  }),

  http.get('/expenses', ({ request }) => {
    const admin = requireAdmin(request)
    if (admin instanceof Response) return admin
    return HttpResponse.json(store.listExpenses())
  }),

  http.post('/expenses', async ({ request }) => {
    const admin = requireAdmin(request)
    if (admin instanceof Response) return admin
    const body = (await request.json()) as { title: string; amount: string; note: string; spentAt: string }
    return run(() => store.createExpense(body))
  }),

  http.patch('/expenses/:id', async ({ request, params }) => {
    const admin = requireAdmin(request)
    if (admin instanceof Response) return admin
    const body = (await request.json()) as { title: string; amount: string; note: string; spentAt: string }
    return run(() => store.updateExpense(Number(params.id), body))
  }),

  http.delete('/expenses/:id', ({ request, params }) => {
    const admin = requireAdmin(request)
    if (admin instanceof Response) return admin
    return run(() => {
      store.deleteExpense(Number(params.id))
      return { ok: true }
    })
  }),

  http.get('/reports/income', ({ request }) => {
    const admin = requireAdmin(request)
    if (admin instanceof Response) return admin
    const url = new URL(request.url)
    return HttpResponse.json(
      store.incomeReport(url.searchParams.get('from') ?? undefined, url.searchParams.get('to') ?? undefined),
    )
  }),

  http.get('/reports/today', ({ request }) => {
    const admin = requireAdmin(request)
    if (admin instanceof Response) return admin
    return HttpResponse.json(store.today())
  }),
]
