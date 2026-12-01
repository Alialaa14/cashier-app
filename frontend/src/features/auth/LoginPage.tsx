import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useId } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { loginRequest } from '../../api/resources.ts'
import { PageLoader, Spinner } from '../../components/Loader.tsx'
import { useAuth } from '../../hooks/useAuth.ts'
import { loginSchema } from '../../lib/schemas.ts'

type LoginValues = z.infer<typeof loginSchema>

export function LoginPage() {
  const { user, isCheckingSession, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const usernameId = useId()
  const passwordId = useId()

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  })

  const showMockHint = import.meta.env.DEV && import.meta.env.VITE_MOCK_API !== 'false'

  const mutation = useMutation({
    mutationFn: (values: LoginValues) => loginRequest(values.username, values.password),
    onSuccess: (data) => {
      login(data.user, data.accessToken)
      const from = (location.state as { from?: string } | null)?.from
      navigate(from && from !== '/login' ? from : '/receipts/new', { replace: true })
    },
  })

  if (isCheckingSession) {
    return <PageLoader label="جاري التحقق من الجلسة…" />
  }

  if (user) {
    return <Navigate to="/receipts/new" replace />
  }

  return (
    <div dir="rtl" className="flex min-h-screen items-center justify-center p-6" style={{ backgroundColor: 'var(--bg)' }}>
      <div className="nc-card w-full max-w-md p-8">
        <div className="mb-6">
          <span
            className="inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold text-white"
            style={{ backgroundColor: 'var(--ink)' }}
          >
            <span>✂</span>
            <span>كاشير الصالون</span>
          </span>
          <h1 className="mt-4 text-2xl font-bold" style={{ color: 'var(--ink)' }}>
            تسجيل الدخول
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            أدخل بيانات الحساب لبدء العمل على نقطة البيع.
          </p>
        </div>

        <form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="space-y-4" noValidate>
          {mutation.isError ? (
            <div
              role="alert"
              className="rounded-xl border px-3.5 py-2.5 text-sm font-medium"
              style={{
                borderColor: 'var(--danger)',
                backgroundColor: '#fef3f2',
                color: 'var(--danger)',
              }}
            >
              {mutation.error instanceof Error ? mutation.error.message : 'فشل تسجيل الدخول'}
            </div>
          ) : null}

          <div>
            <label htmlFor={usernameId} className="mb-1.5 block text-sm font-semibold" style={{ color: 'var(--text)' }}>
              اسم المستخدم
            </label>
            <input
              id={usernameId}
              type="text"
              dir="ltr"
              autoComplete="username"
              autoFocus
              {...register('username')}
              className="nc-control w-full border px-3.5 text-sm"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: errors.username ? 'var(--danger)' : 'var(--line)',
                color: 'var(--text)',
              }}
            />
            {errors.username ? (
              <p className="mt-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>
                {errors.username.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor={passwordId} className="mb-1.5 block text-sm font-semibold" style={{ color: 'var(--text)' }}>
              كلمة المرور
            </label>
            <input
              id={passwordId}
              type="password"
              dir="ltr"
              autoComplete="current-password"
              {...register('password')}
              className="nc-control w-full border px-3.5 text-sm"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: errors.password ? 'var(--danger)' : 'var(--line)',
                color: 'var(--text)',
              }}
            />
            {errors.password ? (
              <p className="mt-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={mutation.isPending}
            className="nc-control inline-flex w-full items-center justify-center gap-2 px-4 text-sm font-bold text-white transition-opacity disabled:opacity-50"
            style={{ backgroundColor: 'var(--ink)' }}
          >
            {mutation.isPending ? (
              <>
                <Spinner size="sm" />
                <span>جاري الدخول…</span>
              </>
            ) : (
              'دخول'
            )}
          </button>
        </form>

        {showMockHint ? (
          <div
            className="mt-6 space-y-2.5 rounded-xl border p-4 text-xs"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)' }}
          >
            <p className="font-bold" style={{ color: 'var(--ink)' }}>
              بيانات التجربة (وضع المعاينة)
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span dir="ltr" className="tabular-nums" style={{ color: 'var(--muted)' }}>
                Admin: <strong>admin</strong> / <strong>secret123</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setValue('username', 'admin', { shouldValidate: true })
                  setValue('password', 'secret123', { shouldValidate: true })
                }}
                className="rounded-lg border px-2.5 py-1 font-semibold"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)', color: 'var(--accent)' }}
              >
                تعبئة المدير
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span dir="ltr" className="tabular-nums" style={{ color: 'var(--muted)' }}>
                Employee: <strong>barber</strong> / <strong>secret123</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setValue('username', 'barber', { shouldValidate: true })
                  setValue('password', 'secret123', { shouldValidate: true })
                }}
                className="rounded-lg border px-2.5 py-1 font-semibold"
                style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)', color: 'var(--accent)' }}
              >
                تعبئة الموظف
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}
