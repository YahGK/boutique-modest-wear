import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface Product {
  id: number
  name: string
  slug: string
  seller_name?: string
  seller?: { commercial_name?: string }
  base_price: string
  moderation_status: string
  main_image?: string
}

export function AdminModeration() {
  const qc = useQueryClient()
  const [rejectId, setRejectId] = useState<number | null>(null)
  const [reason, setReason] = useState('')

  // URL correcte : /admin/product-moderation/
  const { data, isLoading, isError, error } = useAdminList<Product>('/admin/product-moderation/', { moderation_status: 'pending' })
  const products = unwrapList<Product>(data)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  const approve = async (id: number) => {
    try { await api.post(`/admin/product-moderation/${id}/approve/`); refresh() }
    catch (e: any) { alert(e?.response?.data?.detail || 'Erreur') }
  }

  const reject = async () => {
    if (!rejectId || !reason.trim()) return
    try { await api.post(`/admin/product-moderation/${rejectId}/reject/`, { reason }); setRejectId(null); setReason(''); refresh() }
    catch (e: any) { alert(e?.response?.data?.detail || 'Erreur') }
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
      <AdminPageHeader kicker="Modération" title="Produits à valider" subtitle="Approuvez ou rejetez les produits en attente" />
      {isLoading ? (
        <div className="py-10 text-muted">Chargement…</div>
      ) : products.length === 0 ? (
        <div className="store-empty"><h2>Aucun produit à modérer</h2><p>Tous les produits en attente ont été traités.</p></div>
      ) : (
        <div className="grid gap-4">
          {products.map((p) => (
            <div key={p.id} className="border border-line p-4 flex gap-4 items-center bg-surface">
              {p.main_image && <img src={p.main_image} alt="" className="w-16 h-20 object-cover border border-line" />}
              <div className="flex-1 min-w-0">
                <div className="font-display text-[20px] font-medium">{p.name}</div>
                <div className="text-[11px] text-muted mt-1">
                  {p.seller?.commercial_name || p.seller_name || 'Plateforme'} · {p.base_price} FDJ
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => approve(p.id)} className="btn btn-gold btn-sm">Approuver</button>
                <button onClick={() => setRejectId(p.id)} className="btn btn-outline btn-sm">Rejeter</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {rejectId && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-paper border border-line p-6 max-w-md w-full">
            <h3 className="font-display text-[22px] mb-4">Motif du rejet</h3>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={4}
              className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent mb-4"
              placeholder="Raison du rejet…" />
            <div className="flex gap-2 justify-end">
              <button onClick={() => { setRejectId(null); setReason('') }} className="btn btn-outline btn-sm">Annuler</button>
              <button onClick={reject} disabled={!reason.trim()} className="btn btn-sm">Confirmer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}