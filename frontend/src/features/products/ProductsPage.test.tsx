import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { seedAdmin, signToken, store } from '../../mocks/db.ts'
import { server } from '../../test/setup.ts'
import { renderWithProviders } from '../../test/utils.tsx'
import { ProductsPage } from './ProductsPage.tsx'

function setupAdminSession() {
  const admin = seedAdmin()
  const token = signToken({ ...admin, password: 'secret' })
  return { admin, token }
}

describe('ProductsPage', () => {
  it('debounces search so rapid typing sends one search request', async () => {
    const { admin, token } = setupAdminSession()
    store.createProduct({ name: 'Haircut', description: 'Classic', price: '80.00' })
    store.createProduct({ name: 'Beard Trim', description: 'Sharp', price: '50.00' })

    const searches: string[] = []
    server.use(
      http.get('/products', ({ request }) => {
        const url = new URL(request.url)
        const search = url.searchParams.get('search') ?? ''
        searches.push(search)
        return HttpResponse.json(
          store.listProducts(
            Number(url.searchParams.get('page') ?? 1),
            Number(url.searchParams.get('limit') ?? 20),
            search,
          ),
        )
      }),
    )

    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      renderWithProviders(<ProductsPage />, { user: admin, token })

      await screen.findByText('Haircut')
      const initialCount = searches.length

      const searchBox = screen.getByRole('searchbox', { name: 'بحث في الخدمات' })
      fireEvent.change(searchBox, { target: { value: 'B' } })
      fireEvent.change(searchBox, { target: { value: 'Be' } })
      fireEvent.change(searchBox, { target: { value: 'Bea' } })
      fireEvent.change(searchBox, { target: { value: 'Beard' } })

      expect(searches.length).toBe(initialCount)

      await act(async () => {
        await vi.advanceTimersByTimeAsync(350)
      })

      await waitFor(() => {
        expect(searches.length).toBe(initialCount + 1)
      })
      expect(searches[searches.length - 1]).toBe('Beard')
      expect(screen.queryByText('Haircut')).not.toBeInTheDocument()
      expect(screen.getByText('Beard Trim')).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('renders empty state when no services exist', async () => {
    const { admin, token } = setupAdminSession()

    renderWithProviders(<ProductsPage />, { user: admin, token })
    expect(await screen.findByText('لا توجد خدمات')).toBeInTheDocument()
  })

  it('paginates across pages', async () => {
    const { admin, token } = setupAdminSession()
    const user = userEvent.setup()

    for (let i = 1; i <= 25; i++) {
      store.createProduct({ name: `Service ${i}`, description: '', price: '50.00' })
    }

    renderWithProviders(<ProductsPage />, { user: admin, token })
    expect(await screen.findByText('Service 25')).toBeInTheDocument()
    expect(screen.getByText(/صفحة/)).toHaveTextContent('صفحة 1 من 2')

    await user.click(screen.getByRole('button', { name: 'التالي' }))

    expect(await screen.findByText('Service 1')).toBeInTheDocument()
    expect(screen.getByText(/صفحة/)).toHaveTextContent('صفحة 2 من 2')
  })

  it('confirms before deleting a service', async () => {
    const { admin, token } = setupAdminSession()
    store.createProduct({ name: 'قص شعر', description: 'حلاقة', price: '100.00' })
    const user = userEvent.setup()

    renderWithProviders(<ProductsPage />, { user: admin, token })

    await screen.findByText('قص شعر')
    await user.click(screen.getByRole('button', { name: 'حذف' }))

    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('قص شعر')

    await user.click(within(dialog).getByRole('button', { name: 'حذف' }))

    await waitFor(() => {
      expect(screen.queryByText('قص شعر')).not.toBeInTheDocument()
    })
  })
})
