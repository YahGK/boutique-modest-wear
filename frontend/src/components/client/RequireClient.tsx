import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../../stores/authStore'

export function RequireClient({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user)
  const hydrated = useAuthStore((s) => s.isHydrated)
  const location = useLocation()

  if (!hydrated) {
    return <div className="py-20 text-center text-sm text-[#6B7F73]">Chargement...</div>
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  return <>{children}</>
}