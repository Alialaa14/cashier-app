import { cachePolicy } from '../lib/cache.ts'
import type {
  CartState,
  Expense,
  ExpenseDetail,
  HealthStatus,
  IncomeReport,
  Page,
  Product,
  PublicUser,
  Receipt,
  ReceiptSettings,
  Role,
  TodayReport,
} from '../types/domain.ts'
import { api } from './client.ts'

export type ProductQuery = { page: number; limit: number; search: string }

export function productsQueryKey(query: ProductQuery) {
  return ['products', query] as const
}

export function productsQueryOptions(query: ProductQuery) {
  return {
    queryKey: productsQueryKey(query),
    queryFn: () => getProducts(query),
    ...cachePolicy.products,
  }
}

export function getHealth() {
  return api<HealthStatus>('/health')
}

export function loginRequest(username: string, password: string) {
  return api<{ accessToken: string; user: PublicUser }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  })
}

export function getMe() {
  return api<PublicUser>('/auth/me')
}

export function getProducts(query: ProductQuery) {
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
    search: query.search,
  })
  return api<Page<Product>>(`/products?${params.toString()}`)
}

export function getProduct(id: number) {
  return api<Product>(`/products/${id}`)
}

export function createProduct(input: { name: string; description: string; price: string }) {
  return api<Product>('/products', { method: 'POST', body: JSON.stringify(input) })
}

export function updateProduct(id: number, input: { name: string; description: string; price: string }) {
  return api<Product>(`/products/${id}`, { method: 'PATCH', body: JSON.stringify(input) })
}

export function deleteProduct(id: number) {
  return api<void>(`/products/${id}`, { method: 'DELETE' })
}

export function getUsers() {
  return api<PublicUser[]>('/users')
}

export function getUser(id: number) {
  return api<PublicUser>(`/users/${id}`)
}

export function createUser(input: { username: string; password: string; fullName: string; role: Role }) {
  return api<PublicUser>('/users', { method: 'POST', body: JSON.stringify(input) })
}

export function updateUser(
  id: number,
  input: {
    username?: string
    password?: string
    fullName?: string
    role?: Role
    isActive?: boolean
  },
) {
  return api<PublicUser>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(input) })
}

export function updateMyCredentials(input: {
  username?: string
  fullName?: string
  password?: string
  currentPassword?: string
}) {
  return api<PublicUser>('/users/me', { method: 'PATCH', body: JSON.stringify(input) })
}

export function deleteUser(id: number) {
  return api<void>(`/users/${id}`, { method: 'DELETE' })
}

export function getReceiptSettings() {
  return api<ReceiptSettings>('/receipt-settings')
}

export function receiptSettingsQueryOptions() {
  return {
    queryKey: ['receipt-settings'] as const,
    queryFn: getReceiptSettings,
    ...cachePolicy.receiptSettings,
  }
}

export function saveReceiptSettings(input: ReceiptSettings) {
  return api<ReceiptSettings>('/receipt-settings', { method: 'PUT', body: JSON.stringify(input) })
}

export function getCart() {
  return api<CartState>('/receipts/cart')
}

export function addCartItem(productId: number) {
  return api<CartState>('/receipts/cart/items', {
    method: 'POST',
    body: JSON.stringify({ productId, qty: 1 }),
  })
}

export function removeCartItem(productId: number) {
  return api<CartState>(`/receipts/cart/items/${productId}`, {
    method: 'DELETE',
  })
}

export function updateCart(input: {
  items?: { productId: number; qty: number }[]
  discount?: string
  paymentMethod?: 'cash' | 'card'
  amountReceived?: string | null
  customerName?: string | null
}) {
  return api<CartState>('/receipts/cart', {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function clearCart() {
  return api<CartState>('/receipts/cart', {
    method: 'DELETE',
  })
}

export function checkoutCart(idempotencyKey?: string) {
  return api<Receipt>('/receipts/cart/checkout', {
    method: 'POST',
    idempotencyKey,
  })
}

export type CreateReceiptInput = {
  items: { productId: number; qty: number }[]
  discount: string
  paymentMethod: 'cash' | 'card'
  amountReceived: string
  customerName: string
  idempotencyKey: string
}

export function createReceipt(input: CreateReceiptInput) {
  const { idempotencyKey, ...body } = input
  return api<Receipt>('/receipts', {
    method: 'POST',
    body: JSON.stringify(body),
    idempotencyKey,
  })
}

export type ReceiptQuery = { page: number; limit: number; search: string; from: string; to: string }

export function getReceipts(query: ReceiptQuery) {
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
    search: query.search,
    from: query.from,
    to: query.to,
  })
  return api<Page<Receipt>>(`/receipts?${params.toString()}`)
}

export function getReceipt(id: number) {
  return api<Receipt>(`/receipts/${id}`)
}

export type UpdateReceiptInput = {
  items?: { productId: number; qty: number }[]
  discount?: string
  paymentMethod?: 'cash' | 'card'
  amountReceived?: string | null
  customerName?: string | null
}

export function updateReceipt(id: number, input: UpdateReceiptInput) {
  return api<Receipt>(`/receipts/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function logReceiptPrint(id: number) {
  return api<Receipt>(`/receipts/${id}/print`, { method: 'POST' })
}

export type ExpenseQuery = {
  search?: string
  from?: string
  to?: string
  minAmount?: string
  maxAmount?: string
}

export function getExpenses(query?: ExpenseQuery) {
  const params = new URLSearchParams()
  if (query?.search) params.set('search', query.search)
  if (query?.from) params.set('from', query.from)
  if (query?.to) params.set('to', query.to)
  if (query?.minAmount) params.set('minAmount', query.minAmount)
  if (query?.maxAmount) params.set('maxAmount', query.maxAmount)
  const qs = params.toString()
  return api<Expense[]>(`/expenses${qs ? `?${qs}` : ''}`)
}

export function getExpense(id: number) {
  return api<ExpenseDetail>(`/expenses/${id}`)
}

export function createExpense(input: { title: string; amount: string; note: string; spentAt: string }) {
  return api<ExpenseDetail>('/expenses', { method: 'POST', body: JSON.stringify(input) })
}

export function updateExpense(id: number, input: { title: string; amount: string; note: string; spentAt: string }) {
  return api<ExpenseDetail>(`/expenses/${id}`, { method: 'PATCH', body: JSON.stringify(input) })
}

export function deleteExpense(id: number) {
  return api<void>(`/expenses/${id}`, { method: 'DELETE' })
}

export function getIncomeReport(query: { from: string; to: string }) {
  const params = new URLSearchParams()
  if (query.from) params.set('from', query.from)
  if (query.to) params.set('to', query.to)
  const qs = params.toString()
  return api<IncomeReport>(`/reports/income${qs ? `?${qs}` : ''}`)
}

export function getTodayReport() {
  return api<TodayReport>('/reports/today')
}
