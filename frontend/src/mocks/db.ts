import { calculateChange, calculateTotals, normalizeEgp } from '../lib/money.ts'
import { cairoDateKey, getCairoDateRange } from '../lib/dates.ts'
import type { Expense, Product, PublicUser, Receipt, ReceiptSettings, Role } from '../types/domain.ts'
import Decimal from 'decimal.js'

type StoredUser = PublicUser & { password: string }

const defaultSettings = (): ReceiptSettings => ({
  shopName: 'صالون القمة',
  address: '١٢ شارع التحرير، القاهرة',
  phone: '01000000000',
  logoText: 'PQ',
  footer: 'شكراً لزيارتكم',
  taxNumber: '',
  showAddress: true,
  showPhone: true,
  showTaxNumber: false,
  showFooter: true,
  showLogo: true,
  paperWidth: 80,
})

let users: StoredUser[] = []
let products: Product[] = []
let receipts: Receipt[] = []
let expenses: Expense[] = []
let settings: ReceiptSettings = defaultSettings()
let receiptCounter = 1000
let idempotency = new Map<string, number>()
let nextUserId = 1
let nextProductId = 1
let nextReceiptId = 1
let nextExpenseId = 1
const receiptOwners = new Map<number, number>()

export function resetDb(): void {
  users = []
  products = []
  receipts = []
  expenses = []
  settings = defaultSettings()
  receiptCounter = 1000
  idempotency = new Map()
  nextUserId = 1
  nextProductId = 1
  nextReceiptId = 1
  nextExpenseId = 1
  receiptOwners.clear()
}

export function seedAdmin(): PublicUser {
  const user: StoredUser = {
    id: nextUserId++,
    username: 'admin',
    password: 'secret123',
    fullName: 'Shop Admin',
    role: 'ADMIN',
    isActive: true,
  }
  users.push(user)
  return toPublic(user)
}

function toPublic(user: StoredUser): PublicUser {
  return { id: user.id, username: user.username, fullName: user.fullName, role: user.role, isActive: user.isActive }
}

function cloneSettings(): ReceiptSettings {
  return JSON.parse(JSON.stringify(settings)) as ReceiptSettings
}

export function readSession(header: string | null): StoredUser | null {
  if (!header?.startsWith('Bearer ')) return null
  try {
    const payload = JSON.parse(atob(header.slice(7))) as { sub: number; exp: number }
    if (!payload.exp || payload.exp < Date.now()) return null
    return users.find((user) => user.id === payload.sub && user.isActive) ?? null
  } catch {
    return null
  }
}

export function signToken(user: StoredUser): string {
  return btoa(JSON.stringify({ sub: user.id, role: user.role, exp: Date.now() + 10 * 60 * 60 * 1000 }))
}

export const store = {
  login(username: string, password: string) {
    const user = users.find((item) => item.username === username)
    if (!user || user.password !== password || !user.isActive) {
      throw Object.assign(new Error('اسم المستخدم أو كلمة المرور غير صحيحة'), { status: 401 })
    }
    return { accessToken: signToken(user), user: toPublic(user) }
  },
  listUsers() {
    return users.map(toPublic)
  },
  createUser(input: { username: string; password: string; fullName: string; role: Role }) {
    if (users.some((user) => user.username === input.username)) {
      throw Object.assign(new Error('That username is already in use'), { status: 409 })
    }
    const user: StoredUser = { id: nextUserId++, ...input, isActive: true }
    users.push(user)
    return toPublic(user)
  },
  updateUser(
    _actorId: number,
    id: number,
    input: { username?: string; password?: string; fullName?: string; role?: Role; isActive?: boolean },
  ) {
    const user = users.find((item) => item.id === id)
    if (!user) throw Object.assign(new Error('User not found'), { status: 404 })
    if (input.username && users.some((u) => u.username === input.username && u.id !== id)) {
      throw Object.assign(new Error('That username is already in use'), { status: 409 })
    }
    const nextRole = input.role ?? user.role
    const nextActive = input.isActive ?? user.isActive
    const remainingAdmins = users.filter((item) => item.role === 'ADMIN' && item.isActive && item.id !== id)
    const stopsBeingAdmin = user.role === 'ADMIN' && user.isActive && (nextRole !== 'ADMIN' || !nextActive)
    if (stopsBeingAdmin && remainingAdmins.length === 0) {
      throw Object.assign(new Error('The shop needs at least one active admin'), { status: 409 })
    }
    if (input.username !== undefined) user.username = input.username
    if (input.fullName !== undefined) user.fullName = input.fullName
    if (input.password !== undefined) user.password = input.password
    if (input.role !== undefined) user.role = input.role
    if (input.isActive !== undefined) user.isActive = input.isActive
    return toPublic(user)
  },
  updateSelf(
    actorId: number,
    input: { username?: string; fullName?: string; password?: string; currentPassword?: string },
  ) {
    const user = users.find((item) => item.id === actorId && item.isActive)
    if (!user) throw Object.assign(new Error('Unauthorized'), { status: 401 })
    if (input.currentPassword !== undefined && input.currentPassword !== user.password) {
      throw Object.assign(new Error('Current password is incorrect'), { status: 401 })
    }
    if (input.username && users.some((u) => u.username === input.username && u.id !== actorId)) {
      throw Object.assign(new Error('That username is already in use'), { status: 409 })
    }
    if (input.username !== undefined) user.username = input.username
    if (input.fullName !== undefined) user.fullName = input.fullName
    if (input.password !== undefined) user.password = input.password
    return toPublic(user)
  },
  deleteUser(actorId: number, id: number) {
    if (actorId === id) throw Object.assign(new Error('You cannot delete your own account'), { status: 409 })
    const user = users.find((item) => item.id === id)
    if (!user) throw Object.assign(new Error('User not found'), { status: 404 })
    const remainingAdmins = users.filter((item) => item.role === 'ADMIN' && item.isActive && item.id !== id)
    if (user.role === 'ADMIN' && user.isActive && remainingAdmins.length === 0) {
      throw Object.assign(new Error('The shop needs at least one active admin'), { status: 409 })
    }
    if ([...receiptOwners.values()].includes(id)) {
      throw Object.assign(new Error('This person has receipts. Disable the account instead of deleting it.'), { status: 409 })
    }
    users = users.filter((item) => item.id !== id)
  },
  listProducts(page: number, limit: number, search: string) {
    const capped = Math.min(Math.max(limit, 1), 100)
    const current = Math.max(page, 1)
    const needle = search.trim().toLowerCase()
    const visible = products.filter((product) => {
      if (product.deletedAt) return false
      if (!needle) return true
      return (
        product.name.toLowerCase().includes(needle) ||
        (product.description ?? '').toLowerCase().includes(needle)
      )
    })
    const total = visible.length
    const start = (current - 1) * capped
    return {
      data: visible.slice(start, start + capped),
      meta: { page: current, limit: capped, total, totalPages: Math.ceil(total / capped) },
    }
  },
  createProduct(input: { name: string; description: string; price: string }) {
    const product: Product = {
      id: nextProductId++,
      name: input.name.trim(),
      description: input.description.trim() || null,
      price: normalizeEgp(input.price),
      deletedAt: null,
    }
    products.unshift(product)
    return product
  },
  updateProduct(id: number, input: { name: string; description: string; price: string }) {
    const product = products.find((item) => item.id === id && !item.deletedAt)
    if (!product) throw Object.assign(new Error('Service not found'), { status: 404 })
    product.name = input.name.trim()
    product.description = input.description.trim() || null
    product.price = normalizeEgp(input.price)
    return product
  },
  deleteProduct(id: number) {
    const product = products.find((item) => item.id === id && !item.deletedAt)
    if (!product) throw Object.assign(new Error('Service not found'), { status: 404 })
    product.deletedAt = new Date().toISOString()
  },
  settings() {
    return cloneSettings()
  },
  saveSettings(next: ReceiptSettings) {
    settings = JSON.parse(JSON.stringify(next)) as ReceiptSettings
    return cloneSettings()
  },
  createReceipt(
    input: {
      items: { productId: number; qty: number }[]
      discount: string
      paymentMethod: string
      amountReceived: string
      customerName: string
    },
    key: string | null,
    cashierId: number,
  ) {
    if (!key) throw Object.assign(new Error('Idempotency-Key header is required'), { status: 400 })
    const existingId = idempotency.get(key)
    if (existingId) return receipts.find((receipt) => receipt.id === existingId)!
    if (!input.items?.length) throw Object.assign(new Error('اختر خدمة واحدة على الأقل'), { status: 400 })
    const seenIds = new Set<number>()
    const lines = input.items.map((item) => {
      if (item.qty !== 1) {
        throw Object.assign(new Error('الكمية يجب أن تكون 1 لكل خدمة'), { status: 400 })
      }
      if (seenIds.has(item.productId)) {
        throw Object.assign(new Error('لا يمكن تكرار نفس الخدمة في نفس الفاتورة'), { status: 400 })
      }
      seenIds.add(item.productId)
      const product = products.find((row) => row.id === item.productId && !row.deletedAt)
      if (!product) throw Object.assign(new Error('إحدى الخدمات المختارة لم تعد متاحة'), { status: 400 })
      return { product, qty: 1 }
    })
    const totals = calculateTotals(
      lines.map((line) => ({ unitPrice: line.product.price, qty: line.qty })),
      input.discount || '0',
    )
    const card = input.paymentMethod === 'card'
    if (!card && input.paymentMethod !== 'cash') {
      throw Object.assign(new Error('Payment method must be cash or card'), { status: 400 })
    }
    const amountReceived = card ? totals.total : input.amountReceived
    let changeGiven: string
    try {
      changeGiven = calculateChange(totals.total, amountReceived)
    } catch (error) {
      throw Object.assign(new Error(error instanceof Error ? error.message : 'Check the amount received'), { status: 400 })
    }
    receiptCounter += 1
    const receipt: Receipt = {
      id: nextReceiptId++,
      receiptNo: receiptCounter,
      subtotal: totals.subtotal,
      discount: totals.discount,
      total: totals.total,
      paymentMethod: card ? 'card' : 'cash',
      amountReceived: normalizeEgp(amountReceived),
      changeGiven,
      customerName: input.customerName.trim() || null,
      createdAt: new Date().toISOString(),
      updatedById: null,
      updatedBy: null,
      updatedAt: null,
      items: lines.map((line) => ({
        productId: line.product.id,
        nameSnapshot: line.product.name,
        unitPrice: line.product.price,
        qty: line.qty,
        lineTotal: new Decimal(line.product.price).times(line.qty).toFixed(2),
      })),
      settings: cloneSettings(),
      prints: [],
    }
    receipts.unshift(receipt)
    receiptOwners.set(receipt.id, cashierId)
    idempotency.set(key, receipt.id)
    return receipt
  },
  updateReceipt(
    id: number,
    input: {
      items?: { productId: number; qty: number }[]
      discount?: string
      paymentMethod?: 'cash' | 'card'
      amountReceived?: string | null
      customerName?: string | null
    },
    actorId: number,
  ) {
    const receipt = this.getReceipt(id)
    const actor = users.find((user) => user.id === actorId)
    if (!actor) throw Object.assign(new Error('Unauthorized'), { status: 401 })

    let nextItems = receipt.items
    if (input.items !== undefined) {
      if (!input.items.length) {
        throw Object.assign(new Error('اختر خدمة واحدة على الأقل'), { status: 400 })
      }
      const seenIds = new Set<number>()
      const existingByProductId = new Map(
        receipt.items
          .filter((item): item is typeof item & { productId: number } => item.productId !== null)
          .map((item) => [item.productId, item]),
      )
      nextItems = input.items.map((item) => {
        if (item.qty !== 1) {
          throw Object.assign(new Error('الكمية يجب أن تكون 1 لكل خدمة'), { status: 400 })
        }
        if (seenIds.has(item.productId)) {
          throw Object.assign(new Error('لا يمكن تكرار نفس الخدمة في نفس الفاتورة'), { status: 400 })
        }
        seenIds.add(item.productId)
        const preserved = existingByProductId.get(item.productId)
        if (preserved) return preserved
        const product = products.find((row) => row.id === item.productId && !row.deletedAt)
        if (!product) {
          throw Object.assign(new Error('إحدى الخدمات المختارة لم تعد متاحة'), { status: 400 })
        }
        return {
          productId: product.id,
          nameSnapshot: product.name,
          unitPrice: product.price,
          qty: 1,
          lineTotal: new Decimal(product.price).toFixed(2),
        }
      })
    }

    const nextDiscount = input.discount !== undefined ? input.discount.trim() || '0.00' : receipt.discount
    const nextPaymentMethod = input.paymentMethod ?? (receipt.paymentMethod === 'card' ? 'card' : 'cash')
    const totals = calculateTotals(
      nextItems.map((item) => ({ unitPrice: item.unitPrice, qty: item.qty })),
      nextDiscount,
    )
    const card = nextPaymentMethod === 'card'
    const rawReceived =
      card
        ? totals.total
        : input.amountReceived !== undefined
          ? (input.amountReceived ?? '')
          : receipt.amountReceived
    let changeGiven: string
    try {
      changeGiven = calculateChange(totals.total, rawReceived)
    } catch (error) {
      throw Object.assign(new Error(error instanceof Error ? error.message : 'Check the amount received'), { status: 400 })
    }

    receipt.items = nextItems
    receipt.subtotal = totals.subtotal
    receipt.discount = totals.discount
    receipt.total = totals.total
    receipt.paymentMethod = nextPaymentMethod
    receipt.amountReceived = normalizeEgp(rawReceived)
    receipt.changeGiven = changeGiven
    receipt.customerName =
      input.customerName !== undefined ? input.customerName?.trim() || null : receipt.customerName
    receipt.updatedById = actor.id
    receipt.updatedBy = toPublic(actor)
    receipt.updatedAt = new Date().toISOString()
    return receipt
  },
  listReceipts(page: number, limit: number, search: string, from: string, to: string) {
    const capped = Math.min(Math.max(limit, 1), 100)
    const current = Math.max(page, 1)
    const needle = search.trim().toLowerCase()
    const visible = receipts.filter((receipt) => {
      const day = cairoDateKey(receipt.createdAt)
      if (from && day < from) return false
      if (to && day > to) return false
      if (!needle) return true
      return (
        String(receipt.receiptNo).includes(needle) ||
        (receipt.customerName ?? '').toLowerCase().includes(needle) ||
        receipt.items.some((item) => item.nameSnapshot.toLowerCase().includes(needle))
      )
    })
    const total = visible.length
    const start = (current - 1) * capped
    return {
      data: visible.slice(start, start + capped),
      meta: { page: current, limit: capped, total, totalPages: Math.ceil(total / capped) },
    }
  },
  getReceipt(id: number) {
    const receipt = receipts.find((item) => item.id === id)
    if (!receipt) throw Object.assign(new Error('Receipt not found'), { status: 404 })
    return receipt
  },
  printReceipt(id: number) {
    const receipt = this.getReceipt(id)
    receipt.prints.push({ isReprint: receipt.prints.length > 0, printedAt: new Date().toISOString() })
    return receipt
  },
  listExpenses() {
    return expenses
  },
  createExpense(input: { title: string; amount: string; note: string; spentAt: string }) {
    const expense: Expense = {
      id: nextExpenseId++,
      title: input.title.trim(),
      amount: normalizeEgp(input.amount),
      note: input.note.trim() || null,
      spentAt: input.spentAt,
    }
    expenses.unshift(expense)
    return expense
  },
  updateExpense(id: number, input: { title: string; amount: string; note: string; spentAt: string }) {
    const expense = expenses.find((item) => item.id === id)
    if (!expense) throw Object.assign(new Error('Expense not found'), { status: 404 })
    expense.title = input.title.trim()
    expense.amount = normalizeEgp(input.amount)
    expense.note = input.note.trim() || null
    expense.spentAt = input.spentAt
    return expense
  },
  deleteExpense(id: number) {
    if (!expenses.some((item) => item.id === id)) throw Object.assign(new Error('Expense not found'), { status: 404 })
    expenses = expenses.filter((item) => item.id !== id)
  },
  incomeReport(fromDay?: string, toDay?: string) {
    const { start, end, from, to } = getCairoDateRange(fromDay, toDay, 'Africa/Cairo')
    const sales = receipts
      .filter((receipt) => {
        const time = new Date(receipt.createdAt).getTime()
        return time >= start.getTime() && time < end.getTime()
      })
      .reduce((sum, receipt) => sum.plus(receipt.total), new Decimal(0))
    const spent = expenses
      .filter((expense) => {
        const time = new Date(expense.spentAt).getTime()
        return time >= start.getTime() && time < end.getTime()
      })
      .reduce((sum, expense) => sum.plus(expense.amount), new Decimal(0))
    return {
      totalSales: sales.toFixed(2),
      totalExpenses: spent.toFixed(2),
      net: sales.minus(spent).toFixed(2),
      from,
      to,
    }
  },
  today() {
    return this.incomeReport()
  },
}
