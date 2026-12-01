import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell.tsx'
import { GlobalApiLoader } from './components/Loader.tsx'
import { AccountPage } from './features/auth/AccountPage.tsx'
import { AuthProvider } from './features/auth/AuthProvider.tsx'
import { LoginPage } from './features/auth/LoginPage.tsx'
import { RequireAuth, RequireRole } from './features/auth/RouteGuards.tsx'
import { UnauthorizedPage } from './features/auth/UnauthorizedPage.tsx'
import { DashboardPage } from './features/dashboard/DashboardPage.tsx'
import { ExpensesPage } from './features/expenses/ExpensesPage.tsx'
import { ProductsPage } from './features/products/ProductsPage.tsx'
import { ReceiptTemplatePage } from './features/receipt-template/ReceiptTemplatePage.tsx'
import { CashierPage } from './features/receipts/CashierPage.tsx'
import { EditReceiptPage } from './features/receipts/EditReceiptPage.tsx'
import { ReceiptDetailPage } from './features/receipts/ReceiptDetailPage.tsx'
import { ReceiptsPage } from './features/receipts/ReceiptsPage.tsx'
import { NotFoundPage } from './features/system/NotFoundPage.tsx'
import { UsersPage } from './features/users/UsersPage.tsx'
import { persistOptions } from './lib/persist.ts'
import { queryClient } from './lib/queryClient.ts'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route path="/receipts/new" element={<CashierPage />} />
        <Route path="/receipts" element={<ReceiptsPage />} />
        <Route path="/receipts/:id" element={<ReceiptDetailPage />} />
        <Route path="/receipts/:id/edit" element={<EditReceiptPage />} />
        <Route path="/account" element={<AccountPage />} />

        <Route
          path="/products"
          element={
            <RequireRole roles={['ADMIN']}>
              <ProductsPage />
            </RequireRole>
          }
        />
        <Route
          path="/users"
          element={
            <RequireRole roles={['ADMIN']}>
              <UsersPage />
            </RequireRole>
          }
        />
        <Route
          path="/receipt-template"
          element={
            <RequireRole roles={['ADMIN']}>
              <ReceiptTemplatePage />
            </RequireRole>
          }
        />
        <Route
          path="/expenses"
          element={
            <RequireRole roles={['ADMIN']}>
              <ExpensesPage />
            </RequireRole>
          }
        />
        <Route
          path="/dashboard"
          element={
            <RequireRole roles={['ADMIN']}>
              <DashboardPage />
            </RequireRole>
          }
        />
      </Route>

      <Route path="/" element={<Navigate to="/receipts/new" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export function App() {
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <AuthProvider>
        <GlobalApiLoader />
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </PersistQueryClientProvider>
  )
}

export default App
