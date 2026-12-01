import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.ts'

export function NotFoundPage() {
  const { isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const homePath = isAuthenticated ? '/receipts/new' : '/login'
  const homeLabel = isAuthenticated ? 'العودة إلى نقطة البيع' : 'الذهاب إلى تسجيل الدخول'

  return (
    <div
      dir="rtl"
      className="flex min-h-screen items-center justify-center p-6"
      style={{ backgroundColor: 'var(--bg)' }}
    >
      <div className="nc-card w-full max-w-md space-y-5 p-8 text-center">
        <div
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl text-2xl font-extrabold"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
        >
          404
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold" style={{ color: 'var(--ink)' }}>
            الصفحة غير موجودة
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
            الرابط الذي تحاول الوصول إليه غير متوفر أو تم نقله. تحقق من العنوان أو ارجع إلى الصفحة الرئيسية.
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            to={homePath}
            className="nc-control inline-flex items-center px-5 text-sm font-bold text-white"
            style={{ backgroundColor: 'var(--ink)' }}
          >
            {homeLabel}
          </Link>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="nc-control border px-5 text-sm font-semibold"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)', color: 'var(--text)' }}
          >
            رجوع للخلف
          </button>
        </div>
      </div>
    </div>
  )
}
