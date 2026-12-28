import { NavLink, Link } from 'react-router-dom'

interface MenuItem {
  to: string
  label: string
  icon: string
  end?: boolean
}

interface MenuSection {
  title: string
  items: MenuItem[]
}

const SECTIONS: MenuSection[] = [
  {
    title: 'Vue générale',
    items: [
      { to: '/admin', label: 'Tableau de bord', icon: 'dashboard', end: true },
    ],
  },
  {
    title: 'Marketplace',
    items: [
      { to: '/admin/utilisateurs', label: 'Utilisateurs', icon: 'users' },
      { to: '/admin/vendeurs', label: 'Vendeurs', icon: 'store' },
      { to: '/admin/candidatures', label: 'Candidatures', icon: 'inbox' },
      { to: '/admin/boutiques', label: 'Boutiques', icon: 'shops' },
      { to: '/admin/produits', label: 'Produits', icon: 'tag' },
      { to: '/admin/moderation', label: 'Modération', icon: 'shield' },
      { to: '/admin/commandes', label: 'Commandes', icon: 'box' },
      { to: '/admin/avis', label: 'Avis', icon: 'star' },
    ],
  },
  {
    title: 'Finances',
    items: [
      { to: '/admin/paiements', label: 'Paiements', icon: 'card' },
      { to: '/admin/paiements/archives', label: 'Archives paiements', icon: 'card' },
      { to: '/admin/methodes-paiement', label: 'Méthodes de paiement', icon: 'card' },
      { to: '/admin/commissions', label: 'Commissions', icon: 'percent' },
      { to: '/admin/abonnements', label: 'Abonnements', icon: 'badge' },
      { to: '/admin/versements', label: 'Versements', icon: 'arrow' },
      { to: '/admin/factures', label: 'Factures', icon: 'file' },
    ],
  },
  {
    title: 'Opérations',
    items: [
      { to: '/admin/livraisons', label: 'Livraisons', icon: 'truck' },
      { to: '/admin/transporteurs', label: 'Transporteurs', icon: 'map' },
      { to: '/admin/litiges', label: 'Litiges', icon: 'alert' },
      { to: '/admin/messages', label: 'Messages', icon: 'mail' },
    ],
  },
  {
    title: 'Configuration',
    items: [
      { to: '/admin/promotions', label: 'Promotions', icon: 'sparkles' },
      { to: '/admin/parametres', label: 'Paramètres', icon: 'cog' },
    ],
  },
]

function Icon({ name }: { name: string }) {
  const cls = "w-[17px] h-[17px] shrink-0"
  const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  switch (name) {
    case 'dashboard': return <svg viewBox="0 0 24 24" className={cls} {...s}><rect x="3" y="3" width="7" height="9" /><rect x="14" y="3" width="7" height="5" /><rect x="14" y="12" width="7" height="9" /><rect x="3" y="16" width="7" height="5" /></svg>
    case 'users': return <svg viewBox="0 0 24 24" className={cls} {...s}><circle cx="9" cy="8" r="3.5" /><path d="M3 21c.7-4.1 3.2-6.2 6-6.2s5.3 2.1 6 6.2" /><circle cx="17" cy="9" r="2.5" /><path d="M15 21c.5-2.7 2-4.2 4-4.2s3 1 3.5 4.2" /></svg>
    case 'store': return <svg viewBox="0 0 24 24" className={cls} {...s}><path d="M3 9l2-5h14l2 5" /><path d="M3 9v11h18V9" /><path d="M9 22V13h6v9" /></svg>
    case 'inbox': return <svg viewBox="0 0 24 24" className={cls} {...s}><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /></svg>
    case 'shops': return <svg viewBox="0 0 24 24" className={cls} {...s}><path d="M3 21h18" /><path d="M5 21V8l7-5 7 5v13" /><path d="M9 21v-6h6v6" /></svg>
    case 'tag': return <svg viewBox="0 0 24 24" className={cls} {...s}><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><circle cx="7" cy="7" r="1.5" /></svg>
    case 'shield': return <svg viewBox="0 0 24 24" className={cls} {...s}><path d="M12 2l8 4v6c0 5-3.5 9-8 10-4.5-1-8-5-8-10V6l8-4z" /><path d="M9 12l2 2 4-4" /></svg>
    case 'box': return <svg viewBox="0 0 24 24" className={cls} {...s}><path d="M21 16V8l-9-5-9 5v8l9 5 9-5z" /><path d="M3.27 6.96L12 12l8.73-5.04" /><path d="M12 22V12" /></svg>
    case 'star': return <svg viewBox="0 0 24 24" className={cls} {...s}><path d="M12 2l3 6.5 7 1-5 4.7 1.2 6.8L12 17.8 5.8 21l1.2-6.8L2 9.5l7-1L12 2z" /></svg>
    case 'card': return <svg viewBox="0 0 24 24" className={cls} {...s}><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></svg>
    case 'percent': return <svg viewBox="0 0 24 24" className={cls} {...s}><circle cx="7" cy="7" r="2" /><circle cx="17" cy="17" r="2" /><path d="M19 5L5 19" /></svg>
    case 'badge': return <svg viewBox="0 0 24 24" className={cls} {...s}><circle cx="12" cy="9" r="6" /><path d="M8.5 14L7 22l5-3 5 3-1.5-8" /></svg>
    case 'arrow': return <svg viewBox="0 0 24 24" className={cls} {...s}><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></svg>
    case 'file': return <svg viewBox="0 0 24 24" className={cls} {...s}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M8 13h8M8 17h6" /></svg>
    case 'truck': return <svg viewBox="0 0 24 24" className={cls} {...s}><path d="M1 4h14v12H1z" /><path d="M15 8h4l3 3v5h-7" /><circle cx="6" cy="18" r="2" /><circle cx="18" cy="18" r="2" /></svg>
    case 'map': return <svg viewBox="0 0 24 24" className={cls} {...s}><path d="M12 22s8-7 8-13a8 8 0 1 0-16 0c0 6 8 13 8 13z" /><circle cx="12" cy="9" r="2.5" /></svg>
    case 'alert': return <svg viewBox="0 0 24 24" className={cls} {...s}><path d="M12 9v4M12 17h.01" /><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /></svg>
    case 'mail': return <svg viewBox="0 0 24 24" className={cls} {...s}><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M22 7l-10 6L2 7" /></svg>
    case 'sparkles': return <svg viewBox="0 0 24 24" className={cls} {...s}><path d="M12 2l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6z" /><path d="M19 14l1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3z" /></svg>
    case 'cog': return <svg viewBox="0 0 24 24" className={cls} {...s}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>
    default: return <svg viewBox="0 0 24 24" className={cls} {...s}><circle cx="12" cy="12" r="9" /></svg>
  }
}

export function AdminSidebar() {
  return (
    <aside
      className="w-[260px] shrink-0 min-h-screen flex flex-col"
      style={{ backgroundColor: 'var(--forest)' }}
    >
      {/* Logo */}
      <div className="px-5 pt-6 pb-5 border-b" style={{ borderColor: 'rgba(168, 189, 176, 0.15)' }}>
        <div className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-full border grid place-items-center shrink-0"
            style={{ borderColor: 'var(--gold-brush)' }}
          >
            <span
              className="font-display text-[20px] leading-none"
              style={{ color: 'var(--gold-brush)' }}
            >
              M
            </span>
          </div>
          <div className="min-w-0">
            <div className="font-display text-[17px] leading-none text-white whitespace-nowrap">
              Modest Wear
            </div>
            <div
              className="text-[9px] tracking-[.22em] uppercase mt-1"
              style={{ color: 'var(--sage)' }}
            >
              Admin
            </div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 no-scrollbar">
        {SECTIONS.map((section) => (
          <div key={section.title} className="mb-4 last:mb-0">
            <div
              className="px-5 mb-1.5 text-[9px] font-bold tracking-[.22em] uppercase"
              style={{ color: 'var(--sage)', opacity: 0.7 }}
            >
              {section.title}
            </div>
            <ul>
              {section.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `flex items-center gap-3 mx-2 my-0.5 px-3 py-2 text-[13px] transition-all rounded-sm ${
                        isActive
                          ? 'font-medium'
                          : 'hover:bg-white/5'
                      }`
                    }
                    style={({ isActive }) => ({
                      backgroundColor: isActive ? 'rgba(201, 169, 110, 0.14)' : undefined,
                      color: isActive ? '#FFFFFF' : 'var(--sage)',
                      borderLeft: isActive ? '2px solid var(--gold-brush)' : '2px solid transparent',
                      paddingLeft: isActive ? '10px' : '12px',
                    })}
                  >
                    {({ isActive }) => (
                      <>
                        <span style={{ color: isActive ? 'var(--gold-brush)' : undefined }}>
                          <Icon name={item.icon} />
                        </span>
                        <span className="truncate">{item.label}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="border-t p-4" style={{ borderColor: 'rgba(168, 189, 176, 0.15)' }}>
        <Link
          to="/"
          className="block text-[11px] tracking-[.14em] uppercase transition-colors"
          style={{ color: 'var(--sage)' }}
          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--gold-brush)')}
          onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--sage)')}
        >
          ← Retour au site
        </Link>
      </div>
    </aside>
  )
}