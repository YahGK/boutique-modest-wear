import { useState, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { OrderDetailDrawer } from '../../components/admin/orders/OrderDetailDrawer'

interface UserInfo { id: number; email: string; full_name: string; phone: string; date_joined: string | null; is_active: boolean }
interface Stats { total_orders: number; total_spent: string; delivered_count: number; pending_payment_count: number; archived_count: number; disputes_count: number }
interface OrderItemRow { id: number; product_name: string; product_image: string | null; variant_label: string; quantity: number; unit_price: string; line_total: string; measurements_text: string }
interface SubOrderRow { id: number; number: string; shop_name: string; seller_name: string; status: string; status_display: string; subtotal: string; total: string; items: OrderItemRow[] }
interface ProofRow { id: number; status: string; status_display: string; rejection_reason: string; uploaded_at: string | null; file_url: string }
interface OrderRow { id: number; number: string; status: string; status_display: string; total: string; created_at: string | null; archived_at: string | null; store_names: string[]; suborders: SubOrderRow[]; proofs: ProofRow[] }
interface DisputeRow { id: number; order_id: number | null; order_number: string | null; type: string; type_display: string; status: string; status_display: string; subject: string; description: string; resolution: string; resolution_note: string; refund_amount: string | null; created_at: string | null }
interface DossierResponse { user: UserInfo; stats: Stats; orders: OrderRow[]; payments: any[]; disputes: DisputeRow[] }

function fmtFDJ(v: string | number | null | undefined): string {
  if (v === undefined || v === null || v === '') return '—'
  const n = typeof v === 'string' ? parseFloat(v) : v
  if (isNaN(n)) return '—'
  return `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} FDJ`
}
function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso); if (isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })
}
function initials(name: string): string {
  const p = name.trim().split(/\s+/).filter(Boolean)
  if (p.length === 0) return '?'
  if (p.length === 1) return p[0].slice(0, 2).toUpperCase()
  return (p[0][0] + p[p.length - 1][0]).toUpperCase()
}

const PILL: Record<string, { label: string; bg: string; fg: string }> = {
  en_attente_paiement: { label: 'En attente', bg: '#fff3df', fg: '#a96919' },
  preuve_envoyee:      { label: 'Preuve à vérifier', bg: '#eaf1f8', fg: '#3e668d' },
  paiement_verifie:    { label: 'Payé', bg: '#e8f4ec', fg: '#23734d' },
  en_preparation:      { label: 'En préparation', bg: '#e8f4ec', fg: '#23734d' },
  expediee:            { label: 'En livraison', bg: '#eaf1f8', fg: '#3e668d' },
  livree:              { label: 'Livrée', bg: '#e8f4ec', fg: '#23734d' },
  annulee:             { label: 'Annulée', bg: '#faeaea', fg: '#a74646' },
  remboursee:          { label: 'Remboursée', bg: '#fff3df', fg: '#a96919' },
}

function Pill({ status, label }: { status: string; label?: string }) {
  const cfg = PILL[status] || { label: label || status, bg: '#eff0ed', fg: '#657067' }
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-[.05em] whitespace-nowrap"
      style={{ backgroundColor: cfg.bg, color: cfg.fg }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: cfg.fg }} />
      {label || cfg.label}
    </span>
  )
}

function actionNeeded(o: OrderRow): string | null {
  if (o.status === 'preuve_envoyee') return 'Vérifier la preuve'
  if (o.status === 'paiement_verifie') return 'Passer en préparation'
  if (o.status === 'en_preparation') return 'Expédier'
  if (o.status === 'expediee') return 'Confirmer la livraison'
  return null
}

const TABS = [
  { key: 'all', label: 'Toutes' },
  { key: 'needs_action', label: 'À traiter' },
  { key: 'pending', label: 'Attente' },
  { key: 'refused', label: 'Refusées' },
  { key: 'paid', label: 'Payées' },
  { key: 'livree', label: 'Livrées' },
  { key: 'archived', label: 'Archivées' },
]

function matchTab(o: OrderRow, key: string): boolean {
  if (key === 'all') return true
  if (key === 'needs_action') return actionNeeded(o) !== null
  if (key === 'pending') return o.status === 'en_attente_paiement' || o.status === 'preuve_envoyee'
  if (key === 'refused') return o.status === 'annulee' || o.status === 'remboursee'
  if (key === 'paid') return ['paiement_verifie', 'en_preparation', 'expediee', 'livree'].includes(o.status)
  if (key === 'livree') return o.status === 'livree'
  if (key === 'archived') return o.archived_at !== null
  return false
}

function KpiCard({ label, value, foot }: { label: string; value: number | string; foot: string }) {
  return (
    <div className="relative overflow-hidden bg-white border border-line rounded-lg p-4">
      <div className="absolute -right-[18px] -top-[22px] w-[70px] h-[70px] rounded-full" style={{ backgroundColor: '#f6f0e4' }} />
      <div className="relative">
        <div className="text-[10px] text-muted">{label}</div>
        <div className="font-display text-[26px] leading-none font-medium mt-2">{value}</div>
        <div className="text-[9px] text-muted mt-1">{foot}</div>
      </div>
    </div>
  )
}

export function ClientDossier() {
  const { id } = useParams<{ id: string }>()
  const userId = Number(id)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortBy, setSortBy] = useState<'recent' | 'old' | 'high'>('recent')
  const [openOrderId, setOpenOrderId] = useState<number | null>(null)

  const { data, isLoading, isError, refetch } = useQuery<DossierResponse>({
    queryKey: ['admin-customer-dossier', userId],
    queryFn: async () => (await api.get(`/admin/orders/customer/${userId}/dossier/`)).data,
    enabled: Number.isFinite(userId),
  })

  const counts = useMemo(() => {
    if (!data) return {} as Record<string, number>
    const c: Record<string, number> = {}
    for (const t of TABS) c[t.key] = data.orders.filter(o => matchTab(o, t.key)).length
    return c
  }, [data])

  const kpi = useMemo(() => {
    if (!data) return { total: 0, paid: 0, progress: 0, delivered: 0 }
    const paid = data.orders.filter(o => ['paiement_verifie', 'en_preparation', 'expediee', 'livree'].includes(o.status)).length
    const delivered = data.orders.filter(o => o.status === 'livree').length
    const progress = data.orders.filter(o => ['paiement_verifie', 'en_preparation', 'expediee'].includes(o.status)).length
    return { total: data.orders.length, paid, progress, delivered }
  }, [data])

  const needsActionCount = useMemo(
    () => (data?.orders || []).filter(o => actionNeeded(o) !== null).length,
    [data],
  )

  const disputesByOrder = useMemo(() => {
    const map = new Map<number, number>()
    for (const d of (data?.disputes || [])) {
      if (!d.order_id) continue
      map.set(d.order_id, (map.get(d.order_id) || 0) + 1)
    }
    return map
  }, [data])

  const filtered = useMemo(() => {
    if (!data) return []
    let arr = data.orders.filter(o => {
      if (!matchTab(o, statusFilter)) return false
      if (search.trim()) {
        const q = search.toLowerCase()
        const hay = [
          o.number,
          ...(o.store_names || []),
          ...o.suborders.flatMap(s => s.items.map(it => it.product_name)),
        ].join(' ').toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    if (sortBy === 'old') arr = [...arr].reverse()
    if (sortBy === 'high') arr = [...arr].sort((a, b) => parseFloat(b.total) - parseFloat(a.total))
    return arr
  }, [data, statusFilter, search, sortBy])

  if (isError) {
    return (
      <div className="border border-red-200 bg-red-50 text-red-700 p-4 text-[13px] rounded-lg">
        Impossible de charger le dossier client.
      </div>
    )
  }

  return (
    <div>
      {/* Topbar décoratif */}
      <div className="h-[4px] rounded-full mb-5" style={{ background: 'linear-gradient(90deg, #183d30 0%, #b9985d 50%, #183d30 100%)' }} />

      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-[11px] tracking-[.04em] text-muted mb-4">
        <Link to="/admin" className="hover:text-ink">ADMINISTRATION</Link>
        <span className="opacity-40">/</span>
        <Link to="/admin/utilisateurs" className="hover:text-ink">CLIENTS</Link>
        <span className="opacity-40">/</span>
        <span className="font-bold" style={{ color: '#183d30' }}>DOSSIER CLIENT</span>
      </nav>

      {/* Page header */}
      <div className="flex flex-wrap justify-between items-end gap-4 mb-6">
        <div>
          <div className="text-[10px] font-bold tracking-[.22em] uppercase mb-2" style={{ color: '#b9985d' }}>
            Espace client · Vue détaillée
          </div>
          <h1 className="font-display text-[32px] md:text-[42px] leading-[1.05] tracking-[-.02em] text-ink">
            {data ? data.user.full_name : 'Dossier client'}
          </h1>
          <p className="text-[12px] text-muted mt-2">
            Consultez les commandes, paiements et réclamations de ce client.
          </p>
        </div>
        <Link
          to="/admin/utilisateurs"
          className="inline-flex items-center gap-2 bg-white border border-line px-4 py-2.5 rounded text-[10px] font-bold tracking-[.14em] uppercase hover:border-ink transition-colors"
          style={{ color: '#183d30' }}
        >
          ← &nbsp;Retour aux clients
        </Link>
      </div>

      {isLoading || !data ? (
        <div className="py-12 text-center text-muted text-[13px]">Chargement…</div>
      ) : (
        <>
          {/* Carte profil */}
          <section className="bg-white border border-line rounded-lg p-5 mb-5" style={{ boxShadow: '0 4px 16px rgba(30,50,38,.025)' }}>
            <div className="flex flex-wrap items-center gap-4">
              <div
                className="w-12 h-12 rounded-lg grid place-items-center flex-shrink-0 font-display text-[18px] font-semibold"
                style={{ backgroundColor: '#183d30', color: '#e8d4a8' }}
              >
                {initials(data.user.full_name || data.user.email)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-[22px] leading-tight font-medium">{data.user.full_name}</div>
                <div className="text-[11px] text-muted mt-1 truncate">
                  {data.user.email}
                  {data.user.phone && <> · {data.user.phone}</>}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-bold tracking-[.14em] uppercase text-muted">Total dépensé</div>
                <div className="font-display text-[25px] leading-none font-medium mt-1" style={{ color: '#183d30' }}>
                  {fmtFDJ(data.stats.total_spent)}
                </div>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-line flex flex-wrap gap-x-6 gap-y-2 text-[11px] text-muted">
              <div>Commandes <strong className="text-[13px] font-bold ml-1 text-ink">{data.stats.total_orders}</strong></div>
              <div>Livrées <strong className="text-[13px] font-bold ml-1" style={{ color: '#23734d' }}>{kpi.delivered}</strong></div>
              <div>À traiter <strong className="text-[13px] font-bold ml-1" style={{ color: '#a96919' }}>{needsActionCount}</strong></div>
              <div>
                Réclamations{' '}
                <strong
                  className="text-[13px] font-bold ml-1"
                  style={{ color: data.stats.disputes_count > 0 ? '#a74646' : undefined }}
                >
                  {data.stats.disputes_count}
                </strong>
              </div>
              <div>
                Compte{' '}
                <strong
                  className="text-[13px] font-bold ml-1"
                  style={{ color: data.user.is_active ? '#23734d' : '#a74646' }}
                >
                  {data.user.is_active ? 'Actif' : 'Inactif'}
                </strong>
              </div>
            </div>
          </section>

          {/* KPI grid */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            <KpiCard label="Toutes les commandes" value={kpi.total} foot="Depuis l'inscription" />
            <KpiCard label="Paiements vérifiés" value={kpi.paid} foot="Preuves acceptées" />
            <KpiCard label="En cours de traitement" value={kpi.progress} foot="Préparation ou livraison" />
            <KpiCard label="Commandes livrées" value={kpi.delivered} foot="Remise client confirmée" />
          </section>

          {/* Toolbar */}
          <section className="bg-white border border-line rounded-lg p-4 mb-4">
            <div className="flex gap-1 overflow-x-auto border-b border-line pb-3 mb-3">
              {TABS.map(t => {
                const count = counts[t.key] || 0
                const active = statusFilter === t.key
                return (
                  <button
                    key={t.key}
                    onClick={() => setStatusFilter(t.key)}
                    className="px-3 py-2 text-[10px] font-medium whitespace-nowrap rounded transition-colors uppercase tracking-[.06em]"
                    style={active ? { backgroundColor: '#183d30', color: '#ffffff' } : { color: '#778078' }}
                  >
                    {t.label}
                    {count > 0 && <span className="ml-1.5 opacity-75">{count}</span>}
                  </button>
                )
              })}
            </div>
            <div className="flex gap-3 flex-wrap">
              <div className="flex-1 min-w-[200px] relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted text-[16px] leading-none">⌕</span>
                <input
                  type="search"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Rechercher par n° commande, nom, boutique..."
                  className="w-full h-[39px] border border-line rounded px-3 pl-9 text-[11px] focus:outline-none focus:border-ink"
                />
              </div>
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value as any)}
                className="h-[39px] border border-line rounded px-3 text-[10px] focus:outline-none focus:border-ink bg-white"
              >
                <option value="recent">Plus récentes</option>
                <option value="old">Plus anciennes</option>
                <option value="high">Montant décroissant</option>
              </select>
            </div>
          </section>

          {/* List header */}
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="text-[12px] font-bold text-ink">
              {filtered.length} commande{filtered.length > 1 ? 's' : ''}
            </div>
            <div className="text-[10px] text-muted hidden md:block">
              Sélectionnez une commande pour afficher tous ses détails →
            </div>
          </div>

          {/* Orders */}
          {filtered.length === 0 ? (
            <div className="bg-white border border-line rounded-lg p-10 text-center text-[12px] text-muted">
              Aucune commande ne correspond à votre recherche.
            </div>
          ) : (
            <div className="grid gap-2.5">
              {filtered.map(o => {
                const disputeCount = disputesByOrder.get(o.id) || 0
                const itemCount = o.suborders.reduce((s, sub) => s + sub.items.reduce((s2, it) => s2 + it.quantity, 0), 0)
                const action = actionNeeded(o)
                return (
                  <article
                    key={o.id}
                    onClick={() => setOpenOrderId(o.id)}
                    className="bg-white border border-line rounded-lg p-4 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-3 items-center cursor-pointer transition-all duration-150 hover:border-[#c9b17e] hover:-translate-y-[1px] hover:shadow-[0_7px_20px_rgba(34,55,41,.06)]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-bold tracking-[.02em] text-ink">{o.number}</span>
                        <Pill status={o.status} />
                        {o.archived_at && (
                          <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-[.05em]" style={{ backgroundColor: '#f6f0e4', color: '#a96919' }}>
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#a96919' }} />
                            Archivée
                          </span>
                        )}
                        {disputeCount > 0 && (
                          <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-[.05em]" style={{ backgroundColor: '#faeaea', color: '#a74646' }}>
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#a74646' }} />
                            ⚠️ {disputeCount} réclamation{disputeCount > 1 ? 's' : ''}
                          </span>
                        )}
                        {action && (
                          <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-[.05em]" style={{ backgroundColor: '#fff3df', color: '#a96919' }}>
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#a96919' }} />
                            {action}
                          </span>
                        )}
                      </div>
                      <div className="flex gap-x-4 gap-y-1 flex-wrap text-[10px] text-muted mt-2">
                        <span>{fmtDate(o.created_at)}</span>
                        <span>{itemCount} produit{itemCount > 1 ? 's' : ''}</span>
                        {o.store_names.length > 0 && (
                          <span>
                            {o.store_names.slice(0, 2).join(', ')}
                            {o.store_names.length > 2 ? ` +${o.store_names.length - 2}` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-4">
                      <div className="font-display text-[17px] font-medium whitespace-nowrap text-ink">
                        {fmtFDJ(o.total)}
                      </div>
                      <span className="text-[19px] text-muted">→</span>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </>
      )}

      <OrderDetailDrawer
        orderId={openOrderId}
        onClose={() => setOpenOrderId(null)}
        onRefreshList={() => refetch()}
      />
    </div>
  )
}
