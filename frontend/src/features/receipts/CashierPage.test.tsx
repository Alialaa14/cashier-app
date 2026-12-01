import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { seedAdmin, signToken, store } from '../../mocks/db.ts'
import { server } from '../../test/setup.ts'
import { renderWithProviders } from '../../test/utils.tsx'
import { CashierPage } from './CashierPage.tsx'

describe('CashierPage', () => {
  it('blocks words in numeric fields, has no quantity counter, disables Pay while submitting, and reuses Idempotency-Key on retry', async () => {
    const admin = seedAdmin()
    const token = signToken({ ...admin, password: 'secret' })
    store.createProduct({ name: 'قص شعر', description: 'حلاقة كلاسيك', price: '100.00' })

    const keys: Array<string | null> = []
    let attempt = 0
    let releaseFirstRequest!: () => void
    const firstGate = new Promise<void>((resolve) => {
      releaseFirstRequest = resolve
    })

    server.use(
      http.post('/receipts', async ({ request }) => {
        attempt += 1
        keys.push(request.headers.get('Idempotency-Key'))
        if (attempt === 1) {
          await firstGate
          return HttpResponse.json(
            { statusCode: 500, message: 'خطأ مؤقت في الخادم', error: 'Internal Server Error' },
            { status: 500 },
          )
        }
        const body = (await request.json()) as {
          items: { productId: number; qty: number }[]
          discount: string
          paymentMethod: string
          amountReceived: string
          customerName: string
        }
        return HttpResponse.json(
          store.createReceipt(body, request.headers.get('Idempotency-Key'), admin.id),
        )
      }),
    )

    let receiptTextAtPrintTime: string | null = null
    const printSpy = vi.fn(() => {
      receiptTextAtPrintTime = document.getElementById('receipt')?.textContent ?? null
    })
    vi.stubGlobal('print', printSpy)

    const user = userEvent.setup()
    renderWithProviders(<CashierPage />, { user: admin, token })

    const serviceButton = await screen.findByRole('button', { name: /قص شعر/i })
    await user.click(serviceButton)

    // No quantity counter buttons (+ / -)
    expect(screen.queryByRole('button', { name: /increase|decrease|^\+$|^−$/i })).not.toBeInTheDocument()

    // Numeric input strips letters/words
    const receivedInput = screen.getByLabelText(/المبلغ المدفوع/i) as HTMLInputElement
    await user.type(receivedInput, 'abc120xyz')
    expect(receivedInput.value).toBe('120')

    const payButton = screen.getByRole('button', { name: 'دفع وطباعة' })
    expect(payButton).toBeEnabled()

    await user.click(payButton)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'جاري التنفيذ…' })).toBeDisabled()
    })

    releaseFirstRequest()

    expect(await screen.findByRole('alert')).toHaveTextContent('خطأ مؤقت في الخادم')

    const retryButton = screen.getByRole('button', { name: 'دفع وطباعة' })
    expect(retryButton).toBeEnabled()
    await user.click(retryButton)

    expect(await screen.findByText(/تم حفظ الفاتورة #1001 بنجاح/)).toBeInTheDocument()
    await waitFor(() => {
      expect(printSpy).toHaveBeenCalledTimes(1)
    })
    expect(receiptTextAtPrintTime).toContain('#1001')
    expect(keys).toHaveLength(2)
    expect(keys[0]).toBeTruthy()
    expect(keys[1]).toBe(keys[0])
  })
})
