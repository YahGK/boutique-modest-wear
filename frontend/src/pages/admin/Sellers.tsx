import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient, useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { AdminModal } from '../../components/admin/AdminModal'
import { AdminFormField, inputCls, textareaCls } from '../../components/admin/AdminFormField'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

// ─── Types ──────────────────────────────────────────────
interface Seller {
  id: number
  user: number
  user_email?: string
  commercial_name: string
  manager_name?: string
  email?: string
  phone?: string
  country?: string
  city?: string
  address?: string
  description?: string
  status: string
  suspended_at?: string | null
  suspension_reason?: string
  store_slug?: string | null
  products_count?: number
  reviews_count?: number
  reviews_avg?: number | null
  created_at?: string
}

interface Stats {
  total: number
  active: number
  suspended: number
  pending: number
  products_published: number
  reviews_avg_global: number | null
}

interface ReviewItem {
  id: number
  rating: number
  comment: string
  user_email?: string | null
  product_name?: string | null
  product_id?: number | null
  created_at: string
}

const TABS = [
  { key: 'all', label: 'Tous' },
  { key: 'active', label: 'Actifs' },
  { key: 'suspended', label: 'Suspendus' },
]

function fmtDate(d?: string | null): string {
  if (!d) return '-'
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })
}

function Stars({ value, size = 12 }: { value: number; size?: number }) {
  const full = Math.floor(value)
  const half = value - full >= 0.5
  return (
    <span className="inline-flex items-center gap-0.5 text-accent" style={{ fontSize: size }}>
      {[0, 1, 2, 3, 4].map(i => {
        if (i < full) return <span key={i}>★</span>
        if (i === full && half) return <span key={i}>⯨</span>
        return <span key={i} className="text-line-dark">★</span>
      })}
    </span>
  )
}

// ─── Main ───────────────────────────────────────────────
export function AdminSellers() {
  const qc = useQueryClient()
  const [tab, setTab] = useState('all')
  const [search, setSearch] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [minProducts, setMinProducts] = useState('')
  const [minReviews, setMinReviews] = useState('')
  const [minAvg, setMinAvg] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const [suspendTarget, setSuspendTarget] = useState<Seller | null>(null)
  const [suspendReason, setSuspendReason] = useState('')
  const [viewTarget, setViewTarget] = useState<Seller | null>(null)
  const [reviewsTarget, setReviewsTarget] = useState<Seller | null>(null)
  const [reviewsRatingFilter, setReviewsRatingFilter] = useState<string>('')
  const [working, setWorking] = useState<number | null>(null)

  const { data, isLoading, isError, error } = useAdminList<Seller>('/admin/sellers/list/')
  const sellers = unwrapList<Seller>(data)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  // Stats
  const { data: stats } = useQuery<Stats>({
    queryKey: ['admin-seller-stats'],
    queryFn: async () => {
      const { data } = await api.get('/admin/sellers/stats/')
      return data
    },
  })

  // Reviews per seller (only when modal open)
  const { data: reviewsData, isLoading: reviewsLoading } = useQuery<ReviewItem[]>({
    queryKey: ['admin-seller-reviews', reviewsTarget?.id, reviewsRatingFilter],
    queryFn: async () => {
      const params: any = {}
      if (reviewsRatingFilter) params.rating = reviewsRatingFilter
      const { data } = await api.get(`/admin/sellers/list/${reviewsTarget!.id}/reviews/`, { params })
      return data
    },
    enabled: !!reviewsTarget,
  })
  const reviews: ReviewItem[] = reviewsData || []

  // Filtrage
  const filtered = useMemo(() => {
    let list = sellers

    if (tab !== 'all') list = list.filter(s => s.status === tab)

    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(s =>
        s.commercial_name.toLowerCase().includes(q) ||
        (s.manager_name || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q) ||
        (s.user_email || '').toLowerCase().includes(q) ||
        (s.store_slug || '').toLowerCase().includes(q) ||
        String(s.id) === q
      )
    }

    if (minProducts && !isNaN(parseInt(minProducts))) {
      const min = parseInt(minProducts)
      list = list.filter(s => (s.products_count || 0) >= min)
    }
    if (minReviews && !isNaN(parseInt(minReviews))) {
      const min = parseInt(minReviews)
      list = list.filter(s => (s.reviews_count || 0) >= min)
    }
    if (minAvg && !isNaN(parseFloat(minAvg))) {
      const min = parseFloat(minAvg)
      list = list.filter(s => (s.reviews_avg || 0) >= min)
    }
    if (dateFrom) {
      const d = new Date(dateFrom); d.setHours(0, 0, 0, 0)
      list = list.filter(s => s.created_at && new Date(s.created_at) >= d)
    }
    if (dateTo) {
      const d = new Date(dateTo); d.setHours(23, 59, 59, 999)
      list = list.filter(s => s.created_at && new Date(s.created_at) <= d)
    }

    return list
  }, [sellers, tab, search, minProducts, minReviews, minAvg, dateFrom, dateTo])

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: sellers.length, active: 0, suspended: 0 }
    sellers.forEach(s => { map[s.status] = (map[s.status] || 0) + 1 })
    return map
  }, [sellers])

  const filtersActive = !!(search || minProducts || minReviews || minAvg || dateFrom || dateTo)

  const resetFilters = () => {
    setSearch('')
    setMinProducts('')
    setMinReviews('')
    setMinAvg('')
    setDateFrom('')
    setDateTo('')
  }

  const doSuspend = async () => {
    if (!suspendTarget || suspendReason.trim().length < 5) return
    setWorking(suspendTarget.id)
    try {
      await api.post(`/admin/sellers/list/${suspendTarget.id}/suspend/`, {
        reason: suspendReason.trim(),
      })
      setSuspendTarget(null)
      setSuspendReason('')
      refresh()
      qc.invalidateQueries({ queryKey: ['admin-seller-stats'] })
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur lors de la suspension')
    } finally {
      setWorking(null)
    }
  }

  const reactivate = async (s: Seller) => {
    if (!confirm(`Reactiver « ${s.commercial_name} » ?`)) return
    setWorking(s.id)
    try {
      await api.post(`/admin/sellers/list/${s.id}/reactivate/`)
      refresh()
      qc.invalidateQueries({ queryKey: ['admin-seller-stats'] })
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    } finally {
      setWorking(null)
    }
  }

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} - {(error as any)?.response?.data?.detail || 'Endpoint introuvable'}
      </div>
    )
  }

  return (
    <div>
      <AdminPageHeader
        kicker="Vendeurs"
        title="Vendeurs de la plateforme"
        subtitle="Gerez les boutiques, leur reputation et leur activite"
      />

      {/* ─── STATS CARDS ─── */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
          <StatCard label="Total" value={stats.total} icon="🏪" tone="ink" />
          <StatCard label="Actifs" value={stats.active} icon="✓" tone="green" />
          <StatCard label="Suspendus" value={stats.suspended} icon="⊘" tone="red" />
          <StatCard label="En attente" value={stats.pending} icon="⏳" tone="orange" />
          <StatCard label="Produits publies" value={stats.products_published} icon="📦" tone="blue" />
          <StatCard
            label="Note globale"
            value={stats.reviews_avg_global !== null ? `${stats.reviews_avg_global.toFixed(1)}/5` : '—'}
            icon="★"
            tone="accent"
          />
        </div>
      )}

      {/* ─── TABS ─── */}
      <div className="flex flex-wrap border-b border-line mb-4">
        {TABS.map(t => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-4 py-2.5 text-[11px] font-bold uppercase tracking-[.14em] transition-colors border-b-2 -mb-[1px] ${
              tab === t.key ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {t.label}
            {counts[t.key] > 0 && (
              <span className={`ml-1.5 text-[10px] ${tab === t.key ? 'text-accent-dark' : 'text-muted'}`}>
                {counts[t.key]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ─── SEARCH + FILTRES ─── */}
      <div className="mb-4 flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[240px] max-w-[420px]">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Nom, vendeur, slug, ID..."
            className={inputCls + ' pl-9'}
          />
        </div>
        <button
          type="button"
          onClick={() => setShowFilters(v => !v)}
          className={`btn btn-sm ${showFilters ? 'btn-gold' : 'btn-outline'}`}
        >
          Filtres
        </button>
        {filtersActive && (
          <button type="button" onClick={resetFilters} className="btn btn-outline btn-sm">
            Reinitialiser
          </button>
        )}
      </div>

      {showFilters && (
        <div className="mb-4 border border-line bg-surface p-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">Produits min</label>
              <input type="number" min="0" value={minProducts} onChange={e => setMinProducts(e.target.value)} placeholder="0" className={inputCls} />
            </div>
            <div>
              <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">Avis min</label>
              <input type="number" min="0" value={minReviews} onChange={e => setMinReviews(e.target.value)} placeholder="0" className={inputCls} />
            </div>
            <div>
              <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">Note min /5</label>
              <input type="number" min="0" max="5" step="0.1" value={minAvg} onChange={e => setMinAvg(e.target.value)} placeholder="4.0" className={inputCls} />
            </div>
            <div>
              <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">Cree depuis</label>
              <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">Cree jusqu'au</label>
              <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className={inputCls} />
            </div>
          </div>
        </div>
      )}

      {/* ─── STATS COUNT ─── */}
      <div className="mb-3 text-[12px] text-muted">
        <strong className="text-ink">{filtered.length}</strong> vendeur{filtered.length !== 1 ? 's' : ''}
      </div>

      {/* ─── TABLE ─── */}
      {isLoading ? (
        <div className="py-10 text-muted">Chargement...</div>
      ) : filtered.length === 0 ? (
        <div className="store-empty">
          <h2>Aucun vendeur</h2>
          <p>{filtersActive ? 'Essayez de reinitialiser les filtres.' : 'Aucun vendeur enregistre.'}</p>
        </div>
      ) : (
        <div className="border border-line overflow-x-auto bg-surface">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-alt border-b border-line">
              <tr>
                <th className="text-left p-3 font-bold">Boutique</th>
                <th className="text-left p-3 font-bold">Vendeur</th>
                <th className="text-right p-3 font-bold">Produits</th>
                <th className="text-left p-3 font-bold">Note & Avis</th>
                <th className="text-left p-3 font-bold">Statut</th>
                <th className="text-right p-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(s => {
                const isWorking = working === s.id
                const isActive = s.status === 'active'
                const isSuspended = s.status === 'suspended'
                return (
                  <tr key={s.id} className="border-b border-line hover:bg-surface-alt/60 transition-colors">
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => setViewTarget(s)}
                        className="flex items-center gap-3 text-left hover:text-accent-dark transition-colors"
                      >
                        <div className="w-10 h-10 bg-forest text-ivory grid place-items-center font-display text-[18px] font-medium shrink-0">
                          {s.commercial_name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="font-display text-[16px] font-medium truncate">{s.commercial_name}</div>
                          {s.store_slug && (
                            <div className="text-[10px] text-muted">/{s.store_slug}</div>
                          )}
                        </div>
                      </button>
                    </td>
                    <td className="p-3">
                      <div className="text-muted">{s.manager_name || '-'}</div>
                      <div className="text-[10px] text-muted">{s.email || s.user_email || '-'}</div>
                    </td>
                    <td className="p-3 text-right">
                      <Link
                        to={`/admin/products?seller=${encodeURIComponent(s.commercial_name)}`}
                        className="font-bold text-ink hover:text-accent-dark transition-colors underline decoration-dotted underline-offset-2"
                        title="Voir les produits de cette boutique"
                      >
                        {s.products_count ?? 0}
                      </Link>
                    </td>
                    <td className="p-3">
                      {s.reviews_avg !== null && s.reviews_avg !== undefined ? (
                        <button
                          type="button"
                          onClick={() => { setReviewsTarget(s); setReviewsRatingFilter('') }}
                          className="flex items-center gap-1.5 hover:text-accent-dark transition-colors"
                          title="Voir les avis"
                        >
                          <Stars value={s.reviews_avg} size={13} />
                          <span className="font-bold text-ink">{s.reviews_avg.toFixed(1)}</span>
                          <span className="text-[10px] text-muted">({s.reviews_count || 0})</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-muted italic">Aucun avis</span>
                      )}
                    </td>
                    <td className="p-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap ${
                          isActive ? 'bg-green-100 text-green-800' :
                          isSuspended ? 'bg-red-100 text-red-800' :
                          'bg-surface-alt text-muted'
                        }`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                        {isActive ? 'Actif' : isSuspended ? 'Suspendu' : s.status}
                      </span>
                      {isSuspended && s.suspension_reason && (
                        <div className="text-[10px] text-red-700 mt-1 truncate max-w-[200px]" title={s.suspension_reason}>
                          {s.suspension_reason}
                        </div>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setViewTarget(s)}
                          className="inline-flex items-center justify-center w-8 h-8 border border-line text-muted hover:border-ink hover:text-ink hover:bg-surface-alt transition-colors"
                          title="Voir"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        </button>
                        {isActive && (
                          <button
                            type="button"
                            onClick={() => { setSuspendTarget(s); setSuspendReason('') }}
                            disabled={isWorking}
                            className="inline-flex items-center justify-center w-8 h-8 border border-red-200 text-red-600 hover:border-red-600 hover:bg-red-50 transition-colors disabled:opacity-40"
                            title="Suspendre"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                              <circle cx="12" cy="12" r="10" />
                              <path d="M4.93 4.93l14.14 14.14" />
                            </svg>
                          </button>
                        )}
                        {isSuspended && (
                          <button
                            type="button"
                            onClick={() => reactivate(s)}
                            disabled={isWorking}
                            className="inline-flex items-center justify-center w-8 h-8 border border-line text-green-600 hover:border-green-600 hover:bg-green-50 transition-colors disabled:opacity-40"
                            title="Reactiver"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                              <path d="M20 6L9 17l-5-5" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ─── SUSPEND MODAL ─── */}
      <AdminModal
        open={!!suspendTarget}
        onClose={() => { setSuspendTarget(null); setSuspendReason('') }}
        title="Suspendre le vendeur"
        kicker="Vendeur"
        maxWidth="max-w-lg"
        footer={
          <>
            <button type="button" onClick={() => { setSuspendTarget(null); setSuspendReason('') }} className="btn btn-outline btn-sm" disabled={working === suspendTarget?.id}>Annuler</button>
            <button type="button" onClick={doSuspend} disabled={working === suspendTarget?.id || suspendReason.trim().length < 5} className="btn btn-gold btn-sm">{working === suspendTarget?.id ? '...' : 'Suspendre'}</button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-[13px] text-muted leading-relaxed">
            Le vendeur <strong className="text-ink">{suspendTarget?.commercial_name}</strong> sera suspendu. Ses produits resteront visibles mais le compte ne pourra plus vendre. Vous pourrez le reactiver a tout moment.
          </p>
          <AdminFormField label="Motif de suspension" required hint="Minimum 5 caracteres - visible par le vendeur">
            <textarea value={suspendReason} onChange={e => setSuspendReason(e.target.value)} rows={4} placeholder="Ex. Non-conformite, litige client, activite suspecte..." className={textareaCls} />
          </AdminFormField>
        </div>
      </AdminModal>

      {/* ─── VIEW MODAL ─── */}
      <AdminModal
        open={!!viewTarget}
        onClose={() => setViewTarget(null)}
        title={viewTarget?.commercial_name || ''}
        kicker="Detail vendeur"
        maxWidth="max-w-2xl"
        footer={
          <button type="button" onClick={() => setViewTarget(null)} className="btn btn-outline btn-sm">Fermer</button>
        }
      >
        {viewTarget && (
          <div className="space-y-5">
            <div className="flex gap-4">
              <div className="w-20 h-20 border border-line bg-forest text-ivory grid place-items-center font-display text-[28px] font-medium shrink-0">
                {viewTarget.commercial_name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0 space-y-2">
                <div>
                  <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-semibold ${
                    viewTarget.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                  }`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    {viewTarget.status === 'active' ? 'Actif' : 'Suspendu'}
                  </span>
                </div>
                <div className="text-[13px] text-muted"><span className="font-medium text-ink">Manager :</span> {viewTarget.manager_name || '-'}</div>
                <div className="text-[13px] text-muted"><span className="font-medium text-ink">Email :</span> {viewTarget.email || viewTarget.user_email || '-'}</div>
                <div className="text-[13px] text-muted"><span className="font-medium text-ink">Telephone :</span> {viewTarget.phone || '-'}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="border border-line p-3">
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Produits</div>
                <div className="font-bold text-ink">{viewTarget.products_count ?? 0}</div>
              </div>
              <div className="border border-line p-3">
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Avis</div>
                <div className="font-bold text-ink">{viewTarget.reviews_count ?? 0}</div>
              </div>
              <div className="border border-line p-3">
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Note</div>
                <div className="font-bold text-ink">{viewTarget.reviews_avg ? `${viewTarget.reviews_avg.toFixed(1)}/5` : '—'}</div>
              </div>
              <div className="border border-line p-3">
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Inscrit le</div>
                <div className="font-bold text-ink">{fmtDate(viewTarget.created_at)}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-[13px] pt-3 border-t border-line">
              <div>
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Localisation</div>
                <div className="text-ink">{[viewTarget.city, viewTarget.country].filter(Boolean).join(', ') || '-'}</div>
              </div>
              {viewTarget.store_slug && (
                <div>
                  <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Boutique</div>
                  <Link to={`/boutiques/${viewTarget.store_slug}`} target="_blank" className="text-accent-dark hover:underline">
                    /{viewTarget.store_slug} ↗
                  </Link>
                </div>
              )}
            </div>

            {viewTarget.address && (
              <div className="pt-3 border-t border-line">
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Adresse</div>
                <div className="text-ink text-[13px] whitespace-pre-wrap">{viewTarget.address}</div>
              </div>
            )}

            {viewTarget.description && (
              <div className="pt-3 border-t border-line">
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">Description</div>
                <p className="text-[13px] text-ink leading-relaxed whitespace-pre-wrap">{viewTarget.description}</p>
              </div>
            )}

            {viewTarget.status === 'suspended' && viewTarget.suspension_reason && (
              <div className="pt-3 border-t border-line">
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">Motif de suspension</div>
                <div className="bg-red-50 border border-red-200 text-red-800 px-3 py-2 text-[13px]">{viewTarget.suspension_reason}</div>
                {viewTarget.suspended_at && (
                  <div className="text-[11px] text-muted mt-2">Suspendu le {fmtDate(viewTarget.suspended_at)}</div>
                )}
              </div>
            )}
          </div>
        )}
      </AdminModal>

      {/* ─── REVIEWS MODAL ─── */}
      <AdminModal
        open={!!reviewsTarget}
        onClose={() => { setReviewsTarget(null); setReviewsRatingFilter('') }}
        title={reviewsTarget ? `Avis - ${reviewsTarget.commercial_name}` : ''}
        kicker="Reputation"
        maxWidth="max-w-2xl"
        footer={
          <button type="button" onClick={() => { setReviewsTarget(null); setReviewsRatingFilter('') }} className="btn btn-outline btn-sm">Fermer</button>
        }
      >
        {reviewsTarget && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 pb-3 border-b border-line">
              <div className="flex items-center gap-2">
                <Stars value={reviewsTarget.reviews_avg || 0} size={18} />
                <span className="text-[18px] font-bold text-ink">
                  {reviewsTarget.reviews_avg ? reviewsTarget.reviews_avg.toFixed(1) : '—'}/5
                </span>
              </div>
              <div className="text-[12px] text-muted">
                {reviewsTarget.reviews_count || 0} avis
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setReviewsRatingFilter('')}
                className={`px-3 py-1.5 text-[11px] font-bold uppercase tracking-[.14em] border transition-colors ${
                  reviewsRatingFilter === '' ? 'bg-ink text-paper border-ink' : 'bg-surface text-ink border-line hover:border-accent'
                }`}
              >
                Tous
              </button>
              {[5, 4, 3, 2, 1].map(r => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReviewsRatingFilter(String(r))}
                  className={`px-3 py-1.5 text-[11px] font-bold uppercase tracking-[.14em] border transition-colors ${
                    reviewsRatingFilter === String(r) ? 'bg-ink text-paper border-ink' : 'bg-surface text-ink border-line hover:border-accent'
                  }`}
                >
                  {r}★
                </button>
              ))}
            </div>

            {reviewsLoading ? (
              <div className="py-6 text-muted text-center">Chargement...</div>
            ) : reviews.length === 0 ? (
              <div className="py-6 text-muted text-center text-[13px]">
                {reviewsRatingFilter ? 'Aucun avis pour cette note.' : 'Aucun avis pour le moment.'}
              </div>
            ) : (
              <div className="space-y-3">
                {reviews.map(r => (
                  <div key={r.id} className="border border-line p-3 bg-surface">
                    <div className="flex items-start justify-between gap-3 mb-1">
                      <div className="min-w-0">
                        <div className="text-[12px] font-medium text-ink truncate">{r.product_name || '-'}</div>
                        <div className="text-[10px] text-muted">
                          {r.user_email || 'Anonyme'} - {fmtDate(r.created_at)}
                        </div>
                      </div>
                      <Stars value={r.rating} size={13} />
                    </div>
                    {r.comment && (
                      <p className="text-[12px] text-ink leading-relaxed mt-1">{r.comment}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </AdminModal>
    </div>
  )
}

// ─── StatCard component ───
function StatCard({
  label, value, icon, tone,
}: {
  label: string
  value: string | number
  icon: string
  tone: 'ink' | 'green' | 'red' | 'orange' | 'blue' | 'accent'
}) {
  const toneCls = {
    ink: 'bg-ink/5 border-line text-ink',
    green: 'bg-green-50 border-green-200 text-green-800',
    red: 'bg-red-50 border-red-200 text-red-800',
    orange: 'bg-orange-50 border-orange-200 text-orange-800',
    blue: 'bg-blue-50 border-blue-200 text-blue-800',
    accent: 'bg-accent-soft border-accent-light text-accent-dark',
  }[tone]

  return (
    <div className={`border p-3 ${toneCls}`}>
      <div className="flex items-center gap-1.5 text-[9px] font-bold tracking-[.16em] uppercase opacity-80 mb-1.5">
        <span>{icon}</span>
        <span className="truncate">{label}</span>
      </div>
      <div className="text-[20px] font-bold leading-none">{value}</div>
    </div>
  )
}
