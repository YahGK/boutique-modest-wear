import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../lib/api'
import { useAuthStore } from '../../stores/authStore'

export function Logout() {
  const navigate = useNavigate()
  const logout = useAuthStore((s) => s.logout)

  useEffect(() => {
    const run = async () => {
      try {
        await api.post('/auth/logout/')
      } catch {
        // ignore (le token est peut-être déjà expiré)
      }
      // Nettoyage complet du localStorage
      localStorage.removeItem('auth-store')
      sessionStorage.clear()
      logout()
      navigate('/login', { replace: true })
    }
    run()
  }, [logout, navigate])

  return (
    <div className="mx-auto max-w-md px-6 py-16 text-center">
      <div className="text-sm text-neutral-600">Déconnexion en cours…</div>
    </div>
  )
}