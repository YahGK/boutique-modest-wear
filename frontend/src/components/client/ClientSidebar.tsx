import { NavLink, Link } from 'react-router-dom'
import { useAuthStore } from '../../stores/authStore'

const NAV = [
  { to: '/compte', label: "Vue d'ensemble", end: true },
  { to: '/compte/commandes', label: 'Mes commandes' },
  { to: '/compte/profil', label: 'Profil' },
  { to: '/compte/adresses', label: 'Adresses' },
  { to: '/compte/mesures', label: 'Mesures' },
  { to: '/compte/notifications', label: 'Notifications' },
  { to: '/compte/litiges', label: 'Litiges' },
  { to: '/compte/factures', label: 'Factures' },
]

export function ClientSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const initial = user?.email?.[0]?.toUpperCase() ?? 'C'

  return (
    <>
      {open && (
        <div className="fixed inset-0 bg-black/40 z-40 lg:hidden" onClick={onClose} aria-hidden="true" />
      )}
      <aside
        className={`fixed inset-y-0 left-0 w-[240px] bg-[#1F4D3A] text-[#EAF2ED] z-50 flex flex-col p-4 overflow-y-auto transition-transform ${
          open ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 no-scrollbar`}
      >
        <Link to="/compte" className="flex items-center gap-3 px-2 pb-5 border-b border-white/10">
          <span className="w-9 h-9 rounded-full bg-[#3B8263] text-white grid place-items-center font-serif text-lg">
            M
          </span>
          <span>
            <span className="block font-serif text-base">Mon compte</span>
            <span className="block text-[10px] tracking-[.2em] text-[#A8C8B8] mt-0.5">CLIENT</span>
          </span>
        </Link>

        <nav className="flex-1 pt-5">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-2 min-h-[40px] rounded-lg px-3 text-xs my-0.5 transition-colors ${
                  isActive
                    ? 'bg-[#3B8263] text-white'
                    : 'text-[#C7DDD0] hover:bg-white/10 hover:text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-white/10 pt-4 space-y-2">
          <Link
            to="/"
            className="flex items-center gap-2 px-3 py-2 text-xs text-[#C7DDD0] hover:text-white"
          >
            ← Retour boutique
          </Link>
          <div className="flex items-center gap-2 px-2 pt-2">
            <span className="w-8 h-8 rounded-full bg-[#D7ECE1] text-[#1F4D3A] grid place-items-center font-serif text-sm">
              {initial}
            </span>
            <div className="flex-1 min-w-0">
              <strong className="block text-xs truncate text-white">{user?.email ?? 'Client'}</strong>
              <button
                onClick={() => {
                  logout()
                  window.location.href = '/'
                }}
                className="text-[10px] text-[#A8C8B8] hover:text-white underline"
              >
                Déconnexion
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}