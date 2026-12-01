import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Receipt as ReceiptType, ReceiptSettings } from '../types/domain.ts'
import { Receipt } from './Receipt.tsx'

const baseSettings: ReceiptSettings = {
  shopName: 'صالون القمة',
  address: '12 شارع التحرير، القاهرة',
  phone: '01001234567',
  logoText: 'PQ',
  footer: 'شكراً لزيارتكم',
  taxNumber: 'TAX-998877',
  showAddress: true,
  showPhone: true,
  showTaxNumber: true,
  showFooter: true,
  showLogo: true,
  paperWidth: 80,
}

const baseReceipt: ReceiptType = {
  id: 1,
  receiptNo: 1005,
  subtotal: '150.00',
  discount: '10.00',
  total: '140.00',
  paymentMethod: 'cash',
  amountReceived: '200.00',
  changeGiven: '60.00',
  customerName: 'أحمد علي',
  createdAt: '2026-12-01T12:00:00.000Z',
  updatedById: null,
  updatedBy: null,
  updatedAt: null,
  items: [
    { productId: 1, nameSnapshot: 'قص شعر رجالي', unitPrice: '100.00', qty: 1, lineTotal: '100.00' },
    { productId: 2, nameSnapshot: 'تحديد دقن', unitPrice: '50.00', qty: 1, lineTotal: '50.00' },
  ],
  settings: baseSettings,
  prints: [],
}

describe('Receipt', () => {
  it('renders all fields, Arabic RTL text, and EGP money amounts', () => {
    render(<Receipt receipt={baseReceipt} />)

    expect(screen.getByText('صالون القمة')).toHaveAttribute('dir', 'auto')
    expect(screen.getByText('PQ')).toBeInTheDocument()
    expect(screen.getByText('12 شارع التحرير، القاهرة')).toBeInTheDocument()
    expect(screen.getByText('01001234567')).toBeInTheDocument()
    expect(screen.getByText(/TAX-998877/)).toBeInTheDocument()
    expect(screen.getByText('#1005')).toBeInTheDocument()
    expect(screen.getByText('أحمد علي')).toHaveAttribute('dir', 'auto')
    expect(screen.getByText('قص شعر رجالي')).toHaveAttribute('dir', 'auto')
    expect(screen.getByText('150.00 ج.م')).toBeInTheDocument()
    expect(screen.getByText('10.00 ج.م')).toBeInTheDocument()
    expect(screen.getByText('140.00 ج.م')).toBeInTheDocument()
    expect(screen.getByText('200.00 ج.م')).toBeInTheDocument()
    expect(screen.getByText('60.00 ج.م')).toBeInTheDocument()
    expect(screen.getByText('شكراً لزيارتكم')).toBeInTheDocument()
    expect(screen.queryByText(/REPRINT/)).not.toBeInTheDocument()
  })

  it('respects hidden fields from template settings and paper width', () => {
    const hiddenSettings: ReceiptSettings = {
      ...baseSettings,
      showAddress: false,
      showPhone: false,
      showTaxNumber: false,
      showFooter: false,
      showLogo: false,
      paperWidth: 58,
    }

    const { container } = render(<Receipt receipt={baseReceipt} settings={hiddenSettings} />)

    expect(screen.getByText('صالون القمة')).toBeInTheDocument()
    expect(screen.queryByText('PQ')).not.toBeInTheDocument()
    expect(screen.queryByText('12 شارع التحرير، القاهرة')).not.toBeInTheDocument()
    expect(screen.queryByText('01001234567')).not.toBeInTheDocument()
    expect(screen.queryByText(/TAX-998877/)).not.toBeInTheDocument()
    expect(screen.queryByText('شكراً لزيارتكم')).not.toBeInTheDocument()
    expect(container.querySelector('#receipt')).toHaveAttribute('data-paper-width', '58')
  })

  it('shows REPRINT marker when receipt has a reprint entry', () => {
    const reprinted: ReceiptType = {
      ...baseReceipt,
      prints: [
        { isReprint: false, printedAt: '2026-12-01T12:00:05.000Z' },
        { isReprint: true, printedAt: '2026-12-01T12:05:00.000Z' },
      ],
    }

    render(<Receipt receipt={reprinted} />)
    expect(screen.getByText(/REPRINT/)).toBeInTheDocument()
  })
})
