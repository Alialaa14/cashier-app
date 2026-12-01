import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.ts'
import type { Role } from '../types/domain.ts'

type NavItem = {
  to: string
  label: string
  roles: Role[]
}

const NAV_ITEMS: NavItem[] = [
  { to: '/receipts/new', label: 'نقطة البيع (الكاشير)', roles: ['ADMIN', 'EMPLOYEE'] },
  { to: '/receipts', label: 'سجل الفواتير', roles: ['ADMIN', 'EMPLOYEE'] },
  { to: '/dashboard', label: 'تقرير الدخل', roles: ['ADMIN'] },
  { to: '/products', label: 'الخدمات والأسعار', roles: ['ADMIN'] },
  { to: '/expenses', label: 'المصروفات', roles: ['ADMIN'] },
  { to: '/users', label: 'المستخدمون', roles: ['ADMIN'] },
  { to: '/receipt-template', label: 'تصميم الفاتورة', roles: ['ADMIN'] },
  { to: '/account', label: 'بيانات الحساب', roles: ['ADMIN', 'EMPLOYEE'] },
]

export function AppShell() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  const visibleItems = NAV_ITEMS.filter((item) => user && item.roles.includes(user.role))

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div dir="rtl" className="print-shell flex min-h-screen flex-col md:flex-row" style={{ backgroundColor: 'var(--bg)' }}>
      {/* Mobile top bar */}
      <header
        className="no-print flex items-center justify-between px-4 py-3 text-white md:hidden"
        style={{ backgroundColor: 'var(--ink)' }}
      >
        <span className="text-base font-bold">كاشير الصالون</span>
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-label="تبديل القائمة"
          className="nc-control px-3.5 text-sm font-semibold"
          style={{ backgroundColor: 'var(--ink-soft)' }}
        >
          {menuOpen ? 'إغلاق' : 'القائمة'}
        </button>
      </header>

      {/* Modern Ink Sidebar */}
      <aside
        className={`no-print ${menuOpen ? 'flex' : 'hidden'} w-full shrink-0 flex-col justify-between p-4 text-white md:flex md:w-[248px]`}
        style={{ backgroundColor: 'var(--ink)' }}
      >
        <div>
          <div className="hidden items-center gap-3 px-2 pb-6 pt-2 md:flex">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              ✂
            </div>
            <div>
              <h1 className="text-base font-bold text-white">كاشير الصالون</h1>
              <p className="text-[11px] text-slate-400">نظام إدارة المبيعات</p>
            </div>
          </div>

          <nav aria-label="التنقل الرئيسي" className="space-y-1.5">
            {visibleItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/receipts'}
                onClick={() => setMenuOpen(false)}
                className="nc-control flex items-center px-3.5 text-sm font-semibold transition-colors"
                style={({ isActive }) => ({
                  backgroundColor: isActive ? 'var(--accent)' : 'transparent',
                  color: isActive ? '#ffffff' : '#cbd5e1',
                })}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="mt-6 border-t pt-4" style={{ borderColor: 'var(--ink-soft)' }}>
          {user ? (
            <div className="mb-3 rounded-xl px-3 py-2.5" style={{ backgroundColor: 'var(--ink-soft)' }}>
              <p dir="auto" className="truncate text-sm font-bold text-white">
                {user.fullName}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                {user.role === 'ADMIN' ? 'مدير النظام' : 'كاشير'} · @{user.username}
              </p>
            </div>
          ) : null}
          <button
            type="button"
            onClick={handleLogout}
            className="nc-control w-full px-3.5 text-start text-sm font-semibold text-slate-200 transition-colors hover:bg-[#1a2233] hover:text-white"
          >
            تسجيل الخروج
          </button>
        </div>
      </aside>

      {/* Main Content Canvas */}
      <main className="print-main min-w-0 flex-1 p-6">
        <Outlet />
      </main>
    </div>
  )
}
