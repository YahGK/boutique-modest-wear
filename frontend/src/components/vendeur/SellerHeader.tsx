import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { useAuthStore } from '../../stores/authStore'

const ICON_MENU = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
    <line x1="3" y1="6" x2="21" y2="6" />
    <line x1="3" y1="12" x2="21" y2="12" />
    <line x1="3" y1="18" x2="21" y2="18" />
  </svg>
)
const ICON_SEARCH = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
    <circle cx="11" cy="11" r="7" />
    <path d="m21 21-4.3-4.3" />
  </svg>
)
const ICON_BELL = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
  </svg>
)
const ICON_LOGOUT = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
)
const ICON_EXTERNAL = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-3 h-3">
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    <polyline points="15 3 21 3 21 9" />
    <line x1="10" y1="14" x2="21" y2="3" />
  </svg>
)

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
      <div className="flex items-center gap-4">
        <button
          onClick={onMenuToggle}
          className="lg:hidden w-9 h-9 rounded-lg border border-[#1A3D2E]/10 bg-white grid place-items-center text-[#1A3D2E]"
          aria-label="Menu"
        >
          {ICON_MENU}
        </button>

        <div className="hidden lg:flex items-center gap-2 text-[13px]">
          <span className="text-[#6B7F73]">Espace vendeur</span>
          <span className="text-[#C9A96E]">/</span>
          <span className="text-[#1F2420] font-medium">
            {store?.name ?? 'Ma boutique'}
          </span>
        </div>
      </div>

      <div className="hidden md:flex items-center gap-2 w-full max-w-[380px] bg-white border border-[#1A3D2E]/10 rounded-lg px-3.5 py-2 hover:border-[#1A3D2E]/20 transition-colors">
        <span className="text-[#6B7F73]">{ICON_SEARCH}</span>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher…"
          className="w-full bg-transparent text-[13px] text-[#1F2420] placeholder-[#A8A8A0] outline-none"
        />
      </div>

      <div className="flex items-center gap-2">
        {store?.slug && (
          <Link
            to={`/boutiques/${store.slug}`}
            target="_blank"
            rel="noreferrer"
            className="hidden lg:inline-flex items-center gap-1.5 text-[12px] text-[#3C5547] hover:text-[#C9A96E] font-medium px-3 py-1.5 transition-colors"
          >
            Boutique {ICON_EXTERNAL}
          </Link>
        )}

        <Link
          to="/vendeur/notifications"
          className="relative w-9 h-9 rounded-lg bg-white border border-[#1A3D2E]/10 grid place-items-center text-[#3C5547] hover:border-[#1A3D2E]/30 hover:text-[#C9A96E] transition-colors"
          title="Notifications"
        >
          {ICON_BELL}
          {notifs && notifs.unread > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] bg-[#C9A96E] text-[#1A3D2E] text-[9px] font-bold rounded-full grid place-items-center px-1">
              {notifs.unread > 9 ? '9+' : notifs.unread}
            </span>
          )}
        </Link>

        <button
          onClick={handleLogout}
          className="w-9 h-9 rounded-lg bg-[#1A3D2E] text-white grid place-items-center hover:bg-[#2A5843] transition-colors"
          title={`Déconnexion (${user?.email ?? ''})`}
        >
          {ICON_LOGOUT}
        </button>
      </div>
    </header>
  )
}
