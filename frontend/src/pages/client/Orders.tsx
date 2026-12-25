import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'

interface OrderItem { product_name: string; product_image?: string | null; quantity: number }
interface OrderRow {
  id: number
  number: string
  status: string
  status_display: string
  total: string
  created_at: string | null
  items?: OrderItem[]
}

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
function bucket(status: string): 'processing' | 'delivered' | 'other' {
  if (status === 'livree') return 'delivered'
  if (['paiement_verifie', 'en_preparation', 'expediee'].includes(status)) return 'processing'
  return 'other'
}
function statusClass(s: string): string {
  if (s === 'livree') return 'status status-delivered'
  if (['paiement_verifie', 'en_preparation', 'expediee'].includes(s)) return 'status status-shipping'
  return 'status status-pending'
}

export function ClientOrders() {
  const [filter, setFilter] = useState<'all' | 'processing' | 'delivered'>('all')
  const [query, setQuery] = useState('')

  const { data: orders = [], isLoading } = useQuery<OrderRow[]>({
    queryKey: ['client-orders'],
    queryFn: async () => (await api.get('/orders/')).data,
  })
  const ordersArr = Array.isArray(orders) ? orders : []

  const counts = useMemo(() => ({
    all: ordersArr.length,
    processing: ordersArr.filter((o) => bucket(o.status) === 'processing').length,
    delivered: ordersArr.filter((o) => bucket(o.status) === 'delivered').length,
  }), [ordersArr])

  const filtered = useMemo(() => {
    return ordersArr.filter((o) => {
      if (filter !== 'all' && bucket(o.status) !== filter) return false
      if (query.trim()) {
        const q = query.toLowerCase()
        const hay = `${o.number} ${(o.items || []).map((i) => i.product_name).join(' ')}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [ordersArr, filter, query])

  if (isLoading) {
    return <div className="page-view active"><div className="panel empty-state"><b>Chargement…</b></div></div>
  }

  return (
    <div className="page-view active">
      <div className="page-heading">
        <div>
          <div className="eyebrow">VOTRE HISTORIQUE</div>
          <h1>Mes commandes</h1>
          <p className="muted">Retrouvez et suivez tous vos achats.</p>
        </div>
        <Link to="/boutique" className="btn btn-dark">Continuer mes achats ↗</Link>
      </div>

      <div className="filter-row">
        <div className="filter-tabs">
          <button className={filter === 'all' ? 'selected' : ''} onClick={() => setFilter('all')}>
            Toutes <span>{counts.all}</span>
          </button>
          <button className={filter === 'processing' ? 'selected' : ''} onClick={() => setFilter('processing')}>
            En cours <span>{counts.processing}</span>
          </button>
          <button className={filter === 'delivered' ? 'selected' : ''} onClick={() => setFilter('delivered')}>
            Livrées <span>{counts.delivered}</span>
          </button>
        </div>
        <label className="search-field">
          <span>⌕</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une commande…"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <b>Aucune commande trouvée</b>
          Essayez de modifier votre recherche ou votre filtre.
        </div>
      ) : (
        <div className="orders-list">
          {filtered.map((o) => {
            const firstItem = o.items?.[0]
            const totalQty = (o.items || []).reduce((s, it) => s + it.quantity, 0)
            return (
              <article key={o.id} className="order-card">
                <div className="order-card-head">
                  <div className="order-ref">
                    <b>{o.number}</b>
                    <small>Passée le {fmtDate(o.created_at)}</small>
                  </div>
                  <span className={statusClass(o.status)}>{o.status_display}</span>
                </div>
                <div className="order-card-content">
                  <div className="order-thumb">
                    {firstItem?.product_image ? (
                      <img src={firstItem.product_image} alt="" />
                    ) : (
                      <div style={{ width: '100%', height: '100%', background: '#f0f3ef', display: 'grid', placeItems: 'center', fontSize: 10, color: '#929990' }}>—</div>
                    )}
                  </div>
                  <div>
                    <h3>{firstItem?.product_name || 'Commande'}</h3>
                    <p>Quantité : {totalQty} · Maison Modest</p>
                  </div>
                  <div>
                    <small className="muted">Montant total</small>
                    <h3>{fmtFDJ(o.total)}</h3>
                  </div>
                </div>
                <div className="order-card-foot">
                  <small>Livraison : {o.status === 'livree' ? 'effectuée' : 'en cours'}</small>
                  <Link to={`/compte/commandes/${o.number}`} style={{ color: '#4f7e5d', fontWeight: 700, fontSize: 9 }}>
                    Voir le détail →
                  </Link>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
