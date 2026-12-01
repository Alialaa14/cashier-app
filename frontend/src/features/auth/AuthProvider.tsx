import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { setToken, setUnauthorizedHandler } from '../../api/client.ts'
import { getMe, getReceiptSettings, productsQueryOptions } from '../../api/resources.ts'
import { cachePolicy, clearPersistedQueryCache } from '../../lib/cache.ts'
import type { PublicUser } from '../../types/domain.ts'
import { AuthContext } from './authContext.ts'

const TOKEN_STORAGE_KEY = 'cashier_access_token'

function readStoredToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

function writeStoredToken(next: string | null): void {
  try {
    if (next) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, next)
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

type AuthProviderProps = {
  children: ReactNode
  initialUser?: PublicUser | null
  initialToken?: string | null
}

type SessionState = {
  user: PublicUser | null
  token: string | null
}

export function AuthProvider({ children, initialUser = null, initialToken = null }: AuthProviderProps) {
  const queryClient = useQueryClient()
  const hasExplicitInitial = initialUser !== null || initialToken !== null

  const [session, setSession] = useState<SessionState>(() => {
    if (hasExplicitInitial) {
      if (initialToken) setToken(initialToken)
      return { user: initialUser, token: initialToken }
    }
    const storedToken = readStoredToken()
    if (storedToken) {
      setToken(storedToken)
      return { user: null, token: storedToken }
    }
    return { user: null, token: null }
  })

  const [isCheckingSession, setIsCheckingSession] = useState<boolean>(
    () => !hasExplicitInitial && Boolean(readStoredToken()),
  )

  const logout = useCallback(() => {
    setToken(null)
    writeStoredToken(null)
    setSession({ user: null, token: null })
    setIsCheckingSession(false)
    queryClient.clear()
    clearPersistedQueryCache()
  }, [queryClient])

  const login = useCallback(
    (user: PublicUser, accessToken: string) => {
      setToken(accessToken)
      writeStoredToken(accessToken)
      setSession({ user, token: accessToken })
      setIsCheckingSession(false)
      void queryClient.prefetchQuery(productsQueryOptions({ page: 1, limit: 20, search: '' }))
      void queryClient.prefetchQuery({
        queryKey: ['receipt-settings'],
        queryFn: getReceiptSettings,
        ...cachePolicy.receiptSettings,
      })
    },
    [queryClient],
  )

  const updateUserProfile = useCallback((user: PublicUser) => {
    setSession((prev) => ({ ...prev, user }))
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(logout)
    return () => setUnauthorizedHandler(() => {})
  }, [logout])

  useEffect(() => {
    if (hasExplicitInitial || !session.token || session.user) {
      return
    }

    let cancelled = false
    void getMe()
      .then((me) => {
        if (cancelled) return
        setSession((prev) => ({ ...prev, user: me }))
        setIsCheckingSession(false)
      })
      .catch(() => {
        if (cancelled) return
        logout()
      })

    return () => {
      cancelled = true
    }
  }, [hasExplicitInitial, session.token, session.user, logout])

  const value = useMemo(
    () => ({
      user: session.user,
      token: session.token,
      isAuthenticated: Boolean(session.user && session.token),
      isCheckingSession,
      login,
      logout,
      updateUserProfile,
    }),
    [session.user, session.token, isCheckingSession, login, logout, updateUserProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
