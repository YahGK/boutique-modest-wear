import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../stores/authStore'
import api from '../../lib/api'

interface Props {
  onMenuToggle: () => void
}

export function AdminHeader({ onMenuToggle }: Props) {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout/')
    } catch {
      // On ignore l'erreur réseau : on déconnecte côté client quand même
    }
    logout()
    navigate('/login', { replace: true })
  }

  const initial = user?.email?.[0]?.toUpperCase() ?? 'A'

  return (
    <header className="h-14 lg:h-[82px] flex items-center justify-between border-b border-[#e9e2d9] px-5 lg:px-10">
      <div className="flex items-center gap-3 text-xs text-[#988e84]">
        <button
          onClick={onMenuToggle}
          className="lg:hidden w-9 h-9 border border-[#ece6de] bg-[#fffdfa] rounded-full grid place-items-center hover:border-[#c7b79f]"
          aria-label="Ouvrir le menu"
        >
          ☰
        </button>
        <span className="hidden lg:inline">Administration</span>
        <span className="hidden lg:inline text-[#c4b8a8]">/</span>
        <span className="hidden lg:inline text-[#51473e] font-semibold">Espace admin</span>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="w-9 h-9 rounded-full bg-[#e2d8c9] text-[#4c3d30] grid place-items-center font-serif text-base">
            {initial}
          </span>
          <div className="hidden md:block">
            <strong className="block text-xs font-semibold">{user?.email ?? 'Admin'}</strong>
            <small className="block text-[10px] text-[#9b9186] mt-0.5">
              {user?.role === 'admin' ? 'Administrateur' : 'Gestionnaire'}
            </small>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="border border-[#e6ded4] rounded-md px-3 py-2 text-xs text-[#756b61] hover:bg-white transition-colors"
        >
          Déconnexion
        </button>
      </div>
    </header>
  )
}