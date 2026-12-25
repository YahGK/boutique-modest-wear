import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { useAuthStore } from '../../stores/authStore'

interface OrderSummary {
  id: number; number: string; status: string; status_display: string
  total: string; created_at: string | null
  items?: Array<{ product_name: string; product_image?: string | null; quantity: number }>
}
interface Address { id: number; label?: string; full_name: string; line1: string; city: string; is_default?: boolean }
interface NotificationRow { id: number; title: string; is_read: boolean }

function fmtFDJ(v: string | number | null | undefined): string {
  if (v === undefined || v === null || v === '') return '—'
  const n = typeof v === 'string' ? parseFloat(v) : v
  if (isNaN(n)) return '—'
  return `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} FDJ`
}
function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso); if (isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })
}
function statusClass(s: string): string {
  if (s === 'livree') return 'status status-delivered'
  if (['paiement_verifie', 'en_preparation', 'expediee'].includes(s)) return 'status status-shipping'
  return 'status status-pending'
}

export function ClientDashboard() {
  const user = useAuthStore((s) => s.user)

  const { data: orders = [] } = useQuery<OrderSummary[]>({
    queryKey: ['client-orders-dashboard'],
    queryFn: async () => (await api.get('/orders/')).data,
    enabled: !!user,
  })
  const { data: addresses = [] } = useQuery<Address[]>({
    queryKey: ['client-addresses-dashboard'],
    queryFn: async () => (await api.get('/account/addresses/')).data,
    enabled: !!user,
  })
  const { data: notifications = [] } = useQuery<NotificationRow[]>({
    queryKey: ['client-notifications-dashboard'],
    queryFn: async () => (await api.get('/notifications/')).data,
    enabled: !!user,
  })

  const ordersArr = Array.isArray(orders) ? orders : []
  const totalSpent = ordersArr.reduce((s, o) => s + (parseFloat(o.total) || 0), 0)
  const inProgress = ordersArr.filter((o) => ['paiement_verifie', 'en_preparation', 'expediee'].includes(o.status)).length
  const unreadCount = Array.isArray(notifications) ? notifications.filter((n) => !n.is_read).length : 0
  const recent = ordersArr.slice(0, 3)
  const nextDelivery = ordersArr.find((o) => ['en_preparation', 'expediee'].includes(o.status))
  const firstName = (user?.first_name || user?.email?.split('@')[0] || 'Client').replace(/^./, (c) => c.toUpperCase())

  const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()

  return (
    <div className="page-view active">
      {/* Welcome */}
      <div className="welcome-row">
        <div>
          <div className="eyebrow">{today}</div>
          <h1>Bonjour {firstName} <span style={{ color: 'var(--gold)', fontFamily: 'var(--sans)', fontSize: 20 }}>✦</span></h1>
          <p className="muted">Ravie de vous retrouver. Voici le résumé de votre espace.</p>
        </div>
        <Link to="/boutique" className="btn btn-dark">
          Explorer la boutique <span>↗</span>
        </Link>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <article className="stat-card">
          <div className="stat-top">
            <span>Commandes effectuées</span>
            <span className="stat-icon sage">▤</span>
          </div>
          <div className="stat-value">{ordersArr.length}</div>
          <div className="stat-foot">Depuis votre inscription</div>
        </article>
        <article className="stat-card">
          <div className="stat-top">
            <span>En cours de livraison</span>
            <span className="stat-icon sand">♧</span>
          </div>
          <div className="stat-value">{inProgress}</div>
          <div className="stat-foot">{inProgress > 0 ? 'Une commande à suivre' : 'Aucune en cours'}</div>
        </article>
        <article className="stat-card">
          <div className="stat-top">
            <span>Total de vos achats</span>
            <span className="stat-icon lavender">◇</span>
          </div>
          <div className="stat-value">
            {totalSpent.toLocaleString('fr-FR')} <small>FDJ</small>
          </div>
          <div className="stat-foot">Depuis votre inscription</div>
        </article>
        <article className="stat-card">
          <div className="stat-top">
            <span>Notifications</span>
            <span className="stat-icon gold">✧</span>
          </div>
          <div className="stat-value">{unreadCount} <small>non lues</small></div>
          <div className="stat-foot">{unreadCount > 0 ? 'À consulter' : 'Tout est à jour'}</div>
        </article>
      </div>

      {/* Dashboard grid */}
      <div className="dashboard-grid">
        {/* Commandes récentes */}
        <section className="panel recent-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">VOTRE ACTIVITÉ</div>
              <h2>Commandes récentes</h2>
            </div>
            <Link to="/compte/commandes" className="text-action">Toutes les commandes <span>→</span></Link>
          </div>
          {recent.length === 0 ? (
            <div className="empty-state">
              <b>Aucune commande</b>
              Vos futures commandes apparaîtront ici.
            </div>
          ) : (
            recent.map((o) => {
              const firstItem = o.items?.[0]
              return (
                <Link
                  key={o.id}
                  to={`/compte/commandes/${o.number}`}
                  style={{ display: 'contents', color: 'inherit', textDecoration: 'none' }}
                >
                  <div className="order-row">
                    <div className="order-thumb">
                      {firstItem?.product_image ? (
                        <img src={firstItem.product_image} alt="" />
                      ) : (
                        <div style={{ width: '100%', height: '100%', background: '#f0f3ef', display: 'grid', placeItems: 'center', fontSize: 10, color: '#929990' }}>—</div>
                      )}
                    </div>
                    <div className="order-name">
                      <b>{firstItem?.product_name || 'Commande'}</b>
                      <small>{o.number} · {fmtDate(o.created_at)}</small>
                    </div>
                    <div className="order-price">{fmtFDJ(o.total)}</div>
                    <span className={statusClass(o.status)}>{o.status_display}</span>
                  </div>
                </Link>
              )
            })
          )}
        </section>

        {/* Livraison en cours */}
        <section className="panel delivery-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">À NE PAS MANQUER</div>
              <h2>Votre livraison</h2>
            </div>
            {nextDelivery ? (
              <span className="live-tag"><i></i>EN COURS</span>
            ) : (
              <span className="live-tag" style={{ background: '#f0f3ef', color: '#7a8a7e' }}>À JOUR</span>
            )}
          </div>
          {nextDelivery ? (
            <>
              <div className="delivery-visual">
                <div className="delivery-orbit">✦</div>
                <div className="delivery-box">▣</div>
                <div className="delivery-lines" />
              </div>
              <b className="delivery-title">Votre commande arrive bientôt</b>
              <p className="muted small">Commande <b>{nextDelivery.number}</b> · {nextDelivery.status_display}</p>
              <div className="progress-track"><span style={{ width: '68%' }} /></div>
              <div className="progress-labels">
                <span>Préparée</span>
                <b>En livraison</b>
                <span>Livrée</span>
              </div>
              <Link to={`/compte/commandes/${nextDelivery.number}`} className="btn btn-outline full">
                Suivre ma commande
              </Link>
            </>
          ) : (
            <div className="empty-state">
              <b>Aucune livraison en cours</b>
              Passez une commande pour la voir ici.
            </div>
          )}
        </section>
      </div>

      {/* Quick actions */}
      <section className="panel quick-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">ACCÈS RAPIDE</div>
            <h2>Que souhaitez-vous faire ?</h2>
          </div>
        </div>
        <div className="quick-actions">
          <Link to="/compte/profil" className="quick-action">
            <span className="quick-icon">◉</span>
            <span>
              <b>Modifier mon profil</b>
              <small>Vos informations personnelles</small>
            </span>
            <i>→</i>
          </Link>
          <Link to="/compte/adresses" className="quick-action">
            <span className="quick-icon">⌖</span>
            <span>
              <b>Mes adresses</b>
              <small>{addresses.length} adresse{addresses.length > 1 ? 's' : ''} enregistrée{addresses.length > 1 ? 's' : ''}</small>
            </span>
            <i>→</i>
          </Link>
          <Link to="/compte/mesures" className="quick-action">
            <span className="quick-icon">♧</span>
            <span>
              <b>Mes mesures</b>
              <small>Un ajustement parfait</small>
            </span>
            <i>→</i>
          </Link>
        </div>
      </section>

      <footer className="footer-note">
        <span>© 2026 Maison Modest · L'élégance en toute pudeur.</span>
        <span>Besoin d'aide ? <Link to="/compte/litiges">Contactez-nous</Link></span>
      </footer>
    </div>
  )
}
