import { useState, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { OrderDetailDrawer } from '../../components/admin/orders/OrderDetailDrawer'

interface OrderRow {
  id: number
  number: string
  status: string
  status_display: string
  currency: string
  subtotal: string
  discount_total: string
  shipping_cost: string
  total: string
  user_email: string | null
  client_name: string | null
  client_phone: string | null
  suborder_count: number
  item_count: number
  store_names: string[]
  seller_names: string[]
  payment_status: string | null
  payment_status_display: string | null
  payment_proof_id: number | null
  created_at: string
  paid_at: string | null
  shipped_at: string | null
  delivered_at: string | null
  cancelled_at: string | null
}

interface Stats {
  total: number
  by_status: Record<string, number>
  last_7d: number
  to_pickup: number
  to_process: number
}

const TABS = [
  { key: 'all',       label: 'Toutes',        statuses: null,                                    statKey: 'total' },
  { key: 'todo',      label: 'À traiter',     statuses: ['en_attente_paiement', 'preuve_envoyee'], statKey: 'to_process' },
  { key: 'pickup',    label: 'À récupérer',   statuses: ['paiement_verifie', 'en_preparation'],   statKey: 'to_pickup' },
  { key: 'shipped',   label: 'En livraison',  statuses: ['expediee'],                             statKey: 'expediee' },
  { key: 'delivered', label: 'Livrées',       statuses: ['livree'],                               statKey: 'livree' },
  { key: 'cancelled', label: 'Annulées',      statuses: ['annulee'],                              statKey: 'annulee' },
  { key: 'refunded',  label: 'Remboursées',   statuses: ['remboursee'],                           statKey: 'remboursee' },
] as const

const STATUS_STYLES: Record<string, string> = {
  en_attente_paiement: 'bg-amber-50 text-amber-800 border-amber-300',
  preuve_envoyee: 'bg-blue-50 text-blue-800 border-blue-300',
  paiement_verifie: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  en_preparation: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  expediee: 'bg-indigo-50 text-indigo-800 border-indigo-300',
  livree: 'bg-green-50 text-green-800 border-green-300',
  annulee: 'bg-red-50 text-red-700 border-red-300',
  remboursee: 'bg-orange-50 text-orange-800 border-orange-300',
}

const PAGE_SIZE = 25

function fmtFDJ(v: string | number | null | undefined): string {
  if (v === undefined || v === null || v === '') return '—'
  const n = typeof v === 'string' ? parseFloat(v) : v
  if (isNaN(n)) return '—'
  return `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} FDJ`
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })
}

function StatusBadge({ status, label }: { status: string; label: string }) {
  const cls = STATUS_STYLES[status] || 'bg-surface-alt text-ink border-line'
  return (
    <span className={`inline-block px-2 py-0.5 text-[10px] font-bold uppercase tracking-[.1em] border ${cls}`}>
      {label}
    </span>
  )
}

function KpiCard({
  label, value, sub, accent,
}: { label: string; value: number | string; sub?: string; accent?: boolean }) {
  return (
    <div className={`border p-4 ${accent ? 'border-accent bg-accent-soft' : 'border-line bg-surface'}`}>
      <div className={`text-[10px] font-bold tracking-[.18em] uppercase mb-1.5 ${accent ? 'text-accent-dark' : 'text-muted'}`}>
        {label}
      </div>
      <div className={`font-display text-[26px] leading-none ${accent ? 'text-accent-dark' : 'text-ink'}`}>
        {value}
      </div>
      {sub && (
        <div className={`text-[10px] mt-1.5 ${accent ? 'text-accent-dark' : 'text-muted'}`}>{sub}</div>
      )}
    </div>
  )
}

export function AdminOrders() {
  const qc = useQueryClient()
  const [activeTab, setActiveTab] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [storeFilter, setStoreFilter] = useState('')
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'total_desc' | 'total_asc'>('date_desc')
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())

  const { data: stats } = useQuery<Stats>({
    queryKey: ['admin-orders-stats'],
    queryFn: async () => (await api.get('/admin/orders/stats/')).data,
    refetchInterval: 60000,
  })

  const { data, isLoading, isError, error } = useQuery<OrderRow[] | { results: OrderRow[] }>({
    queryKey: ['admin-orders-list'],
    queryFn: async () => (await api.get('/admin/orders/')).data,
    refetchInterval: 30000,
  })
  const allOrders: OrderRow[] = Array.isArray(data) ? data : (data?.results || [])

  const allStores = useMemo(() => {
    const set = new Set<string>()
    allOrders.forEach(o => (o.store_names || []).forEach(n => set.add(n)))
    return Array.from(set).sort()
  }, [allOrders])

  const tab = TABS.find(t => t.key === activeTab) || TABS[0]

  const tabOrders = useMemo(() => {
    let list = allOrders
    if (tab.statuses) {
      list = list.filter(o => (tab.statuses as readonly string[]).includes(o.status))
    }
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(o =>
        o.number.toLowerCase().includes(q) ||
        (o.client_name || '').toLowerCase().includes(q) ||
        (o.user_email || '').toLowerCase().includes(q) ||
        (o.client_phone || '').toLowerCase().includes(q),
      )
    }
    if (storeFilter) {
      list = list.filter(o => (o.store_names || []).includes(storeFilter))
    }
    list = [...list]
    list.sort((a, b) => {
      if (sortBy === 'date_desc') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      if (sortBy === 'date_asc') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      if (sortBy === 'total_desc') return parseFloat(b.total) - parseFloat(a.total)
      if (sortBy === 'total_asc') return parseFloat(a.total) - parseFloat(b.total)
      return 0
    })
    return list
  }, [allOrders, tab, search, storeFilter, sortBy])

  const totalPages = Math.max(1, Math.ceil(tabOrders.length / PAGE_SIZE))
  const visibleOrders = tabOrders.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin-orders-list'] })
    qc.invalidateQueries({ queryKey: ['admin-orders-stats'] })
  }

  const exportCsv = () => {
    const rows = selectedIds.size > 0
      ? allOrders.filter(o => selectedIds.has(o.id))
      : tabOrders
    const header = ['N° commande', 'Client', 'Email', 'Boutiques', 'Articles', 'Date', 'Total (FDJ)', 'Paiement', 'Statut']
    const lines = [header.join(';')]
    for (const o of rows) {
      lines.push([
        o.number,
        (o.client_name || '').replace(/;/g, ','),
        o.user_email || '',
        (o.store_names || []).join(' | '),
        o.item_count,
        fmtDate(o.created_at),
        o.total,
        o.payment_status || '',
        o.status_display,
      ].join(';'))
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `commandes-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelectAll = () => {
    if (selectedIds.size === visibleOrders.length && visibleOrders.every(o => selectedIds.has(o.id))) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(visibleOrders.map(o => o.id)))
    }
  }

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} — {(error as any)?.response?.data?.detail || 'Endpoint introuvable'}
      </div>
    )
  }

  const byStatus = stats?.by_status || {}

  return (
    <div>
      <AdminPageHeader
        kicker="Opérations"
        title="Gestion des commandes"
        subtitle="Centralisez les commandes, préparez les collectes en boutique et suivez chaque livraison."
        action={
          <div className="flex flex-wrap gap-2">
            <button onClick={refresh} className="btn btn-outline btn-sm">
              Actualiser
            </button>
            <button onClick={exportCsv} className="btn btn-outline btn-sm">
              Exporter CSV {selectedIds.size > 0 ? `(${selectedIds.size})` : ''}
            </button>
          </div>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mb-6">
        <KpiCard label="Total" value={stats?.total ?? 0} sub={`${stats?.last_7d ?? 0} sur 7 jours`} />
        <KpiCard label="En attente paiement" value={byStatus.en_attente_paiement ?? 0} />
        <KpiCard label="Paiement vérifié" value={byStatus.paiement_verifie ?? 0} />
        <KpiCard label="En préparation" value={byStatus.en_preparation ?? 0} />
        <KpiCard label="En livraison" value={byStatus.expediee ?? 0} />
        <KpiCard label="Livrées" value={byStatus.livree ?? 0} accent />
      </div>

      {/* Onglets */}
      <div className="flex flex-wrap border-b border-line mb-5">
        {TABS.map(t => {
          const count = t.statKey === 'total'
            ? (stats?.total ?? 0)
            : t.statKey === 'to_process'
              ? (stats?.to_process ?? 0)
              : t.statKey === 'to_pickup'
                ? (stats?.to_pickup ?? 0)
                : (byStatus[t.statKey] ?? 0)
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => { setActiveTab(t.key); setPage(1); setSelectedIds(new Set()) }}
              className={`px-4 py-2.5 text-[11px] font-bold uppercase tracking-[.14em] transition-colors border-b-2 -mb-[1px] ${
                activeTab === t.key
                  ? 'border-accent text-ink'
                  : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {t.label}
              {count > 0 && (
                <span className="ml-1.5 text-[10px] opacity-70">({count})</span>
              )}
            </button>
          )
        })}
      </div>

      {/* Filtres */}
      <div className="mb-5 border border-line bg-surface p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">
              Recherche
            </label>
            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              placeholder="N° commande, client, email..."
              className="w-full border border-line bg-surface px-3 py-2 text-[12px]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">
              Boutique
            </label>
            <select
              value={storeFilter}
              onChange={(e) => { setStoreFilter(e.target.value); setPage(1) }}
              className="w-full border border-line bg-surface px-3 py-2 text-[12px]"
            >
              <option value="">Toutes les boutiques</option>
              {allStores.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">
              Trier par
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full border border-line bg-surface px-3 py-2 text-[12px]"
            >
              <option value="date_desc">Date (récent)</option>
              <option value="date_asc">Date (ancien)</option>
              <option value="total_desc">Total (élevé)</option>
              <option value="total_asc">Total (faible)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="py-10 text-muted">Chargement...</div>
      ) : visibleOrders.length === 0 ? (
        <div className="store-empty">
          <h2>Aucune commande</h2>
          <p>{search || storeFilter ? 'Essayez d\'élargir les filtres.' : 'Aucune commande pour cette catégorie.'}</p>
        </div>
      ) : (
        <>
          <div className="border border-line overflow-x-auto bg-surface">
            <table className="w-full text-[12px]">
              <thead className="bg-surface-alt border-b border-line">
                <tr>
                  <th className="p-3 w-[36px]">
                    <input
                      type="checkbox"
                      checked={visibleOrders.length > 0 && visibleOrders.every(o => selectedIds.has(o.id))}
                      onChange={toggleSelectAll}
                      className="w-4 h-4 accent-accent cursor-pointer"
                    />
                  </th>
                  <th className="text-left p-3 font-bold">N° commande</th>
                  <th className="text-left p-3 font-bold">Client</th>
                  <th className="text-left p-3 font-bold">Boutiques</th>
                  <th className="text-right p-3 font-bold">Articles</th>
                  <th className="text-left p-3 font-bold">Date</th>
                  <th className="text-right p-3 font-bold">Total</th>
                  <th className="text-left p-3 font-bold">Paiement</th>
                  <th className="text-left p-3 font-bold">Statut</th>
                  <th className="text-right p-3 font-bold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleOrders.map(o => (
                  <tr
                    key={o.id}
                    className={`border-b border-line last:border-b-0 transition-colors ${
                      selectedIds.has(o.id) ? 'bg-accent-soft/40' : 'hover:bg-surface-alt/60'
                    }`}
                  >
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(o.id)}
                        onChange={() => toggleSelect(o.id)}
                        className="w-4 h-4 accent-accent cursor-pointer"
                      />
                    </td>
                    <td className="p-3 align-top">
                      <button
                        type="button"
                        onClick={() => setSelectedId(o.id)}
                        className="font-mono text-[11px] font-bold text-ink hover:text-accent-dark text-left"
                      >
                        {o.number}
                      </button>
                    </td>
                    <td className="p-3 align-top">
                      <div className="font-medium text-ink">{o.client_name || '—'}</div>
                      <div className="text-[11px] text-muted">{o.user_email || '—'}</div>
                    </td>
                    <td className="p-3 align-top">
                      {o.store_names.length > 0 ? (
                        <>
                          <div className="text-[11px] font-bold">
                            {o.store_names.length} boutique{o.store_names.length > 1 ? 's' : ''}
                          </div>
                          <div className="text-[10px] text-muted truncate max-w-[180px]" title={o.store_names.join(' · ')}>
                            {o.store_names.slice(0, 2).join(' · ')}
                            {o.store_names.length > 2 && '…'}
                          </div>
                        </>
                      ) : (
                        <span className="text-[11px] text-muted">Plateforme</span>
                      )}
                    </td>
                    <td className="p-3 align-top text-right font-bold">{o.item_count}</td>
                    <td className="p-3 align-top text-muted">{fmtDate(o.created_at)}</td>
                    <td className="p-3 align-top text-right font-bold whitespace-nowrap">{fmtFDJ(o.total)}</td>
                    <td className="p-3 align-top">
                      {o.payment_status ? (
                        <StatusBadge
                          status={o.payment_status === 'accepte' ? 'paiement_verifie' : o.payment_status === 'refuse' ? 'annulee' : 'en_attente_paiement'}
                          label={o.payment_status_display || o.payment_status}
                        />
                      ) : (
                        <span className="text-[11px] text-muted">Aucune preuve</span>
                      )}
                    </td>
                    <td className="p-3 align-top">
                      <StatusBadge status={o.status} label={o.status_display} />
                    </td>
                    <td className="p-3 align-top text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedId(o.id)}
                        className="text-[11px] underline hover:text-accent-dark"
                      >
                        Voir détails →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 mt-4 text-[12px] text-muted">
              <div>
                {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, tabOrders.length)} sur {tabOrders.length}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="btn btn-outline btn-sm disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  ← Précédent
                </button>
                <span className="px-3 py-1.5 border border-line bg-surface">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="btn btn-outline btn-sm disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  Suivant →
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Drawer de détail */}
      <OrderDetailDrawer
        orderId={selectedId}
        onClose={() => setSelectedId(null)}
        onRefreshList={refresh}
      />
    </div>
  )
}
