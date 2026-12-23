import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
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

function Stars({ value }: { value: number }) {
  return (
    <span className="text-accent">
      {'★'.repeat(value)}{'☆'.repeat(5 - value)}
    </span>
  )
}

export function AdminReviews() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<'pending' | 'all'>('pending')

  const { data, isLoading, isError, error } = useAdminList<Review>(
    '/admin/reviews/',
    tab === 'pending' ? { is_approved: 'false' } : undefined
  )
  const reviews = unwrapList<Review>(data)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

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
    if (!confirm('Supprimer définitivement cet avis ?')) return
    try {
      await api.delete(`/admin/reviews/${id}/`)
      refresh()
    } catch (e: any) { alert(e?.response?.data?.detail || 'Erreur') }
  }

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} — {(error as any)?.response?.data?.detail || 'Endpoint introuvable ou accès refusé'}
      </div>
    )
  }

  return (
    <div>
      <AdminPageHeader kicker="Communauté" title="Avis clients" subtitle="Modérez les avis laissés sur les produits" />

      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setTab('pending')}
          className={`px-4 py-2 text-[11px] font-bold tracking-[.14em] uppercase border ${
            tab === 'pending'
              ? 'bg-ink text-paper border-ink'
              : 'bg-surface text-ink border-line hover:border-accent'
          }`}
        >
          À modérer
        </button>
        <button
          onClick={() => setTab('all')}
          className={`px-4 py-2 text-[11px] font-bold tracking-[.14em] uppercase border ${
            tab === 'all'
              ? 'bg-ink text-paper border-ink'
              : 'bg-surface text-ink border-line hover:border-accent'
          }`}
        >
          Tous les avis
        </button>
      </div>

      {isLoading ? (
        <div className="py-10 text-muted">Chargement…</div>
      ) : reviews.length === 0 ? (
        <div className="store-empty">
          <h2>{tab === 'pending' ? 'Aucun avis en attente' : 'Aucun avis'}</h2>
          <p>{tab === 'pending' ? 'Tous les avis ont été modérés.' : 'Aucun avis pour le moment.'}</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {reviews.map((r) => (
            <div key={r.id} className="border border-line p-4 bg-surface">
              <div className="flex justify-between items-start gap-4 mb-2">
                <div>
                  <div className="font-display text-[18px] font-medium">
                    {r.product?.name || r.product_name || '—'}
                  </div>
                  <div className="text-[11px] text-muted">
                    {r.user?.email || r.user_email || '—'} · {r.created_at ? new Date(r.created_at).toLocaleDateString('fr-FR') : '—'}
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
    </div>
  )
}