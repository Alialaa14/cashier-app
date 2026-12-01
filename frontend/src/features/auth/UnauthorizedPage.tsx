import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.ts'

export function UnauthorizedPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleSwitchAccount() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div
      dir="rtl"
      className="flex min-h-screen items-center justify-center p-6"
      style={{ backgroundColor: 'var(--bg)' }}
    >
      <div className="nc-card w-full max-w-md space-y-5 p-8 text-center">
        <div
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl text-2xl font-extrabold"
          style={{ backgroundColor: '#fef3f2', color: 'var(--danger)' }}
        >
          403
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold" style={{ color: 'var(--ink)' }}>
            غير مصرح لك بالوصول
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
            هذه الصفحة مخصصة لصلاحية المدير فقط. حسابك الحالي لا يملك الصلاحية المطلوبة لعرض هذا المحتوى.
          </p>
          {user ? (
            <p className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
              الحساب الحالي: {user.fullName} ({user.role === 'ADMIN' ? 'مدير' : 'موظف كاشير'})
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            to="/receipts/new"
            className="nc-control inline-flex items-center px-5 text-sm font-bold text-white"
            style={{ backgroundColor: 'var(--ink)' }}
          >
            العودة إلى نقطة البيع
          </Link>
          <button
            type="button"
            onClick={handleSwitchAccount}
            className="nc-control border px-5 text-sm font-semibold"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)', color: 'var(--text)' }}
          >
            تبديل الحساب
          </button>
        </div>
      </div>
    </div>
  )
}
