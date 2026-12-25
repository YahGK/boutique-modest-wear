import { useState, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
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

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  en_attente_paiement: { label: 'Attente paiement', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  preuve_envoyee:      { label: 'Preuve à vérifier', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  paiement_verifie:    { label: 'Payée', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  en_preparation:      { label: 'En préparation', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  expediee:            { label: 'En livraison', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  livree:              { label: 'Livrée', cls: 'bg-green-50 text-green-700 border-green-200' },
  annulee:             { label: 'Annulée', cls: 'bg-red-50 text-red-600 border-red-200' },
  remboursee:          { label: 'Remboursée', cls: 'bg-orange-50 text-orange-700 border-orange-200' },
}

function actionNeeded(order: OrderRow): string | null {
  if (order.status === 'preuve_envoyee') return 'Vérifier la preuve'
  if (order.status === 'paiement_verifie') return 'Passer en préparation'
  if (order.status === 'en_preparation') return 'Expédier'
  if (order.status === 'expediee') return 'Confirmer la livraison'
  return null
}

const STATUS_TABS = [
  { key: 'all', label: 'Toutes' },
  { key: 'needs_action', label: 'À traiter' },
  { key: 'en_attente_paiement', label: 'Attente' },
  { key: 'preuve_envoyee', label: 'Preuve' },
  { key: 'paiement_verifie', label: 'Payée' },
  { key: 'livree', label: 'Livrée' },
]

export function ClientDossier() {
  const { id } = useParams<{ id: string }>()
  const userId = Number(id)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [priceMin, setPriceMin] = useState('')
  const [priceMax, setPriceMax] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [openOrderId, setOpenOrderId] = useState<number | null>(null)

  const queryParams = {
    search: search.trim() || undefined,
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
    price_min: priceMin || undefined,
    price_max: priceMax || undefined,
  }

  const { data, isLoading, isError, refetch } = useQuery<DossierResponse>({
    queryKey: ['admin-customer-dossier', userId, queryParams],
    queryFn: async () => (await api.get(`/admin/orders/customer/${userId}/dossier/`, { params: queryParams })).data,
    enabled: Number.isFinite(userId),
  })

  const counts = useMemo(() => {
    if (!data) return {} as Record<string, number>
    const c: Record<string, number> = { all: data.orders.length, needs_action: 0 }
    for (const o of data.orders) {
      c[o.status] = (c[o.status] || 0) + 1
      if (actionNeeded(o)) c.needs_action += 1
    }
    return c
  }, [data])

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
    return data.orders.filter(o => {
      if (statusFilter === 'all') return true
      if (statusFilter === 'needs_action') return actionNeeded(o) !== null
      return o.status === statusFilter
    })
  }, [data, statusFilter])

  const activeFilterCount =
    (search.trim() ? 1 : 0) + (dateFrom ? 1 : 0) + (dateTo ? 1 : 0) + (priceMin ? 1 : 0) + (priceMax ? 1 : 0)

  const resetFilters = () => {
    setSearch(''); setDateFrom(''); setDateTo(''); setPriceMin(''); setPriceMax(''); setStatusFilter('all')
  }

  if (isError) {
    return (
      <div className="border border-red-200 bg-red-50 text-red-700 p-4 text-[13px] rounded-xl">
        Impossible de charger le dossier client.
      </div>
    )
  }

  return (
    <div>
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-[11px] text-muted mb-3">
        <Link to="/admin" className="hover:text-ink">Administration</Link>
        <span className="opacity-40">/</span>
        <Link to="/admin/utilisateurs" className="hover:text-ink">Clients</Link>
        <span className="opacity-40">/</span>
        <span className="text-ink truncate">{data?.user.full_name || 'Dossier'}</span>
      </nav>

      <AdminPageHeader
        kicker="Dossier client"
        title={data ? data.user.full_name : 'Dossier client'}
        subtitle="Commandes, paiements et réclamations"
        action={<Link to="/admin/utilisateurs" className="btn btn-outline btn-sm">← Retour</Link>}
      />

      {isLoading || !data ? (
        <div className="py-12 text-center text-muted text-[13px]">Chargement…</div>
      ) : (
        <>
          {/* Carte client — compacte */}
          <div className="bg-white border border-line rounded-xl p-5 mb-4">
            <div className="flex flex-col md:flex-row md:items-center gap-4">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="w-12 h-12 flex-shrink-0 bg-ink text-paper grid place-items-center font-display text-[16px] rounded-lg">
                  {initials(data.user.full_name || data.user.email)}
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-ink truncate">{data.user.full_name}</div>
                  <div className="text-[12px] text-muted truncate">
                    {data.user.email}{data.user.phone && <> · {data.user.phone}</>}
                  </div>
                </div>
              </div>
              <div className="md:text-right flex-shrink-0">
                <div className="text-[10px] font-bold uppercase tracking-[.14em] text-muted">Total dépensé</div>
                <div className="font-display text-[22px] leading-none text-accent-dark">{fmtFDJ(data.stats.total_spent)}</div>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-line flex flex-wrap gap-x-6 gap-y-2 text-[12px]">
              <div><span className="text-muted">Commandes</span> <strong className="text-ink ml-1">{data.stats.total_orders}</strong></div>
              <div><span className="text-muted">Livrées</span> <strong className="text-green-700 ml-1">{data.stats.delivered_count}</strong></div>
              <div><span className="text-muted">À traiter</span> <strong className={`${(counts.needs_action || 0) > 0 ? 'text-amber-700' : 'text-ink'} ml-1`}>{counts.needs_action || 0}</strong></div>
              <div><span className="text-muted">Réclamations</span> <strong className={`${data.stats.disputes_count > 0 ? 'text-red-600' : 'text-ink'} ml-1`}>{data.stats.disputes_count}</strong></div>
            </div>
          </div>

          {/* Filtres sticky */}
          <div className="sticky top-0 z-20 -mx-2 px-2 py-2 bg-paper">
            <div className="bg-white border border-line rounded-xl overflow-hidden">
              <div className="flex border-b border-line overflow-x-auto">
                {STATUS_TABS.map(t => {
                  const count = counts[t.key] || 0
                  const active = statusFilter === t.key
                  const disabled = count === 0 && t.key !== 'all'
                  return (
                    <button
                      key={t.key}
                      onClick={() => setStatusFilter(t.key)}
                      disabled={disabled}
                      className={`flex-shrink-0 px-4 py-2.5 text-[11px] font-bold uppercase tracking-[.1em] border-b-2 -mb-[1px] transition-colors whitespace-nowrap ${
                        active ? 'border-accent text-ink bg-paper' : 'border-transparent text-muted hover:text-ink'
                      } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                    >
                      {t.label}
                      {count > 0 && <span className="ml-1.5 opacity-70">({count})</span>}
                    </button>
                  )
                })}
              </div>
              <div className="p-3 flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[220px]">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted text-[13px]">🔍</span>
                  <input
                    type="search"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Rechercher n° commande, nom, email..."
                    className="w-full border border-line bg-paper rounded-lg pl-9 pr-3 py-2 text-[13px] focus:outline-none focus:border-ink"
                  />
                </div>
                <button
                  onClick={() => setShowAdvanced(!showAdvanced)}
                  className="rounded-lg border border-line bg-paper px-3 py-2 text-[11px] font-bold uppercase tracking-[.12em] hover:border-ink transition-colors whitespace-nowrap"
                >
                  Filtres {activeFilterCount > 0 && <span className="text-accent-dark">({activeFilterCount})</span>} {showAdvanced ? '▲' : '▼'}
                </button>
                {activeFilterCount > 0 && (
                  <button
                    onClick={resetFilters}
                    className="rounded-lg border border-line bg-paper px-3 py-2 text-[11px] font-bold uppercase tracking-[.12em] hover:border-ink transition-colors whitespace-nowrap"
                  >
                    Réinitialiser
                  </button>
                )}
              </div>
              {showAdvanced && (
                <div className="p-3 border-t border-line grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-[.12em] text-muted mb-1">Du</label>
                    <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
                      className="w-full border border-line bg-paper rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-ink" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-[.12em] text-muted mb-1">Au</label>
                    <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
                      className="w-full border border-line bg-paper rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-ink" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-[.12em] text-muted mb-1">Prix min</label>
                    <input type="number" value={priceMin} onChange={e => setPriceMin(e.target.value)} placeholder="0"
                      className="w-full border border-line bg-paper rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-ink" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-[.12em] text-muted mb-1">Prix max</label>
                    <input type="number" value={priceMax} onChange={e => setPriceMax(e.target.value)} placeholder="∞"
                      className="w-full border border-line bg-paper rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-ink" />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Liste des commandes — cartes cliquables */}
          <div className="mt-3">
            <div className="flex items-center justify-between mb-3">
              <div className="text-[12px] text-muted">
                <strong className="text-ink text-[15px]">{filtered.length}</strong> commande{filtered.length > 1 ? 's' : ''}
              </div>
              <div className="text-[11px] text-muted hidden md:block">
                Cliquez sur une commande pour ouvrir les détails
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="bg-white border border-dashed border-line rounded-xl p-10 text-center">
                <div className="font-display text-[16px] mb-1">Aucune commande</div>
                <div className="text-[12px] text-muted">Aucune commande ne correspond à ces filtres.</div>
              </div>
            ) : (
              <div className="space-y-2">
                {filtered.map(o => {
                  const action = actionNeeded(o)
                  const disputeCount = disputesByOrder.get(o.id) || 0
                  const itemCount = o.suborders.reduce((s, sub) => s + sub.items.reduce((s2, it) => s2 + it.quantity, 0), 0)
                  const s = STATUS_BADGES[o.status] || { label: o.status_display, cls: 'bg-slate-50 text-slate-600 border-slate-200' }

                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setOpenOrderId(o.id)}
                      className={`w-full text-left bg-white border rounded-xl p-4 hover:border-ink hover:shadow-sm transition-all ${action ? 'border-amber-200' : 'border-line'}`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                          <span className="font-mono text-[13px] font-bold text-ink whitespace-nowrap">{o.number}</span>
                          <span className={`inline-block px-2 py-0.5 text-[10px] font-bold uppercase tracking-[.06em] border rounded-full ${s.cls}`}>
                            {s.label}
                          </span>
                          {o.archived_at && (
                            <span className="inline-block px-2 py-0.5 text-[10px] font-bold uppercase border border-accent bg-accent-soft text-accent-dark rounded-full">
                              Archivée
                            </span>
                          )}
                          {disputeCount > 0 && (
                            <span className="inline-block px-2 py-0.5 text-[10px] font-bold uppercase border border-red-200 bg-red-50 text-red-700 rounded-full">
                              ⚠️ {disputeCount} réclamation{disputeCount > 1 ? 's' : ''}
                            </span>
                          )}
                          {action && (
                            <span className="inline-block px-2 py-0.5 text-[10px] font-bold uppercase border border-amber-300 bg-amber-50 text-amber-800 rounded-full">
                              {action}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0">
                          <span className="font-display text-[18px] font-medium text-ink whitespace-nowrap">{fmtFDJ(o.total)}</span>
                          <span className="text-muted text-[16px] leading-none">→</span>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-muted">
                        <span>{fmtDate(o.created_at)}</span>
                        <span className="opacity-40">·</span>
                        <span>{itemCount} produit{itemCount > 1 ? 's' : ''}</span>
                        {o.store_names.length > 0 && (
                          <>
                            <span className="opacity-40">·</span>
                            <span>
                              {o.store_names.slice(0, 2).join(', ')}
                              {o.store_names.length > 2 ? ` +${o.store_names.length - 2}` : ''}
                            </span>
                          </>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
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
