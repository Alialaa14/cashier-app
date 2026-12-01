import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { seedAdmin, signToken, store } from '../../mocks/db.ts'
import { renderWithProviders } from '../../test/utils.tsx'
import { EditReceiptPage } from './EditReceiptPage.tsx'
import { ReceiptDetailPage } from './ReceiptDetailPage.tsx'
import { ReceiptsPage } from './ReceiptsPage.tsx'

describe('Receipt editing flow (EditReceiptPage, ReceiptDetailPage, ReceiptsPage)', () => {
  it('updates receipt cart products, recalculates totals, and displays updatedBy and updatedAt in detail and list views', async () => {
    const admin = seedAdmin()
    const cashier = store.createUser({
      username: 'cashier1',
      password: 'secret123',
      fullName: 'كريم الكاشير',
      role: 'EMPLOYEE',
    })
    const cashierToken = signToken({ ...cashier, password: 'secret123' })

    const haircut = store.createProduct({ name: 'قص شعر', description: '', price: '100.00' })
    const beard = store.createProduct({ name: 'تحديد ذقن', description: '', price: '50.00' })
    store.createProduct({ name: 'حلاقة كاملة', description: '', price: '75.00' })

    const created = store.createReceipt(
      {
        items: [
          { productId: haircut.id, qty: 1 },
          { productId: beard.id, qty: 1 },
        ],
        discount: '10.00',
        paymentMethod: 'cash',
        amountReceived: '200.00',
        customerName: 'أحمد',
      },
      'init-receipt-key',
      admin.id,
    )

    const user = userEvent.setup()
    renderWithProviders(
      <Routes>
        <Route path="/receipts" element={<ReceiptsPage />} />
        <Route path="/receipts/:id" element={<ReceiptDetailPage />} />
        <Route path="/receipts/:id/edit" element={<EditReceiptPage />} />
      </Routes>,
      {
        initialEntries: [`/receipts/${created.id}/edit`],
        user: cashier,
        token: cashierToken,
      },
    )

    expect(await screen.findByRole('heading', { name: /تعديل الفاتورة #1001/ })).toBeInTheDocument()
    expect(screen.getByDisplayValue('أحمد')).toBeInTheDocument()
    expect(screen.getByDisplayValue('10.00')).toBeInTheDocument()
    expect(screen.getByDisplayValue('200.00')).toBeInTheDocument()

    // Remove beard (50) and add shave (75) -> subtotal 175.00, discount 10.00 -> total 165.00
    await user.click(screen.getByRole('button', { name: 'حذف تحديد ذقن' }))
    await user.click(await screen.findByRole('button', { name: /حلاقة كاملة/ }))

    const customerInput = screen.getByLabelText(/اسم العميل/)
    await user.clear(customerInput)
    await user.type(customerInput, 'أحمد محدث')

    const saveButton = screen.getByRole('button', { name: 'حفظ التعديلات' })
    await user.click(saveButton)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'فاتورة #1001' })).toBeInTheDocument()
    })

    expect(screen.getByRole('status')).toHaveTextContent('تم تحديث الفاتورة #1001 بنجاح')
    expect(screen.getByText(/آخر تعديل:/)).toHaveTextContent('كريم الكاشير')

    const printableReceipt = document.getElementById('receipt')
    expect(printableReceipt).not.toBeNull()
    expect(printableReceipt?.textContent).toContain('حلاقة كاملة')
    expect(printableReceipt?.textContent).not.toContain('تحديد ذقن')
    expect(printableReceipt?.textContent).toContain('165.00')
    expect(printableReceipt?.textContent).not.toContain('آخر تعديل')
  })

  it('shows last updated user/time and edit link in ReceiptsPage', async () => {
    const admin = seedAdmin()
    const token = signToken({ ...admin, password: 'secret123' })
    const haircut = store.createProduct({ name: 'قص شعر', description: '', price: '100.00' })
    const created = store.createReceipt(
      {
        items: [{ productId: haircut.id, qty: 1 }],
        discount: '0.00',
        paymentMethod: 'card',
        amountReceived: '100.00',
        customerName: 'طارق',
      },
      'list-key-1',
      admin.id,
    )
    store.updateReceipt(created.id, { customerName: 'طارق علي' }, admin.id)

    renderWithProviders(
      <Routes>
        <Route path="/receipts" element={<ReceiptsPage />} />
      </Routes>,
      { initialEntries: ['/receipts'], user: admin, token },
    )

    expect(await screen.findByText('#1001')).toBeInTheDocument()
    expect(screen.getByText('Shop Admin')).toBeInTheDocument()
    const editLink = screen.getByRole('link', { name: 'تعديل' })
    expect(editLink).toHaveAttribute('href', `/receipts/${created.id}/edit`)
  })
})
