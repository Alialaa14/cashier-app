export type Role = 'ADMIN' | 'EMPLOYEE'

export type PublicUser = {
  id: number
  username: string
  fullName: string
  role: Role
  isActive: boolean
}

export type Product = {
  id: number
  name: string
  description: string | null
  price: string
  deletedAt: string | null
}

export type PageMeta = {
  page: number
  limit: number
  total: number
  totalPages: number
}

export type Page<T> = {
  data: T[]
  meta: PageMeta
}

export type ReceiptSettings = {
  shopName: string
  address: string
  phone: string
  logoText: string
  footer: string
  taxNumber: string
  showAddress: boolean
  showPhone: boolean
  showTaxNumber: boolean
  showFooter: boolean
  showLogo: boolean
  paperWidth: 58 | 80
}

export type ReceiptItem = {
  productId: number | null
  nameSnapshot: string
  unitPrice: string
  qty: number
  lineTotal: string
}

export type ReceiptPrint = {
  isReprint: boolean
  printedAt: string
}

export type Receipt = {
  id: number
  receiptNo: number
  subtotal: string
  discount: string
  total: string
  paymentMethod: string
  amountReceived: string
  changeGiven: string
  customerName: string | null
  createdAt: string
  updatedById: number | null
  updatedBy: PublicUser | null
  updatedAt: string | null
  items: ReceiptItem[]
  settings: ReceiptSettings
  prints: ReceiptPrint[]
}

export type Expense = {
  id: number
  title: string
  amount: string
  note: string | null
  spentAt: string
  createdById?: number
  createdAt?: string
  updatedAt?: string
}

export type ExpenseDetail = Expense & {
  createdBy: PublicUser
}

export type CartItem = {
  productId: number
  name: string
  unitPrice: string
  qty: 1
  lineTotal: string
}

export type CartState = {
  items: CartItem[]
  subtotal: string
  discount: string
  total: string
  paymentMethod: 'cash' | 'card'
  amountReceived: string | null
  changeGiven: string | null
  customerName: string | null
  idempotencyKey: string
}

export type IncomeReport = {
  totalSales: string
  totalExpenses: string
  net: string
  from: string
  to: string
}

export type TodayReport = IncomeReport

export type HealthStatus = {
  status: string
  database: string
}
