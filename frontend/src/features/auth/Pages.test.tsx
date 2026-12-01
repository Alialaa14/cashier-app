import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { seedAdmin, signToken } from '../../mocks/db.ts'
import { renderWithProviders } from '../../test/utils.tsx'
import { NotFoundPage } from '../system/NotFoundPage.tsx'
import { AccountPage } from './AccountPage.tsx'
import { UnauthorizedPage } from './UnauthorizedPage.tsx'

describe('NotFoundPage, UnauthorizedPage & AccountPage', () => {
  it('renders 404 NotFoundPage with home link', () => {
    renderWithProviders(
      <Routes>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>,
      { initialEntries: ['/missing-route'] },
    )

    expect(screen.getByText('404')).toBeInTheDocument()
    expect(screen.getByText('الصفحة غير موجودة')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'الذهاب إلى تسجيل الدخول' })).toHaveAttribute('href', '/login')
  })

  it('renders 403 UnauthorizedPage with current user role info', () => {
    renderWithProviders(<UnauthorizedPage />, {
      user: { id: 2, username: 'barber', fullName: 'كريم', role: 'EMPLOYEE', isActive: true },
      token: 'tok',
    })

    expect(screen.getByText('403')).toBeInTheDocument()
    expect(screen.getByText('غير مصرح لك بالوصول')).toBeInTheDocument()
    expect(screen.getByText(/موظف كاشير/)).toBeInTheDocument()
  })

  it('updates authenticated user credentials on AccountPage', async () => {
    const admin = seedAdmin()
    const token = signToken({ ...admin, password: 'secret123' })
    const user = userEvent.setup()

    renderWithProviders(<AccountPage />, { user: admin, token })

    const fullNameInput = screen.getByLabelText('الاسم الكامل')
    await user.clear(fullNameInput)
    await user.type(fullNameInput, 'مدير الصالون')
    await user.click(screen.getByRole('button', { name: 'حفظ التغييرات' }))

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('تم تحديث بيانات حسابك بنجاح.')
    })
  })
})
