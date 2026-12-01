import { createContext } from 'react'
import type { PublicUser } from '../../types/domain.ts'

export type AuthContextValue = {
  user: PublicUser | null
  token: string | null
  isAuthenticated: boolean
  isCheckingSession: boolean
  login: (user: PublicUser, accessToken: string) => void
  logout: () => void
  updateUserProfile: (user: PublicUser) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
