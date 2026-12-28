import { NavLink, Link } from 'react-router-dom'
import { useAuthStore } from '../../stores/authStore'

interface NavItem {
  to: string
  label: string
  icon: string
  end?: boolean
}

const GENERAL: NavItem[] = [
  { to: '/vendeur', label: 'Overview', icon: '⌂', end: true },
  { to: '/vendeur/produits', label: 'Produits', icon: '◈' },
  { to: '/vendeur/commandes', label: 'Commandes', icon: '⊟' },
  { to: '/vendeur/boutique', label: 'Ma boutique', icon: '⌘' },
  { to: '/vendeur/notifications', label: 'Notifications', icon: '✉' },
  { to: '/vendeur/messages', label: 'Messages', icon: '💬' },
]

const BUSINESS: NavItem[] = [
  { to: '/vendeur/revenus', label: 'Revenus', icon: 'FDJ' },
  { to: '/vendeur/commissions', label: 'Commissions', icon: '◎' },
  { to: '/vendeur/payouts', label: 'Versements', icon: '⇧' },
  { to: '/vendeur/abonnement', label: 'Abonnement', icon: '◐' },
  { to: '/vendeur/factures', label: 'Factures', icon: '⌗' },
]

const ACCOUNT: NavItem[] = [
  { to: '/vendeur/parametres', label: 'Paramètres', icon: '⚙' },
]

interface Props {
  open: boolean
  onClose: () => void
}

export function SellerSidebar({ open, onClose }: Props) {
  const user = useAuthStore((s) => s.user)
  const initial = user?.email?.[0]?.toUpperCase() ?? 'V'

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `group relative flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[13px] font-medium transition-all ${
      isActive
        ? 'text-[#C9A96E] bg-[#C9A96E]/10'
        : 'text-[#A8BDB0] hover:text-[#E8EDE7] hover:bg-white/[0.04]'
    }`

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
        {/* Brand */}
        <Link to="/vendeur" className="flex items-center justify-between px-2 pb-7 mb-2 border-b border-white/[0.06]">
          <div className="flex items-center gap-2">
            <span className="font-serif text-[22px] tracking-[-0.02em] text-[#E8EDE7]">
              MODEST<span className="text-[#C9A96E]">.</span>
            </span>
          </div>
          <span className="text-[9px] tracking-[0.2em] uppercase text-[#C9A96E] border border-[#C9A96E]/40 px-1.5 py-0.5 rounded">
            Vendeur
          </span>
        </Link>

        {/* Section : Général */}
        <div className="text-[10px] tracking-[0.18em] uppercase text-[#7B9A87] font-semibold px-3 mt-4 mb-2">
          Général
        </div>
        <nav className="space-y-0.5">
          {GENERAL.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={(state) => {
                const base = linkClass(state)
                return state.isActive ? base + ' after:absolute after:left-0 after:top-2 after:bottom-2 after:w-0.5 after:bg-[#C9A96E] after:rounded-r' : base
              }}
            >
              <span className="w-5 text-center text-[13px] opacity-80">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Section : Business */}
        <div className="text-[10px] tracking-[0.18em] uppercase text-[#7B9A87] font-semibold px-3 mt-7 mb-2">
          Business
        </div>
        <nav className="space-y-0.5">
          {BUSINESS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={(state) => {
                const base = linkClass(state)
                return state.isActive ? base + ' after:absolute after:left-0 after:top-2 after:bottom-2 after:w-0.5 after:bg-[#C9A96E] after:rounded-r' : base
              }}
            >
              <span className="w-5 text-center text-[13px] opacity-80">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Section : Compte */}
        <div className="text-[10px] tracking-[0.18em] uppercase text-[#7B9A87] font-semibold px-3 mt-7 mb-2">
          Compte
        </div>
        <nav className="space-y-0.5 flex-1">
          {ACCOUNT.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={(state) => {
                const base = linkClass(state)
                return state.isActive ? base + ' after:absolute after:left-0 after:top-2 after:bottom-2 after:w-0.5 after:bg-[#C9A96E] after:rounded-r' : base
              }}
            >
              <span className="w-5 text-center text-[13px] opacity-80">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Bas : Retour site + profil */}
        <div className="pt-4 mt-4 border-t border-white/[0.06] space-y-3">
          <Link
            to="/"
            className="flex items-center gap-2 px-3 py-1.5 text-[11px] text-[#7B9A87] hover:text-[#C9A96E] transition-colors"
          >
            ← Retour à la boutique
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