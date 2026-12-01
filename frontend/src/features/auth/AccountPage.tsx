import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { updateMyCredentials } from '../../api/resources.ts'
import { Spinner } from '../../components/Loader.tsx'
import { useAuth } from '../../hooks/useAuth.ts'
import { updateSelfSchema } from '../../lib/schemas.ts'

type AccountValues = z.infer<typeof updateSelfSchema>

export function AccountPage() {
  const { user, updateUserProfile } = useAuth()
  const [savedNotice, setSavedNotice] = useState(false)

  const usernameId = useId()
  const fullNameId = useId()
  const currentPasswordId = useId()
  const newPasswordId = useId()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AccountValues>({
    resolver: zodResolver(updateSelfSchema),
    defaultValues: {
      username: user?.username ?? '',
      fullName: user?.fullName ?? '',
      currentPassword: '',
      password: '',
    },
  })

  useEffect(() => {
    if (user) {
      reset({
        username: user.username,
        fullName: user.fullName,
        currentPassword: '',
        password: '',
      })
    }
  }, [user, reset])

  const mutation = useMutation({
    mutationFn: (values: AccountValues) =>
      updateMyCredentials({
        username: values.username.trim(),
        fullName: values.fullName.trim(),
        ...(values.currentPassword?.trim() ? { currentPassword: values.currentPassword } : {}),
        ...(values.password?.trim() ? { password: values.password } : {}),
      }),
    onSuccess: (updated) => {
      updateUserProfile(updated)
      reset({
        username: updated.username,
        fullName: updated.fullName,
        currentPassword: '',
        password: '',
      })
      setSavedNotice(true)
    },
  })

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--ink)' }}>
          بيانات الحساب
        </h1>
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          تحديث الاسم واسم المستخدم وكلمة المرور الخاصة بحسابك.
        </p>
      </div>

      <form
        onSubmit={handleSubmit((values) => {
          setSavedNotice(false)
          mutation.mutate(values)
        })}
        className="nc-card space-y-4 p-6"
        noValidate
      >
        {mutation.isError ? (
          <div
            role="alert"
            className="rounded-xl border px-3.5 py-2.5 text-sm font-medium"
            style={{ borderColor: 'var(--danger)', backgroundColor: '#fef3f2', color: 'var(--danger)' }}
          >
            {mutation.error instanceof Error ? mutation.error.message : 'تعذر تحديث بيانات الحساب'}
          </div>
        ) : null}

        {savedNotice ? (
          <div
            role="status"
            className="rounded-xl border px-3.5 py-2.5 text-sm font-semibold"
            style={{ borderColor: 'var(--sales)', backgroundColor: '#ecfdf3', color: 'var(--sales)' }}
          >
            تم تحديث بيانات حسابك بنجاح.
          </div>
        ) : null}

        <div>
          <label htmlFor={fullNameId} className="mb-1.5 block text-sm font-semibold">
            الاسم الكامل
          </label>
          <input
            id={fullNameId}
            type="text"
            dir="auto"
            {...register('fullName')}
            className="nc-control w-full border px-3.5 text-sm"
            style={{ borderColor: errors.fullName ? 'var(--danger)' : 'var(--line)' }}
          />
          {errors.fullName ? (
            <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
              {errors.fullName.message}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor={usernameId} className="mb-1.5 block text-sm font-semibold">
            اسم المستخدم
          </label>
          <input
            id={usernameId}
            type="text"
            dir="ltr"
            {...register('username')}
            className="nc-control w-full border px-3.5 text-sm"
            style={{ borderColor: errors.username ? 'var(--danger)' : 'var(--line)' }}
          />
          {errors.username ? (
            <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
              {errors.username.message}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor={currentPasswordId} className="mb-1.5 block text-sm font-semibold">
            كلمة المرور الحالية (اختياري للتحقق)
          </label>
          <input
            id={currentPasswordId}
            type="password"
            dir="ltr"
            autoComplete="current-password"
            {...register('currentPassword')}
            className="nc-control w-full border px-3.5 text-sm"
            style={{ borderColor: 'var(--line)' }}
          />
        </div>

        <div>
          <label htmlFor={newPasswordId} className="mb-1.5 block text-sm font-semibold">
            كلمة المرور الجديدة (اتركها فارغة للإبقاء على الحالية)
          </label>
          <input
            id={newPasswordId}
            type="password"
            dir="ltr"
            autoComplete="new-password"
            {...register('password')}
            className="nc-control w-full border px-3.5 text-sm"
            style={{ borderColor: errors.password ? 'var(--danger)' : 'var(--line)' }}
          />
          {errors.password ? (
            <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
              {errors.password.message}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={mutation.isPending}
          className="nc-control inline-flex w-full items-center justify-center gap-2 px-4 text-sm font-bold text-white disabled:opacity-50"
          style={{ backgroundColor: 'var(--ink)' }}
        >
          {mutation.isPending ? (
            <>
              <Spinner size="sm" />
              <span>جاري الحفظ…</span>
            </>
          ) : (
            'حفظ التغييرات'
          )}
        </button>
      </form>
    </div>
  )
}
