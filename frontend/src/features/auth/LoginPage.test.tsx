import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { seedAdmin } from '../../mocks/db.ts'
import { renderWithProviders } from '../../test/utils.tsx'
import { LoginPage } from './LoginPage.tsx'

describe('LoginPage', () => {
  it('validates empty fields before submitting', async () => {
    seedAdmin()
    const user = userEvent.setup()

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<LoginPage />} />
      </Routes>,
      { initialEntries: ['/login'] },
    )

    await user.click(screen.getByRole('button', { name: /^دخول$/ }))

    expect(await screen.findByText('اسم المستخدم مطلوب')).toBeInTheDocument()
    expect(screen.getByText('كلمة المرور مطلوبة')).toBeInTheDocument()
  })

  it('shows server error on wrong credentials', async () => {
    seedAdmin()
    const user = userEvent.setup()

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<LoginPage />} />
      </Routes>,
      { initialEntries: ['/login'] },
    )

    await user.type(screen.getByLabelText('اسم المستخدم'), 'admin')
    await user.type(screen.getByLabelText('كلمة المرور'), 'wrongpass')
    await user.click(screen.getByRole('button', { name: /^دخول$/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('اسم المستخدم أو كلمة المرور غير صحيحة')
  })

  it('redirects to cashier page on successful login', async () => {
    seedAdmin()
    const user = userEvent.setup()

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/receipts/new" element={<div>صفحة الكاشير</div>} />
      </Routes>,
      { initialEntries: ['/login'] },
    )

    await user.type(screen.getByLabelText('اسم المستخدم'), 'admin')
    await user.type(screen.getByLabelText('كلمة المرور'), 'secret123')
    await user.click(screen.getByRole('button', { name: /^دخول$/ }))

    await waitFor(() => {
      expect(screen.getByText('صفحة الكاشير')).toBeInTheDocument()
    })
  })
})
