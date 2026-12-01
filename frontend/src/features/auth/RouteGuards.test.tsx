import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../../test/utils.tsx'
import type { PublicUser } from '../../types/domain.ts'
import { RequireAuth, RequireRole } from './RouteGuards.tsx'
import { UnauthorizedPage } from './UnauthorizedPage.tsx'

const adminUser: PublicUser = {
  id: 1,
  username: 'admin',
  fullName: 'Owner',
  role: 'ADMIN',
  isActive: true,
}

const employeeUser: PublicUser = {
  id: 2,
  username: 'barber1',
  fullName: 'Karim',
  role: 'EMPLOYEE',
  isActive: true,
}

describe('RequireAuth & RequireRole', () => {
  it('redirects unauthenticated users to login page', () => {
    renderWithProviders(
      <Routes>
        <Route
          path="/receipts/new"
          element={
            <RequireAuth>
              <div>Cashier Page</div>
            </RequireAuth>
          }
        />
        <Route path="/login" element={<div>Login Page</div>} />
      </Routes>,
      { initialEntries: ['/receipts/new'] },
    )

    expect(screen.getByText('Login Page')).toBeInTheDocument()
  })

  it('allows admin users to view admin-only route', () => {
    renderWithProviders(
      <Routes>
        <Route
          path="/dashboard"
          element={
            <RequireRole roles={['ADMIN']}>
              <div>Admin Dashboard</div>
            </RequireRole>
          }
        />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />
      </Routes>,
      { initialEntries: ['/dashboard'], user: adminUser, token: 'tok' },
    )

    expect(screen.getByText('Admin Dashboard')).toBeInTheDocument()
  })

  it('redirects employees away from admin-only routes to the authorization page', () => {
    renderWithProviders(
      <Routes>
        <Route
          path="/dashboard"
          element={
            <RequireRole roles={['ADMIN']}>
              <div>Admin Dashboard</div>
            </RequireRole>
          }
        />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />
      </Routes>,
      { initialEntries: ['/dashboard'], user: employeeUser, token: 'tok' },
    )

    expect(screen.getByText('غير مصرح لك بالوصول')).toBeInTheDocument()
    expect(screen.queryByText('Admin Dashboard')).not.toBeInTheDocument()
  })
})
