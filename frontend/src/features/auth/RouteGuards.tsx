import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { PageLoader } from '../../components/Loader.tsx'
import { useAuth } from '../../hooks/useAuth.ts'
import type { Role } from '../../types/domain.ts'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, isCheckingSession } = useAuth()
  const location = useLocation()

  if (isCheckingSession) {
    return <PageLoader label="جاري التحقق من الجلسة…" />
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return <>{children}</>
}

export function RequireRole({
  roles,
  children,
}: {
  roles: Role[]
  children: ReactNode
}) {
  const { user, isCheckingSession } = useAuth()

  if (isCheckingSession) {
    return <PageLoader label="جاري التحقق من الصلاحيات…" />
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (!roles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />
  }

  return <>{children}</>
}
