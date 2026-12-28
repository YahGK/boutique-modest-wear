import { NavLink, Link } from 'react-router-dom'
import { useAuthStore } from '../../stores/authStore'

const ICONS = {
  grid: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <rect x="3" y="3" width="7" height="7" />
      <rect x="14" y="3" width="7" height="7" />
      <rect x="14" y="14" width="7" height="7" />
      <rect x="3" y="14" width="7" height="7" />
    </svg>
  ),
  box: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <path d="M21 8V21H3V8" />
      <path d="M1 3h22v5H1z" />
      <path d="M10 12h4" />
    </svg>
  ),
  cart: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <circle cx="9" cy="21" r="1" />
      <circle cx="20" cy="21" r="1" />
      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
    </svg>
  ),
  store: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <path d="M3 9l1.5-5h15L21 9" />
      <path d="M3 9v11a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V9" />
      <path d="M9 21v-6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v6" />
    </svg>
  ),
  bell: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  ),
  chat: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  ),
  chart: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <path d="M3 3v18h18" />
      <path d="M7 15l4-4 4 4 5-6" />
    </svg>
  ),
  percent: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <line x1="19" y1="5" x2="5" y2="19" />
      <circle cx="6.5" cy="6.5" r="2.5" />
      <circle cx="17.5" cy="17.5" r="2.5" />
    </svg>
  ),
  transfer: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <path d="M7 17l-4-4 4-4" />
      <path d="M3 13h14" />
      <path d="M17 7l4 4-4 4" />
      <path d="M21 11H7" />
    </svg>
  ),
  card: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <line x1="2" y1="10" x2="22" y2="10" />
    </svg>
  ),
  receipt: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z" />
      <path d="M8 7h8" />
      <path d="M8 11h8" />
      <path d="M8 15h6" />
    </svg>
  ),
  settings: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  ),
  arrowLeft: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  ),
  wallet: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
      <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
      <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
    </svg>
  ),
}

type IconKey = keyof typeof ICONS

interface NavItem {
  to: string
  label: string
  icon: IconKey
  end?: boolean
}

const GENERAL: NavItem[] = [
  { to: '/vendeur', label: "Vue d'ensemble", icon: 'grid', end: true },
  { to: '/vendeur/produits', label: 'Produits', icon: 'box' },
  { to: '/vendeur/commandes', label: 'Commandes', icon: 'cart' },
  { to: '/vendeur/boutique', label: 'Ma boutique', icon: 'store' },
  { to: '/vendeur/notifications', label: 'Notifications', icon: 'bell' },
  { to: '/vendeur/messages', label: 'Messages', icon: 'chat' },
]

const BUSINESS: NavItem[] = [
  { to: '/vendeur/revenus', label: 'Revenus', icon: 'chart' },
  { to: '/vendeur/commissions', label: 'Commissions', icon: 'percent' },
  { to: '/vendeur/payouts', label: 'Versements', icon: 'transfer' },
  { to: '/vendeur/methodes-paiement', label: 'Méthodes de paiement', icon: 'wallet' },
  { to: '/vendeur/abonnement', label: 'Abonnement', icon: 'card' },
  { to: '/vendeur/factures', label: 'Factures', icon: 'receipt' },
]

const ACCOUNT: NavItem[] = [
  { to: '/vendeur/parametres', label: 'Paramètres', icon: 'settings' },
]

interface Props {
  open: boolean
  onClose: () => void
}

export function SellerSidebar({ open, onClose }: Props) {
  const user = useAuthStore((s) => s.user)
  const initial = user?.email?.[0]?.toUpperCase() ?? 'V'

  const renderItems = (items: NavItem[]) =>
    items.map((item) => (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        onClick={onClose}
        className={(state) => {
          const base = `group relative flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[13px] font-medium transition-all ${
            state.isActive
              ? 'text-[#C9A96E] bg-[#C9A96E]/12'
              : 'text-[#A8BDB0] hover:text-[#E8EDE7] hover:bg-white/[0.05]'
          }`
          return state.isActive
            ? base + ' after:absolute after:left-0 after:top-2 after:bottom-2 after:w-0.5 after:bg-[#C9A96E] after:rounded-r'
            : base
        }}
      >
        <span className="w-5 grid place-items-center opacity-90 shrink-0">
          {ICONS[item.icon]}
        </span>
        <span>{item.label}</span>
      </NavLink>
    ))

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 w-[264px] bg-[#1A3D2E] z-50 flex flex-col px-4 py-7 overflow-y-auto transition-transform duration-200 ${
          open ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 no-scrollbar`}
      >
        <Link
          to="/vendeur"
          className="flex items-center justify-between px-2 pb-7 mb-2 border-b border-white/[0.06]"
        >
          <span className="font-serif text-[22px] tracking-[-0.02em] text-[#E8EDE7]">
            MODEST<span className="text-[#C9A96E]">.</span>
          </span>
          <span className="text-[9px] tracking-[0.2em] uppercase text-[#C9A96E] border border-[#C9A96E]/40 px-1.5 py-0.5 rounded">
            Vendeur
          </span>
        </Link>

        <div className="text-[10px] tracking-[0.18em] uppercase text-[#7B9A87] font-semibold px-3 mt-4 mb-2">
          Général
        </div>
        <nav className="space-y-0.5">{renderItems(GENERAL)}</nav>

        <div className="text-[10px] tracking-[0.18em] uppercase text-[#7B9A87] font-semibold px-3 mt-7 mb-2">
          Business
        </div>
        <nav className="space-y-0.5">{renderItems(BUSINESS)}</nav>

        <div className="text-[10px] tracking-[0.18em] uppercase text-[#7B9A87] font-semibold px-3 mt-7 mb-2">
          Compte
        </div>
        <nav className="space-y-0.5 flex-1">{renderItems(ACCOUNT)}</nav>

        <div className="pt-4 mt-4 border-t border-white/[0.06] space-y-3">
          <Link
            to="/"
            className="flex items-center gap-2 px-3 py-1.5 text-[11px] text-[#7B9A87] hover:text-[#C9A96E] transition-colors"
          >
            {ICONS.arrowLeft}
            <span>Retour à la boutique</span>
          </Link>
          <div className="flex items-center gap-2.5 px-2 pt-1">
            <span className="w-9 h-9 rounded-full bg-[#C9A96E] text-[#1A3D2E] grid place-items-center font-serif text-sm font-semibold shrink-0">
              {initial}
            </span>
            <div className="min-w-0 flex-1">
              <strong className="block text-[11px] font-medium text-[#E8EDE7] truncate">
                {user?.email ?? 'Vendeur'}
              </strong>
              <small className="block text-[9px] tracking-wider text-[#7B9A87] uppercase mt-0.5">
                Compte vérifié
              </small>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}
