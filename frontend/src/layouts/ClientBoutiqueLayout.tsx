import '../styles/client-space.css'
import { NavLink, Outlet } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../lib/api'
import { Announcement } from '../components/layout/Announcement'
import { Header } from '../components/layout/Header'
import { Footer } from '../components/layout/Footer'
import { useAuthStore } from '../stores/authStore'

const TABS: Array<{ to: string; label: string; end?: boolean; showUnread?: boolean }> = [
  { to: '/compte', label: "Vue d'ensemble", end: true },
  { to: '/compte/commandes', label: 'Commandes' },
  { to: '/compte/adresses', label: 'Adresses' },
  { to: '/compte/mesures', label: 'Mesures' },
  { to: '/compte/notifications', label: 'Notifications', showUnread: true },
  { to: '/compte/litiges', label: 'Litiges' },
  { to: '/compte/factures', label: 'Factures' },
]

export function ClientBoutiqueLayout() {
  const user = useAuthStore((s) => s.user)

  const { data: notifications = [] } = useQuery<Array<{ is_read?: boolean }>>({
    queryKey: ['notifications-header'],
    queryFn: async () => (await api.get('/notifications/')).data,
    enabled: !!user,
    staleTime: 30_000,
  })
  const unreadCount = Array.isArray(notifications)
    ? notifications.filter((n) => !n.is_read).length
    : 0

  return (
    <>
      <Announcement />
      <div className="client-space-header-wrap">
        <Header />
      </div>

      {/* Bandeau "Mon compte" — style boutique */}
      <div className="bg-paper">
        <div className="shell">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-3">
            <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark whitespace-nowrap">
              Mon compte
            </div>
            <nav className="flex gap-5 overflow-x-auto text-[11px] uppercase tracking-[.14em] whitespace-nowrap -mx-2 px-2">
              {TABS.map((t) => (
                <NavLink
                  key={t.to}
                  to={t.to}
                  end={t.end}
                  className={({ isActive }) =>
                    `relative py-1.5 transition-colors border-b-2 -mb-[1px] ${
                      isActive
                        ? 'border-accent text-ink font-bold'
                        : 'border-transparent text-muted hover:text-ink'
                    }`
                  }
                >
                  {t.label}
                  {t.showUnread && unreadCount > 0 && (
                    <span className="ml-1.5 inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-accent text-white text-[9px] font-bold align-middle">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>
        </div>
      </div>

      <main className="shell py-8 min-h-[55vh] client-space">
        <Outlet />
      </main>

      <Footer />
    </>
  )
}
