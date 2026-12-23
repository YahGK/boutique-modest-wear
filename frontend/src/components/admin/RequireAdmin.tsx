import { Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuthStore } from '../../stores/authStore'

interface Props {
  children: ReactNode
}

export function RequireAdmin({ children }: Props) {
  const user = useAuthStore((s) => s.user)
  const location = useLocation()

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  if (user.role !== 'admin' && user.role !== 'manager' && user.role !== 'super_admin') {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}