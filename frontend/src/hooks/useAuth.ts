import { useContext } from 'react'
import { AuthContext, type AuthContextValue } from '../features/auth/authContext.ts'

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider')
  }
  return ctx
}
