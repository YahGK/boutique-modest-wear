import type { ReactElement } from 'react'
import { NavLink, Link } from 'react-router-dom'
import { useAuthStore } from '../../stores/authStore'

interface NavItem {
  to: string
  label: string
  iconKey: string
  end?: boolean
}

interface NavGroup {
  label: string
  items: NavItem[]
}

const NAV: NavGroup[] = [
  {
    label: 'Vue generale',
    items: [{ to: '/admin', label: 'Tableau de bord', iconKey: 'dashboard', end: true }],
  },
  {
    label: 'MARKETPLACE',
    items: [
      { to: '/admin/utilisateurs', label: 'Utilisateurs', iconKey: 'users' },
      { to: '/admin/vendeurs', label: 'Vendeurs', iconKey: 'store' },
      { to: '/admin/candidatures', label: 'Candidatures', iconKey: 'inbox' },
      { to: '/admin/boutiques', label: 'Boutiques', iconKey: 'shop' },
      { to: '/admin/produits', label: 'Produits', iconKey: 'tag' },
      { to: '/admin/moderation', label: 'Moderation', iconKey: 'check' },
      { to: '/admin/commandes', label: 'Commandes', iconKey: 'box' },
      { to: '/admin/avis', label: 'Avis', iconKey: 'star' },
    ],
  },
  {
    label: 'FINANCES',
    items: [
      { to: '/admin/paiements', label: 'Paiements', iconKey: 'card' },
      { to: '/admin/commissions', label: 'Commissions', iconKey: 'percent' },
      { to: '/admin/abonnements', label: 'Abonnements', iconKey: 'crown' },
      { to: '/admin/versements', label: 'Versements', iconKey: 'send' },
      { to: '/admin/factures', label: 'Factures', iconKey: 'file' },
    ],
  },
  {
    label: 'OPERATIONS',
    items: [
      { to: '/admin/livraisons', label: 'Livraisons', iconKey: 'truck' },
      { to: '/admin/transporteurs', label: 'Transporteurs', iconKey: 'ship' },
      { to: '/admin/litiges', label: 'Litiges', iconKey: 'flag' },
      { to: '/admin/messages', label: 'Messages', iconKey: 'mail' },
    ],
  },
  {
    label: 'CONFIGURATION',
    items: [
      { to: '/admin/promotions', label: 'Promotions', iconKey: 'spark' },
      { to: '/admin/parametres', label: 'Parametres', iconKey: 'gear' },
    ],
  },
]

const ICONS: Record<string, ReactElement> = {
  dashboard: <path d="M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6V11h-6v9Zm0-16v5h6V4h-6Z" />,
  users: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3 3-5 6-5s6 2 6 5" /><path d="M16 11a3 3 0 1 0 0-6" /><path d="M21 20c0-2-2-4-5-4" /></>,
  store: <><path d="M3 9l2-5h14l2 5" /><path d="M4 9v11h16V9" /><path d="M9 20v-6h6v6" /></>,
  inbox: <><path d="M3 13h5l2 3h4l2-3h5" /><path d="M5 5h14l2 8v6H3v-6l2-8Z" /></>,
  shop: <><path d="M3 21V9l9-6 9 6v12" /><path d="M9 21v-8h6v8" /></>,
  tag: <><path d="M3 12V4h8l10 10-8 8L3 12Z" /><circle cx="8" cy="8" r="1.5" /></>,
  check: <path d="M4 12l5 5L20 6" />,
  box: <><path d="M3 7l9-4 9 4-9 4-9-4Z" /><path d="M3 7v10l9 4 9-4V7" /><path d="M12 11v10" /></>,
  star: <path d="M12 3l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 18l-5.9 3 1.2-6.5L2.5 9.9 9.1 9 12 3Z" />,
  card: <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18" /></>,
  percent: <><path d="M19 5L5 19" /><circle cx="7" cy="7" r="2.5" /><circle cx="17" cy="17" r="2.5" /></>,
  crown: <><path d="M3 18h18l-2-9-4 4-3-6-3 6-4-4-2 9Z" /></>,
  send: <><path d="M22 2L11 13" /><path d="M22 2l-7 20-4-9-9-4 20-7Z" /></>,
  file: <><path d="M6 3h9l4 4v14H6V3Z" /><path d="M14 3v5h5" /><path d="M9 13h7M9 17h7" /></>,
  truck: <><rect x="2" y="7" width="13" height="9" /><path d="M15 10h4l3 3v3h-7" /><circle cx="6" cy="18" r="2" /><circle cx="18" cy="18" r="2" /></>,
  ship: <><path d="M3 18l2-6h14l2 6" /><path d="M6 12V6h12v6" /><path d="M9 18v3M15 18v3" /></>,
  flag: <><path d="M5 21V4" /><path d="M5 4h13l-2 4 2 4H5" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>,
  spark: <path d="M12 3v6M12 15v6M3 12h6M15 12h6M5.6 5.6l4.2 4.2M14.2 14.2l4.2 4.2M18.4 5.6l-4.2 4.2M9.8 14.2l-4.2 4.2" />,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" /></>,
}

interface Props {
  open: boolean
  onClose: () => void
}

export function AdminSidebar({ open, onClose }: Props) {
  const user = useAuthStore((s) => s.user)
  const initial = user?.email?.[0]?.toUpperCase() ?? 'A'

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 w-[268px] bg-[#26221f] text-[#f8f4ed] z-50 flex flex-col p-5 overflow-y-auto transition-transform duration-200 ${
          open ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0`}
      >
        <Link to="/admin" className="flex items-center gap-3 px-3 pb-6 border-b border-white/10">
          <span className="w-10 h-10 border border-[#a89170] rounded-full grid place-items-center font-serif text-xl text-[#d3bb97]">
            M
          </span>
          <span>
            <span className="block font-serif text-lg tracking-wide">Modest Wear</span>
            <span className="block text-[10px] tracking-[0.2em] text-[#b9aa98] mt-0.5">ADMIN</span>
          </span>
        </Link>

        <nav className="flex-1 pt-6">
          {NAV.map((group) => (
            <div key={group.label} className="mb-6">
              <div className="text-[10px] tracking-[0.15em] text-[#8e8377] font-bold px-3 pb-2 uppercase">
                {group.label}
              </div>
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center gap-3 min-h-[42px] rounded-lg px-3 text-xs my-1 transition-colors ${
                      isActive
                        ? 'bg-[#4a4037] text-white shadow-[inset_2px_0_#c6a87d]'
                        : 'text-[#c6bdb2] hover:bg-white/5 hover:text-white'
                    }`
                  }
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-[18px] h-[18px] shrink-0 text-[#b9a58a]"
                  >
                    {ICONS[item.iconKey] ?? ICONS.dashboard}
                  </svg>
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 pt-4 space-y-3">
          <Link
            to="/"
            className="flex items-center gap-2 px-3 py-2 text-xs text-[#c6bdb2] hover:text-white transition-colors"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
            Retour au site
          </Link>
          <div className="flex items-center gap-2 px-2">
            <span className="w-9 h-9 rounded-full bg-[#d9cbb8] text-[#4c3d30] grid place-items-center font-serif text-base">
              {initial}
            </span>
            <div className="flex-1 min-w-0">
              <strong className="block text-xs font-semibold truncate">{user?.email ?? 'Admin'}</strong>
              <small className="block text-[10px] text-[#a99d90] mt-0.5">
                {user?.role === 'admin' ? 'Administrateur' : 'Gestionnaire'}
              </small>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}