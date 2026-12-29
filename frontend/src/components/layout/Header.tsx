import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { useAuthStore } from '../../stores/authStore'

const MENU = [
  { label: 'Accueil', to: '/' },
  { label: 'Femme', to: '/boutique?genre=femme' },
  { label: 'Homme', to: '/boutique?genre=homme' },
  { label: 'Enfant', to: '/boutique?genre=enfant' },
  { label: 'Accessoires', to: '/boutique?search=accessoire' },
  { label: 'Beauté', to: '/boutique?search=beauté' },
]

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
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

  const accountPath = user
    ? user.role === 'admin' || user.role === 'manager'
      ? '/admin'
      : user.role === 'vendeur'
        ? '/vendeur'
        : '/compte'
    : '/login'

  const cartCount = cart?.total_items || 0
  const wishlistCount = Array.isArray(wishlist) ? wishlist.length : 0

  const handleLogout = () => {
    logout()
    navigate('/', { replace: true })
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const q = searchQuery.trim()
    navigate(q ? `/boutique?search=${encodeURIComponent(q)}` : '/boutique')
  }

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-[#E5D5E5]">
      <div className="shell flex items-center gap-2 lg:gap-4 py-3 min-h-[68px]">
        {/* Burger mobile */}
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className="lg:hidden p-1.5 -ml-1 text-[#1A0F1F]"
          aria-label="Menu"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-6 h-6">
            <path d="M3 7h18M3 12h18M3 17h18" />
          </svg>
        </button>

        {/* Logo */}
        <Link to="/" className="shrink-0 flex flex-col">
          <span className="font-display text-[20px] lg:text-[24px] leading-none text-[#6B2D7B] font-medium tracking-tight">
            Modest Wear
          </span>
          <small className="hidden sm:block text-[8px] lg:text-[9px] text-[#6B2D7B]/70 mt-0.5 tracking-wide">
            Mode pudique, style élégant
          </small>
        </Link>

        {/* Pill catégories (desktop) */}
        <Link
          to="/boutique"
          className="hidden lg:inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#6B2D7B] text-white text-[11px] font-medium rounded-full hover:bg-[#4A1F58] transition ml-2 whitespace-nowrap"
        >
          Toutes les catégories
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3 h-3">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </Link>

        {/* Nav (desktop) */}
        <nav className="hidden lg:flex items-center gap-3 xl:gap-5 flex-1 ml-2">
          {MENU.map((m) => (
            <Link
              key={m.to}
              to={m.to}
              className="text-[12px] xl:text-[13px] text-[#1A0F1F] hover:text-[#6B2D7B] transition whitespace-nowrap"
            >
              {m.label}
            </Link>
          ))}
        </nav>

        {/* Search (desktop) */}
        <form
          onSubmit={handleSearch}
          className="hidden md:flex items-center gap-2 bg-[#F5F0FA] border border-[#E5D5E5] rounded-full px-3.5 py-1.5 w-[140px] lg:w-[180px] xl:w-[260px]"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-4 h-4 text-[#6B2D7B] shrink-0">
            <circle cx="10.8" cy="10.8" r="6.8" />
            <path d="m16 16 5 5" />
          </svg>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher un produit..."
            className="bg-transparent outline-none text-[12px] flex-1 min-w-0 text-[#1A0F1F] placeholder:text-[#8A6B8F]"
          />
        </form>

        {/* Icons */}
        <div className="flex items-center gap-1 lg:gap-2 ml-auto lg:ml-2 shrink-0">
          <Link
            to={accountPath}
            className="p-2 text-[#1A0F1F] hover:text-[#6B2D7B] transition"
            title={user ? 'Mon compte' : 'Connexion'}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-[19px] h-[19px]">
              <circle cx="12" cy="8" r="3.5" />
              <path d="M4.5 21c.7-4.1 3.2-6.2 7.5-6.2s6.8 2.1 7.5 6.2" />
            </svg>
          </Link>

          <Link
            to="/favoris"
            className="p-2 text-[#1A0F1F] hover:text-[#6B2D7B] transition relative"
            title="Favoris"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-[19px] h-[19px]">
              <path d="M20.8 8.8c0 5.3-8.8 10.2-8.8 10.2S3.2 14.1 3.2 8.8A4.7 4.7 0 0 1 12 6.2a4.7 4.7 0 0 1 8.8 2.6Z" />
            </svg>
            {wishlistCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] bg-[#FFB800] text-[#1A0F1F] text-[9px] font-bold rounded-full grid place-items-center px-1">
                {wishlistCount > 99 ? '99+' : wishlistCount}
              </span>
            )}
          </Link>

          <Link
            to="/panier"
            className="p-2 text-[#1A0F1F] hover:text-[#6B2D7B] transition relative"
            title="Panier"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-[19px] h-[19px]">
              <path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.5L22 8H6" />
              <circle cx="10" cy="20" r="1" />
              <circle cx="18" cy="20" r="1" />
            </svg>
            {cartCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] bg-[#FFB800] text-[#1A0F1F] text-[9px] font-bold rounded-full grid place-items-center px-1">
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="lg:hidden border-t border-[#E5D5E5] bg-white shadow-lg">
          <div className="shell py-3 space-y-1">
            <form onSubmit={(e) => { handleSearch(e); setMenuOpen(false) }} className="flex items-center gap-2 bg-[#F5F0FA] rounded-full px-4 py-2 mb-3">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-4 h-4 text-[#6B2D7B]">
                <circle cx="10.8" cy="10.8" r="6.8" />
                <path d="m16 16 5 5" />
              </svg>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher..."
                className="bg-transparent outline-none text-[13px] flex-1"
              />
            </form>
            {MENU.map((m) => (
              <Link
                key={m.to}
                to={m.to}
                onClick={() => setMenuOpen(false)}
                className="block py-2 px-3 text-[14px] text-[#1A0F1F] hover:bg-[#F5F0FA] rounded-lg"
              >
                {m.label}
              </Link>
            ))}
            <div className="pt-2 mt-2 border-t border-[#E5D5E5] space-y-1">
              {user ? (
                <>
                  <Link to={accountPath} onClick={() => setMenuOpen(false)} className="block py-2 px-3 text-[14px] text-[#1A0F1F] hover:bg-[#F5F0FA] rounded-lg">
                    Mon compte
                  </Link>
                  <button
                    type="button"
                    onClick={() => { handleLogout(); setMenuOpen(false) }}
                    className="block w-full text-left py-2 px-3 text-[14px] text-red-600 hover:bg-red-50 rounded-lg"
                  >
                    Déconnexion
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMenuOpen(false)} className="block py-2 px-3 text-[14px] text-[#1A0F1F] hover:bg-[#F5F0FA] rounded-lg">
                    Connexion
                  </Link>
                  <Link to="/register" onClick={() => setMenuOpen(false)} className="block py-2 px-3 text-[14px] text-[#1A0F1F] hover:bg-[#F5F0FA] rounded-lg">
                    Inscription
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  )
}