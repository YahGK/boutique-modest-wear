import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { useAuthStore } from '../../stores/authStore'

const MENU = [
  { label: 'Femme', to: '/?theme=femme' },
  { label: 'Homme', to: '/?theme=homme' },
  { label: 'Enfant', to: '/?theme=enfant' },
  { label: 'Accessoires', to: '/?theme=accessoire' },
  { label: 'Beauté', to: '/?theme=cosmetique_naturel' },
  { label: 'Toute la boutique', to: '/boutique' },
  { label: 'Nouveautés', to: '/?theme=femme', sale: true },
]

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)

  const { data: cart } = useQuery<{ total_items: number }>({
    queryKey: ['cart-header'],
    queryFn: async () => (await api.get('/cart/')).data,
    enabled: !!user,
    staleTime: 30_000,
  })

  const { data: wishlist = [] } = useQuery<unknown[]>({
    queryKey: ['wishlist-header'],
    queryFn: async () => (await api.get('/wishlist/')).data,
    enabled: !!user,
    staleTime: 30_000,
  })

  const { data: notifications = [] } = useQuery<Array<{ is_read?: boolean }>>({
    queryKey: ['notifications-header'],
    queryFn: async () => (await api.get('/notifications/')).data,
    enabled: !!user,
    staleTime: 30_000,
  })
  const unreadCount = Array.isArray(notifications)
    ? notifications.filter((n) => !n.is_read).length
    : 0

  const accountPath = user
    ? user.role === 'admin' || user.role === 'manager'
      ? '/admin'
      : user.role === 'vendeur'
        ? '/vendeur'
        : '/compte'
    : '/login'

  const handleLogout = () => {
    logout()
    navigate('/', { replace: true })
  }

  return (
    <header className="bg-paper relative z-20">
      {/* Ligne principale */}
      <div className="shell min-h-[93px] grid grid-cols-[auto_1fr_auto] md:grid-cols-[1fr_auto_1fr] items-center gap-3 md:gap-7 border-b border-line py-3 md:py-0">
        {/* Burger mobile */}
        <button
          onClick={() => setMenuOpen((v) => !v)}
          className="md:hidden p-1.5 -ml-1"
          aria-label="Ouvrir le menu"
          aria-expanded={menuOpen}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-6 h-6">
            <path d="M3 7h18M3 12h18M3 17h18" />
          </svg>
        </button>

        {/* Recherche desktop */}
        <form className="hidden md:flex items-center gap-2.5 w-full max-w-[270px] border-b border-[#a9a197] py-2" role="search" onSubmit={(e) => e.preventDefault()}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4 shrink-0">
            <circle cx="10.8" cy="10.8" r="6.8" />
            <path d="m16 16 5 5" />
          </svg>
          <input
            type="search"
            placeholder="Rechercher une pièce…"
            aria-label="Rechercher un produit"
            className="w-full bg-transparent outline-none text-[12px] text-ink placeholder:text-[#928b82]"
          />
        </form>

        {/* Logo */}
        <Link to="/" className="text-center font-display text-[24px] md:text-[32px] leading-none tracking-[-1px] md:tracking-[-1.3px] whitespace-nowrap justify-self-center">
          Maison <span className="text-accent italic">Modest</span>
          <small className="block mt-1 md:mt-2 text-[6px] md:text-[8px] tracking-[.28em] md:tracking-[.32em] uppercase text-muted font-sans">
            Le style en toute simplicité
          </small>
        </Link>

        {/* Actions */}
        <div className="flex justify-end items-center gap-1 md:gap-3">
          {user ? (
            <>
              {/* Mon compte */}
              <Link
                to={accountPath}
                className="hidden md:inline-flex items-center gap-1.5 text-[11px] text-ink hover:text-accent-dark transition-colors p-1.5"
                title="Mon compte"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-[19px] h-[19px]">
                  <circle cx="12" cy="8" r="3.5" />
                  <path d="M4.5 21c.7-4.1 3.2-6.2 7.5-6.2s6.8 2.1 7.5 6.2" />
                </svg>
                <span className="hidden md:inline">{user.first_name || 'Compte'}</span>
              </Link>

              {/* Favoris */}
              <Link to="/favoris" className="inline-flex items-center gap-1.5 text-[11px] text-ink hover:text-accent-dark transition-colors p-1.5" aria-label="Favoris">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-[20px] h-[20px] md:w-[19px] md:h-[19px]">
                  <path d="M20.8 8.8c0 5.3-8.8 10.2-8.8 10.2S3.2 14.1 3.2 8.8A4.7 4.7 0 0 1 12 6.2a4.7 4.7 0 0 1 8.8 2.6Z" />
                </svg>
                <span className="hidden md:inline">Favoris</span>
                {wishlist.length > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[16px] md:min-w-[18px] h-[16px] md:h-[18px] rounded-full bg-accent-soft text-ink text-[8px] md:text-[9px] px-1">
                    {wishlist.length}
                  </span>
                )}
              </Link>

              {/* Notifications */}
              <Link to="/compte/notifications" className="inline-flex items-center gap-1.5 text-[11px] text-ink hover:text-accent-dark transition-colors p-1.5" aria-label="Notifications" title="Notifications">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-[20px] h-[20px] md:w-[19px] md:h-[19px]">
                  <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                <span className="hidden md:inline">Notifications</span>
                {unreadCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[16px] md:min-w-[18px] h-[16px] md:h-[18px] rounded-full bg-accent text-white text-[8px] md:text-[9px] px-1">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </Link>

              {/* Panier */}
              <Link to="/panier" className="inline-flex items-center gap-1.5 text-[11px] text-ink hover:text-accent-dark transition-colors p-1.5" aria-label="Panier">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-[20px] h-[20px] md:w-[19px] md:h-[19px]">
                  <path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.5L22 8H6" />
                  <circle cx="10" cy="20" r="1" />
                  <circle cx="18" cy="20" r="1" />
                </svg>
                <span className="hidden md:inline">Panier</span>
                {cart && cart.total_items > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[16px] md:min-w-[18px] h-[16px] md:h-[18px] rounded-full bg-accent text-white text-[8px] md:text-[9px] px-1">
                    {cart.total_items}
                  </span>
                )}
              </Link>

              {/* Déconnexion */}
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 text-[11px] text-ink hover:text-accent-dark transition-colors p-1.5"
                title="Déconnexion"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-[19px] h-[19px]">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <path d="M16 17l5-5-5-5M21 12H9" />
                </svg>
                <span className="hidden md:inline">Déconnexion</span>
              </button>
            </>
          ) : (
            <>
              {/* Connexion */}
              <Link to="/login" className="inline-flex items-center gap-1.5 text-[11px] text-ink hover:text-accent-dark transition-colors p-1.5" title="Connexion">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-[19px] h-[19px]">
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                  <path d="M10 17l5-5-5-5M15 12H3" />
                </svg>
                <span className="hidden md:inline">Connexion</span>
              </Link>

              {/* Inscription */}
              <Link to="/register" className="inline-flex items-center gap-1.5 text-[11px] text-ink hover:text-accent-dark transition-colors p-1.5" title="Inscription">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-[19px] h-[19px]">
                  <circle cx="12" cy="8" r="3.5" />
                  <path d="M4.5 21c.7-4.1 3.2-6.2 7.5-6.2s6.8 2.1 7.5 6.2" />
                </svg>
                <span className="hidden md:inline">Inscription</span>
              </Link>

              {/* Panier (toujours dispo) */}
              <Link to="/panier" className="inline-flex items-center gap-1.5 text-[11px] text-ink hover:text-accent-dark transition-colors p-1.5" aria-label="Panier">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-[20px] h-[20px] md:w-[19px] md:h-[19px]">
                  <path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.5L22 8H6" />
                  <circle cx="10" cy="20" r="1" />
                  <circle cx="18" cy="20" r="1" />
                </svg>
                <span className="hidden md:inline">Panier</span>
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Navigation principale */}
      <nav className={`border-b border-line ${menuOpen ? 'block' : 'hidden'} md:block`}>
        <div className="shell md:min-h-[48px] flex flex-col md:flex-row justify-center items-stretch gap-0 md:gap-[clamp(16px,3.1vw,44px)] px-4 md:px-0 py-2 md:py-0">
          {MENU.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className={`relative flex items-center py-3 md:py-0 min-h-[42px] md:min-h-[48px] text-[10px] font-bold tracking-[.13em] uppercase transition-colors border-b border-line md:border-b-0 ${
                item.sale ? 'text-accent' : 'text-[#48423c]'
              } hover:text-accent`}
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </Link>
          ))}
        </div>
      </nav>
    </header>
  )
}