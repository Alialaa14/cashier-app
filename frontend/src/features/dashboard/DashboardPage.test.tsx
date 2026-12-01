import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { seedAdmin, signToken, store } from '../../mocks/db.ts'
import { renderWithProviders } from '../../test/utils.tsx'
import { DashboardPage } from './DashboardPage.tsx'

describe('DashboardPage (Income report with date search)', () => {
  it('filters income report by from and to dates', async () => {
    const admin = seedAdmin()
    const token = signToken({ ...admin, password: 'secret' })
    const product = store.createProduct({ name: 'قص شعر', description: '', price: '100.00' })

    // Create a receipt today
    store.createReceipt(
      {
        items: [{ productId: product.id, qty: 1 }],
        discount: '0.00',
        paymentMethod: 'cash',
        amountReceived: '100.00',
        customerName: '',
      },
      'dash-key-1',
      admin.id,
    )

    // Create an expense on a past date (2025-01-10)
    store.createExpense({
      title: 'إيجار قديم',
      amount: '40.00',
      note: '',
      spentAt: '2025-01-10T12:00:00.000Z',
    })

    const user = userEvent.setup()
    renderWithProviders(<DashboardPage />, { user: admin, token })

    // Today's income shows 100.00 sales and 0.00 expenses
    expect(await screen.findByText('إجمالي المبيعات')).toBeInTheDocument()
    expect(screen.getAllByText('100.00 ج.م').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('0.00 ج.م')).toBeInTheDocument()

    // Search specifically for 2025-01-10
    fireEvent.change(screen.getByLabelText('من تاريخ'), { target: { value: '2025-01-10' } })
    fireEvent.change(screen.getByLabelText('إلى تاريخ'), { target: { value: '2025-01-10' } })
    await user.click(screen.getByRole('button', { name: 'بحث في الدخل' }))

    await waitFor(() => {
      expect(screen.getByText('40.00 ج.م')).toBeInTheDocument()
      expect(screen.getByText('-40.00 ج.م')).toBeInTheDocument()
    })
  })
})
