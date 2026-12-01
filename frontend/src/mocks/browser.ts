import { setupWorker } from 'msw/browser'
import { seedAdmin, store } from './db.ts'
import { handlers } from './handlers.ts'

// Seed initial admin + sample employee & data for standalone UI preview (tests call resetDb() directly).
const admin = seedAdmin()
store.createUser({
  username: 'barber',
  password: 'secret123',
  fullName: 'كريم الحلاق',
  role: 'EMPLOYEE',
})

const sampleServices = [
  { name: 'قص شعر كلاسيك', description: 'قص وتصفيف احترافي', price: '100.00' },
  { name: 'تحديد دقن', description: 'تحديد بالموس والفوطة الساخنة', price: '60.00' },
  { name: 'قص شعر + دقن', description: 'الباقة الكاملة', price: '150.00' },
  { name: 'حمام كريم وبخار', description: 'عناية بالشعر بالبخار', price: '80.00' },
  { name: 'تنظيف بشرة', description: 'تنظيف عميق للبشرة', price: '120.00' },
  { name: 'قص أطفال', description: 'قصة مخصصة للأطفال', price: '75.00' },
]

const createdProducts = [...sampleServices].reverse().map((service) => store.createProduct(service))

store.createReceipt(
  {
    items: [{ productId: createdProducts[createdProducts.length - 1].id, qty: 1 }],
    discount: '0.00',
    paymentMethod: 'cash',
    amountReceived: '150.00',
    customerName: 'كريم محمود',
  },
  'preview-seed-receipt-1',
  admin.id,
)

store.createExpense({
  title: 'شفرات ومناشف',
  amount: '180.00',
  note: 'مستلزمات يومية للصالون',
  spentAt: new Date().toISOString(),
})

export const worker = setupWorker(...handlers)
