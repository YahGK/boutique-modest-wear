import { useState } from 'react'
import { useQueryClient, useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface Review {
  id: number
  product_name?: string
  product?: { name: string; slug: string }
  user_email?: string
  user?: { email: string }
  rating: number
  comment?: string
  is_approved?: boolean
  status?: string
  created_at?: string
}

interface TopProduct {
  product_id: number
  name: string
  slug: string
  seller_name: string
  is_active: boolean
  quantity_sold: number
  revenue: string
  orders_count: number
}

const PERIODS = [
  { key: 7, label: '7 jours' },
  { key: 30, label: '30 jours' },
  { key: 90, label: '90 jours' },
  { key: 0, label: 'Tout' },
]

function Stars({ value }: { value: number }) {
  return (
    <span className="text-accent">
      {'\u2605'.repeat(value)}{'\u2606'.repeat(5 - value)}
    </span>
  )
}

function fmtFDJ(v: string | number) {
  const n = typeof v === 'string' ? parseFloat(v) : v
  if (isNaN(n)) return v
  return `${n.toFixed(2)} FDJ`
}

export function AdminReviews() {
  const qc = useQueryClient()
  const [mainTab, setMainTab] = useState<'reviews' | 'top'>('reviews')
  const [reviewTab, setReviewTab] = useState<'pending' | 'all'>('pending')
  const [period, setPeriod] = useState(30)

  const { data, isLoading, isError, error } = useAdminList<Review>(
    '/admin/reviews/',
    reviewTab === 'pending' ? { is_approved: 'false' } : undefined
  )
  const reviews = unwrapList<Review>(data)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  // Top ventes
  const {
    data: topData,
    isLoading: topLoading,
    isError: topError,
  } = useQuery({
    queryKey: ['admin-top-products', period],
    queryFn: async () => {
      const { data } = await api.get('/admin/finance/top-products/', {
        params: { period, limit: 20 },
      })
      return data
    },
    enabled: mainTab === 'top',
  })
  const topProducts: TopProduct[] = topData?.results || []

  const approve = async (id: number) => {
    try {
      await api.post(`/admin/reviews/${id}/approve/`)
      refresh()
    } catch (e: any) { alert(e?.response?.data?.detail || 'Erreur') }
  }
  const reject = async (id: number) => {
    if (!confirm('Rejeter cet avis ?')) return
    try {
      await api.post(`/admin/reviews/${id}/reject/`)
      refresh()
    } catch (e: any) { alert(e?.response?.data?.detail || 'Erreur') }
  }
  const remove = async (id: number) => {
    if (!confirm('Supprimer definitivement cet avis ?')) return
    try {
      await api.delete(`/admin/reviews/${id}/`)
      refresh()
    } catch (e: any) { alert(e?.response?.data?.detail || 'Erreur') }
  }

  if (isError && mainTab === 'reviews') {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} -{' '}
        {(error as any)?.response?.data?.detail || 'Endpoint introuvable'}
      </div>
    )
  }

  return (
    <div>
      <AdminPageHeader
        kicker="Communaute"
        title="Avis et Performances"
        subtitle="Moderez les avis clients et identifiez les produits qui vendent le mieux"
      />

      {/* Main tabs */}
      <div className="flex flex-wrap border-b border-line mb-6">
        <button
          type="button"
          onClick={() => setMainTab('reviews')}
          className={`px-4 py-2.5 text-[11px] font-bold uppercase tracking-[.14em] transition-colors border-b-2 -mb-[1px] ${
            mainTab === 'reviews'
              ? 'border-accent text-ink'
              : 'border-transparent text-muted hover:text-ink'
          }`}
        >
          Avis clients
        </button>
        <button
          type="button"
          onClick={() => setMainTab('top')}
          className={`px-4 py-2.5 text-[11px] font-bold uppercase tracking-[.14em] transition-colors border-b-2 -mb-[1px] ${
            mainTab === 'top'
              ? 'border-accent text-ink'
              : 'border-transparent text-muted hover:text-ink'
          }`}
        >
          Top ventes
        </button>
      </div>

      {/* ============ AVIS TAB ============ */}
      {mainTab === 'reviews' && (
        <>
          <div className="flex gap-2 mb-5">
            <button
              onClick={() => setReviewTab('pending')}
              className={`px-4 py-2 text-[11px] font-bold tracking-[.14em] uppercase border ${
                reviewTab === 'pending'
                  ? 'bg-ink text-paper border-ink'
                  : 'bg-surface text-ink border-line hover:border-accent'
              }`}
            >
              A moderer
            </button>
            <button
              onClick={() => setReviewTab('all')}
              className={`px-4 py-2 text-[11px] font-bold tracking-[.14em] uppercase border ${
                reviewTab === 'all'
                  ? 'bg-ink text-paper border-ink'
                  : 'bg-surface text-ink border-line hover:border-accent'
              }`}
            >
              Tous les avis
            </button>
          </div>

          {isLoading ? (
            <div className="py-10 text-muted">Chargement...</div>
          ) : reviews.length === 0 ? (
            <div className="store-empty">
              <h2>{reviewTab === 'pending' ? 'Aucun avis en attente' : 'Aucun avis'}</h2>
              <p>{reviewTab === 'pending' ? 'Tous les avis ont ete moderes.' : 'Aucun avis pour le moment.'}</p>
            </div>
          ) : (
            <div className="grid gap-4">
              {reviews.map((r) => (
                <div key={r.id} className="border border-line p-4 bg-surface">
                  <div className="flex justify-between items-start gap-4 mb-2">
                    <div>
                      <div className="font-display text-[18px] font-medium">
                        {r.product?.name || r.product_name || '-'}
                      </div>
                      <div className="text-[11px] text-muted">
                        {r.user?.email || r.user_email || '-'} -{' '}
                        {r.created_at ? new Date(r.created_at).toLocaleDateString('fr-FR') : '-'}
                      </div>
                    </div>
                    <Stars value={r.rating} />
                  </div>
                  {r.comment && (
                    <p className="text-[13px] text-ink leading-[1.7] mb-3">{r.comment}</p>
                  )}
                  <div className="flex gap-2 justify-end">
                    {(r.is_approved === false || r.status === 'pending') && (
                      <>
                        <button onClick={() => approve(r.id)} className="btn btn-gold btn-sm">Approuver</button>
                        <button onClick={() => reject(r.id)} className="btn btn-outline btn-sm">Rejeter</button>
                      </>
                    )}
                    <button onClick={() => remove(r.id)} className="btn btn-outline btn-sm">Supprimer</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ============ TOP VENTES TAB ============ */}
      {mainTab === 'top' && (
        <>
          {/* Periode */}
          <div className="flex flex-wrap gap-2 mb-5">
            {PERIODS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setPeriod(p.key)}
                className={`px-4 py-2 text-[11px] font-bold tracking-[.14em] uppercase border ${
                  period === p.key
                    ? 'bg-ink text-paper border-ink'
                    : 'bg-surface text-ink border-line hover:border-accent'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {topError ? (
            <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
              Erreur API top-produits
            </div>
          ) : topLoading ? (
            <div className="py-10 text-muted">Chargement...</div>
          ) : topProducts.length === 0 ? (
            <div className="store-empty">
              <h2>Aucune vente sur cette periode</h2>
              <p>Essayez une periode plus large (30j, 90j, Tout).</p>
            </div>
          ) : (
            <div className="border border-line bg-surface overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead className="bg-surface-alt border-b border-line">
                  <tr>
                    <th className="text-left p-3 font-bold w-[40px]">#</th>
                    <th className="text-left p-3 font-bold">Produit</th>
                    <th className="text-left p-3 font-bold">Boutique</th>
                    <th className="text-right p-3 font-bold">Qte</th>
                    <th className="text-right p-3 font-bold">CA</th>
                    <th className="text-right p-3 font-bold">Commandes</th>
                    <th className="text-left p-3 font-bold">Etat</th>
                  </tr>
                </thead>
                <tbody>
                  {topProducts.map((p, idx) => {
                    const rank = idx + 1
                    const rankCls =
                      rank === 1
                        ? 'bg-accent text-ink'
                        : rank <= 3
                          ? 'bg-accent-soft text-accent-dark'
                          : 'bg-surface-alt text-muted'
                    return (
                      <tr key={p.product_id} className="border-b border-line hover:bg-surface-alt/60">
                        <td className="p-3">
                          <span
                            className={`inline-flex items-center justify-center w-7 h-7 text-[11px] font-bold ${rankCls}`}
                          >
                            {rank}
                          </span>
                        </td>
                        <td className="p-3">
                          <div className="font-medium text-ink">{p.name}</div>
                        </td>
                        <td className="p-3 text-muted">{p.seller_name}</td>
                        <td className="p-3 text-right font-bold">{p.quantity_sold}</td>
                        <td className="p-3 text-right font-bold text-accent-dark">
                          {fmtFDJ(p.revenue)}
                        </td>
                        <td className="p-3 text-right text-muted">{p.orders_count}</td>
                        <td className="p-3">
                          <span
                            className={`inline-block px-2 py-1 text-[10px] font-bold uppercase ${
                              p.is_active
                                ? 'bg-green-100 text-green-800'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {p.is_active ? 'Actif' : 'Archive'}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}
