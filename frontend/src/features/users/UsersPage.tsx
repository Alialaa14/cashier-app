import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { createUser, deleteUser, getUsers, updateUser } from '../../api/resources.ts'
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx'
import { DataTable, type DataColumn } from '../../components/DataTable.tsx'
import { cachePolicy } from '../../lib/cache.ts'
import { createUserSchema, updateUserSchema } from '../../lib/schemas.ts'
import type { PublicUser } from '../../types/domain.ts'

type CreateUserValues = z.infer<typeof createUserSchema>
type UpdateUserValues = z.infer<typeof updateUserSchema>

export function UsersPage() {
  const queryClient = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<PublicUser | null>(null)
  const [deleting, setDeleting] = useState<PublicUser | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const usersQuery = useQuery({
    queryKey: ['users'] as const,
    queryFn: getUsers,
    ...cachePolicy.users,
  })

  const createForm = useForm<CreateUserValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { username: '', fullName: '', password: '', role: 'EMPLOYEE' },
  })

  const editForm = useForm<UpdateUserValues>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: { username: '', fullName: '', password: '', role: 'EMPLOYEE', isActive: true },
  })

  const createMutation = useMutation({
    mutationFn: createUser,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] })
      setCreateOpen(false)
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: number; values: UpdateUserValues }) =>
      updateUser(id, {
        username: values.username?.trim() || undefined,
        fullName: values.fullName,
        ...(values.password?.trim() ? { password: values.password } : {}),
        role: values.role,
        isActive: values.isActive,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] })
      setEditing(null)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteUser,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] })
      setDeleting(null)
      setDeleteError(null)
    },
    onError: (error) => {
      setDeleting(null)
      setDeleteError(error instanceof Error ? error.message : 'تعذر حذف المستخدم')
    },
  })

  const cUsernameId = useId()
  const cFullNameId = useId()
  const cPasswordId = useId()
  const cRoleId = useId()
  const eUsernameId = useId()
  const eFullNameId = useId()
  const ePasswordId = useId()
  const eRoleId = useId()
  const eActiveId = useId()

  const columns: DataColumn<PublicUser>[] = [
    {
      key: 'fullName',
      header: 'المستخدم',
      render: (row) => (
        <div>
          <p dir="auto" className="font-semibold" style={{ color: 'var(--ink)' }}>
            {row.fullName}
          </p>
          <p dir="ltr" className="text-xs" style={{ color: 'var(--muted)' }}>
            @{row.username}
          </p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'الصلاحية',
      render: (row) => (
        <span
          className="inline-block rounded-full px-2.5 py-0.5 text-xs font-bold"
          style={{
            backgroundColor: row.role === 'ADMIN' ? 'var(--accent-soft)' : 'var(--bg)',
            color: row.role === 'ADMIN' ? 'var(--accent)' : 'var(--text)',
          }}
        >
          {row.role === 'ADMIN' ? 'مدير' : 'موظف (كاشير)'}
        </span>
      ),
    },
    {
      key: 'isActive',
      header: 'الحالة',
      render: (row) => (
        <span
          className="text-xs font-bold"
          style={{ color: row.isActive ? 'var(--sales)' : 'var(--muted)' }}
        >
          {row.isActive ? 'نشط' : 'معطل'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'إجراءات',
      align: 'end',
      render: (row) => (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setDeleteError(null)
              updateMutation.reset()
              editForm.reset({
                username: row.username,
                fullName: row.fullName,
                password: '',
                role: row.role,
                isActive: row.isActive,
              })
              setEditing(row)
            }}
            className="nc-control border px-3 text-xs font-semibold"
            style={{ borderColor: 'var(--line)', color: 'var(--text)' }}
          >
            تعديل
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null)
              setDeleting(row)
            }}
            className="nc-control border px-3 text-xs font-semibold"
            style={{ borderColor: 'var(--line)', color: 'var(--danger)' }}
          >
            حذف
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--ink)' }}>
            المستخدمون والصلاحيات
          </h1>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            يمكن للمدير إضافة مديرين جدد أو موظفين للكاشير، وتعديل حالتهم.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setDeleteError(null)
            createMutation.reset()
            createForm.reset({ username: '', fullName: '', password: '', role: 'EMPLOYEE' })
            setCreateOpen(true)
          }}
          className="nc-control px-5 text-sm font-bold text-white"
          style={{ backgroundColor: 'var(--ink)' }}
        >
          إضافة مستخدم
        </button>
      </div>

      {deleteError ? (
        <div
          role="alert"
          className="rounded-xl border px-4 py-3 text-sm font-medium"
          style={{ borderColor: 'var(--danger)', backgroundColor: '#fef3f2', color: 'var(--danger)' }}
        >
          {deleteError}
        </div>
      ) : null}

      <DataTable
        columns={columns}
        data={usersQuery.data ?? []}
        getRowKey={(row) => row.id}
        isLoading={usersQuery.isLoading}
        error={
          usersQuery.isError
            ? usersQuery.error instanceof Error
              ? usersQuery.error.message
              : 'تعذر تحميل المستخدمين'
            : null
        }
        onRetry={() => void usersQuery.refetch()}
        emptyTitle="لا يوجد مستخدمون"
      />

      {createOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
          onClick={() => !createMutation.isPending && setCreateOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="إضافة مستخدم"
            className="nc-card w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold" style={{ color: 'var(--ink)' }}>
              إضافة مستخدم جديد
            </h2>
            <form
              onSubmit={createForm.handleSubmit((values) => createMutation.mutate(values))}
              className="mt-4 space-y-4"
              noValidate
            >
              {createMutation.isError ? (
                <div
                  role="alert"
                  className="rounded-xl border px-3 py-2 text-xs font-medium"
                  style={{ borderColor: 'var(--danger)', backgroundColor: '#fef3f2', color: 'var(--danger)' }}
                >
                  {createMutation.error instanceof Error ? createMutation.error.message : 'تعذر إنشاء المستخدم'}
                </div>
              ) : null}

              <div>
                <label htmlFor={cFullNameId} className="mb-1 block text-sm font-semibold">
                  الاسم الكامل
                </label>
                <input
                  id={cFullNameId}
                  type="text"
                  dir="auto"
                  {...createForm.register('fullName')}
                  className="nc-control w-full border px-3.5 text-sm"
                  style={{ borderColor: createForm.formState.errors.fullName ? 'var(--danger)' : 'var(--line)' }}
                />
                {createForm.formState.errors.fullName ? (
                  <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                    {createForm.formState.errors.fullName.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor={cUsernameId} className="mb-1 block text-sm font-semibold">
                  اسم المستخدم
                </label>
                <input
                  id={cUsernameId}
                  type="text"
                  dir="ltr"
                  {...createForm.register('username')}
                  className="nc-control w-full border px-3.5 text-sm"
                  style={{ borderColor: createForm.formState.errors.username ? 'var(--danger)' : 'var(--line)' }}
                />
                {createForm.formState.errors.username ? (
                  <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                    {createForm.formState.errors.username.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor={cPasswordId} className="mb-1 block text-sm font-semibold">
                  كلمة المرور
                </label>
                <input
                  id={cPasswordId}
                  type="password"
                  dir="ltr"
                  {...createForm.register('password')}
                  className="nc-control w-full border px-3.5 text-sm"
                  style={{ borderColor: createForm.formState.errors.password ? 'var(--danger)' : 'var(--line)' }}
                />
                {createForm.formState.errors.password ? (
                  <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                    {createForm.formState.errors.password.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor={cRoleId} className="mb-1 block text-sm font-semibold">
                  الدور الوظيفي
                </label>
                <select
                  id={cRoleId}
                  {...createForm.register('role')}
                  className="nc-control w-full border px-3.5 text-sm"
                  style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)' }}
                >
                  <option value="EMPLOYEE">موظف (كاشير)</option>
                  <option value="ADMIN">مدير (صلاحيات كاملة)</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="nc-control border px-4 text-sm font-semibold"
                  style={{ borderColor: 'var(--line)' }}
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="nc-control px-5 text-sm font-bold text-white disabled:opacity-50"
                  style={{ backgroundColor: 'var(--ink)' }}
                >
                  {createMutation.isPending ? 'جاري الإنشاء…' : 'إنشاء المستخدم'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {editing ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
          onClick={() => !updateMutation.isPending && setEditing(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تعديل مستخدم"
            className="nc-card w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold" style={{ color: 'var(--ink)' }}>
              تعديل @{editing.username}
            </h2>
            <form
              onSubmit={editForm.handleSubmit((values) => updateMutation.mutate({ id: editing.id, values }))}
              className="mt-4 space-y-4"
              noValidate
            >
              {updateMutation.isError ? (
                <div
                  role="alert"
                  className="rounded-xl border px-3 py-2 text-xs font-medium"
                  style={{ borderColor: 'var(--danger)', backgroundColor: '#fef3f2', color: 'var(--danger)' }}
                >
                  {updateMutation.error instanceof Error ? updateMutation.error.message : 'تعذر تحديث المستخدم'}
                </div>
              ) : null}

              <div>
                <label htmlFor={eFullNameId} className="mb-1 block text-sm font-semibold">
                  الاسم الكامل
                </label>
                <input
                  id={eFullNameId}
                  type="text"
                  dir="auto"
                  {...editForm.register('fullName')}
                  className="nc-control w-full border px-3.5 text-sm"
                  style={{ borderColor: editForm.formState.errors.fullName ? 'var(--danger)' : 'var(--line)' }}
                />
                {editForm.formState.errors.fullName ? (
                  <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                    {editForm.formState.errors.fullName.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor={eUsernameId} className="mb-1 block text-sm font-semibold">
                  اسم المستخدم
                </label>
                <input
                  id={eUsernameId}
                  type="text"
                  dir="ltr"
                  {...editForm.register('username')}
                  className="nc-control w-full border px-3.5 text-sm"
                  style={{ borderColor: editForm.formState.errors.username ? 'var(--danger)' : 'var(--line)' }}
                />
                {editForm.formState.errors.username ? (
                  <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                    {editForm.formState.errors.username.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor={ePasswordId} className="mb-1 block text-sm font-semibold">
                  كلمة مرور جديدة (اختياري)
                </label>
                <input
                  id={ePasswordId}
                  type="password"
                  dir="ltr"
                  {...editForm.register('password')}
                  className="nc-control w-full border px-3.5 text-sm"
                  style={{ borderColor: editForm.formState.errors.password ? 'var(--danger)' : 'var(--line)' }}
                />
                {editForm.formState.errors.password ? (
                  <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                    {editForm.formState.errors.password.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor={eRoleId} className="mb-1 block text-sm font-semibold">
                  الدور الوظيفي
                </label>
                <select
                  id={eRoleId}
                  {...editForm.register('role')}
                  className="nc-control w-full border px-3.5 text-sm"
                  style={{ borderColor: 'var(--line)', backgroundColor: 'var(--surface)' }}
                >
                  <option value="EMPLOYEE">موظف (كاشير)</option>
                  <option value="ADMIN">مدير (صلاحيات كاملة)</option>
                </select>
              </div>

              <label htmlFor={eActiveId} className="flex min-h-[44px] items-center gap-3 text-sm font-semibold">
                <input id={eActiveId} type="checkbox" {...editForm.register('isActive')} className="h-5 w-5" />
                الحساب نشط
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="nc-control border px-4 text-sm font-semibold"
                  style={{ borderColor: 'var(--line)' }}
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="nc-control px-5 text-sm font-bold text-white disabled:opacity-50"
                  style={{ backgroundColor: 'var(--ink)' }}
                >
                  {updateMutation.isPending ? 'جاري الحفظ…' : 'حفظ التغييرات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="حذف المستخدم"
        description={deleting ? `هل تريد حذف "${deleting.fullName}" (@${deleting.username})؟` : ''}
        confirmLabel="حذف"
        isPending={deleteMutation.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  )
}
