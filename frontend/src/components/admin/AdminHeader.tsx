import { Link, useLocation } from 'react-router-dom'
import { useAuthStore } from '../../stores/authStore'

// Mapping route → fil d'Ariane (dynamique)
const BREADCRUMB_MAP: Array<{ pattern: RegExp; crumbs: Array<{ label: string; to?: string }> }> = [
  { pattern: /^\/admin\/utilisateurs\/\d+\/historique/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Clients', to: '/admin/utilisateurs' },
    { label: 'Dossier client' },
  ] },
  { pattern: /^\/admin\/utilisateurs/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Clients' },
  ] },
  { pattern: /^\/admin\/commandes\/archives/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Commandes', to: '/admin/commandes' },
    { label: 'Archives' },
  ] },
  { pattern: /^\/admin\/commandes/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Commandes' },
  ] },
  { pattern: /^\/admin\/paiements\/archives/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Paiements', to: '/admin/paiements' },
    { label: 'Archives' },
  ] },
  { pattern: /^\/admin\/paiements/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Paiements' },
  ] },
  { pattern: /^\/admin\/methodes-paiement/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Paiements', to: '/admin/paiements' },
    { label: 'Méthodes' },
  ] },
  { pattern: /^\/admin\/commissions/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Commissions' },
  ] },
  { pattern: /^\/admin\/vendeurs/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Vendeurs' },
  ] },
  { pattern: /^\/admin\/candidatures/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Candidatures' },
  ] },
  { pattern: /^\/admin\/boutiques/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Boutiques' },
  ] },
  { pattern: /^\/admin\/produits/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Produits' },
  ] },
  { pattern: /^\/admin\/moderation/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Modération' },
  ] },
  { pattern: /^\/admin\/avis/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Avis' },
  ] },
  { pattern: /^\/admin\/abonnements/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Abonnements' },
  ] },
  { pattern: /^\/admin\/versements/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Versements' },
  ] },
  { pattern: /^\/admin\/livraisons/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Livraisons' },
  ] },
  { pattern: /^\/admin\/transporteurs/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Transporteurs' },
  ] },
  { pattern: /^\/admin\/litiges/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Litiges' },
  ] },
  { pattern: /^\/admin\/messages/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Messages' },
  ] },
  { pattern: /^\/admin\/promotions/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Promotions' },
  ] },
  { pattern: /^\/admin\/parametres/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Paramètres' },
  ] },
  { pattern: /^\/admin\/factures/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Factures' },
  ] },
  { pattern: /^\/admin\/?$/, crumbs: [
    { label: 'Administration', to: '/admin' },
    { label: 'Tableau de bord' },
  ] },
]

function getCrumbs(pathname: string): Array<{ label: string; to?: string }> {
  for (const { pattern, crumbs } of BREADCRUMB_MAP) {
    if (pattern.test(pathname)) return crumbs
  }
  return [{ label: 'Administration', to: '/admin' }, { label: 'Espace admin' }]
}

export function AdminHeader() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const location = useLocation()
  const crumbs = getCrumbs(location.pathname)

  return (
    <>
      {/* Barre gradient 4px (forêt → or → forêt) */}
      <div
        aria-hidden
        style={{
          height: 4,
          background: 'linear-gradient(90deg, #183d30 0%, #b9985d 50%, #183d30 100%)',
          flexShrink: 0,
        }}
      />

      {/* Header sticky */}
      <header
        className="flex items-center justify-between shrink-0 sticky top-0 z-30"
        style={{
          height: 66,
          padding: '0 28px',
          backgroundColor: '#ffffff',
          borderBottom: '1px solid #e8e9e3',
        }}
      >
        {/* Breadcrumb dynamique */}
        <nav
          className="flex items-center gap-2 min-w-0"
          style={{ fontSize: 11, letterSpacing: '0.04em', color: '#8a9189' }}
        >
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-2 whitespace-nowrap">
              {i > 0 && (
                <span style={{ opacity: 0.5 }}>/</span>
              )}
              {c.to && i < crumbs.length - 1 ? (
                <Link
                  to={c.to}
                  className="uppercase hover:text-ink transition-colors"
                  style={{ color: '#8a9189' }}
                >
                  {c.label}
                </Link>
              ) : (
                <span
                  className="uppercase truncate"
                  style={{ color: '#183d30', fontWeight: 700 }}
                >
                  {c.label}
                </span>
              )}
            </span>
          ))}
        </nav>

        {/* Bloc admin (avatar + email + rôle + déconnexion) */}
        <div className="flex items-center gap-3 flex-shrink-0">
          {user && (
            <>
              <div
                className="grid place-items-center flex-shrink-0"
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  backgroundColor: '#edf1ec',
                  color: '#183d30',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                {(user.first_name?.[0] || user.email?.[0] || 'A').toUpperCase()}
              </div>
              <div
                className="hidden sm:block text-right"
                style={{ lineHeight: 1.15 }}
              >
                <div
                  className="truncate"
                  style={{ fontSize: 11, fontWeight: 700, color: '#20251f', maxWidth: 200 }}
                >
                  {user.email}
                </div>
                <div style={{ fontSize: 9, color: '#778078', marginTop: 3 }}>
                  Administrateur
                </div>
              </div>
            </>
          )}

          <Link
            to="/logout"
            onClick={() => logout()}
            className="ml-1 whitespace-nowrap transition-colors"
            style={{
              border: '1px solid #e8e9e3',
              backgroundColor: '#ffffff',
              color: '#667168',
              padding: '9px 13px',
              fontSize: 9,
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#183d30'
              e.currentTarget.style.color = '#ffffff'
              e.currentTarget.style.borderColor = '#183d30'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#ffffff'
              e.currentTarget.style.color = '#667168'
              e.currentTarget.style.borderColor = '#e8e9e3'
            }}
          >
            Déconnexion
          </Link>
        </div>
      </header>
    </>
  )
}
