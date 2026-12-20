import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { useAuthStore } from '../../stores/authStore'

interface Props {
  onMenuToggle: () => void
}

interface StoreInfo {
  id: number
  slug: string
  name: string
}

export function SellerHeader({ onMenuToggle }: Props) {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const [search, setSearch] = useState('')

  const { data: store } = useQuery<StoreInfo>({
    queryKey: ['seller-store-header'],
    queryFn: async () => (await api.get('/seller/store/')).data,
    staleTime: 60_000,
  })

  const { data: notifs } = useQuery<{ unread: number }>({
    queryKey: ['seller-notifs-count'],
    queryFn: async () => (await api.get('/notifications/')).data,
    staleTime: 60_000,
  })

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout/')
    } catch {
      // ignore
    }
    localStorage.removeItem('auth-store')
    sessionStorage.clear()
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="h-[72px] flex items-center justify-between gap-4 px-5 lg:px-10 bg-[#FAF9F5] border-b border-[#1A3D2E]/[0.08]">
      {/* Gauche */}
      <div className="flex items-center gap-4">
        <button
          onClick={onMenuToggle}
          className="lg:hidden w-9 h-9 rounded-lg border border-[#1A3D2E]/10 bg-white grid place-items-center text-[#1A3D2E]"
          aria-label="Menu"
        >
          ☰
        </button>

        <div className="hidden lg:flex items-center gap-2 text-[13px]">
          <span className="text-[#6B7F73]">Espace vendeur</span>
          <span className="text-[#C9A96E]">/</span>
          <span className="text-[#1F2420] font-medium">
            {store?.name ?? 'Ma boutique'}
          </span>
        </div>
      </div>

      {/* Centre : recherche */}
      <div className="hidden md:flex items-center gap-2 w-full max-w-[380px] bg-white border border-[#1A3D2E]/10 rounded-lg px-3.5 py-2 hover:border-[#1A3D2E]/20 transition-colors">
        <svg className="w-4 h-4 text-[#6B7F73]" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
          <circle cx="10.8" cy="10.8" r="6.8" />
          <path d="m16 16 5 5" />
        </svg>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher…"
          className="w-full bg-transparent text-[13px] text-[#1F2420] placeholder-[#A8A8A0] outline-none"
        />
      </div>

      {/* Droite */}
      <div className="flex items-center gap-2">
        {store?.slug && (
          <Link
            to={`/boutiques/${store.slug}`}
            target="_blank"
            rel="noreferrer"
            className="hidden lg:inline-flex items-center gap-1 text-[12px] text-[#3C5547] hover:text-[#C9A96E] font-medium px-3 py-1.5 transition-colors"
          >
            Boutique ↗
          </Link>
        )}

        <Link
          to="/vendeur/notifications"
          className="relative w-9 h-9 rounded-lg bg-white border border-[#1A3D2E]/10 grid place-items-center text-[#3C5547] hover:border-[#1A3D2E]/30 hover:text-[#C9A96E] transition-colors"
          title="Notifications"
        >
          <span className="text-[14px]">✉</span>
          {notifs && notifs.unread > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] bg-[#C9A96E] text-[#1A3D2E] text-[9px] font-bold rounded-full grid place-items-center px-1">
              {notifs.unread > 9 ? '9+' : notifs.unread}
            </span>
          )}
        </Link>

        <button
          onClick={handleLogout}
          className="w-9 h-9 rounded-lg bg-[#1A3D2E] text-white grid place-items-center text-[13px] hover:bg-[#2A5843] transition-colors"
          title={`Déconnexion (${user?.email ?? ''})`}
        >
          ⎋
        </button>
      </div>
    </header>
  )
}