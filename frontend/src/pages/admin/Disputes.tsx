import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface Dispute {
  id: number
  order_number?: string
  order?: { number: string }
  client_email?: string
  client?: { email: string }
  seller_name?: string
  seller?: { commercial_name?: string }
  reason: string
  status: string
  created_at?: string
  resolution?: string
}

const STATUS_LABELS: Record<string, string> = {
  open: 'Ouvert',
  in_review: 'En cours',
  resolved: 'Résolu',
  closed: 'Clôturé',
  rejected: 'Rejeté',
}

export function AdminDisputes() {
  const qc = useQueryClient()
  const [selected, setSelected] = useState<Dispute | null>(null)
  const [resolution, setResolution] = useState('')

  const { data, isLoading, isError, error } = useAdminList<Dispute>('/admin/disputes/')
  const disputes = unwrapList<Dispute>(data)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  const resolve = async (id: number) => {
    if (!resolution.trim()) return
    try {
      await api.post(`/admin/disputes/${id}/resolve/`, { resolution })
      setSelected(null); setResolution(''); refresh()
    } catch (e: any) { alert(e?.response?.data?.detail || 'Erreur') }
  }

  const close = async (id: number) => {
    if (!confirm('Clôturer ce litige ?')) return
    try {
      await api.post(`/admin/disputes/${id}/close/`)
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
      <AdminPageHeader kicker="Support" title="Litiges" subtitle="Gérez les réclamations clients et vendeurs" />

      {isLoading ? (
        <div className="py-10 text-muted">Chargement…</div>
      ) : disputes.length === 0 ? (
        <div className="store-empty"><h2>Aucun litige</h2><p>Tous les litiges ont été traités.</p></div>
      ) : (
        <div className="border border-line overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-alt border-b border-line">
              <tr>
                <th className="text-left p-3 font-bold">Commande</th>
                <th className="text-left p-3 font-bold">Client</th>
                <th className="text-left p-3 font-bold">Vendeur</th>
                <th className="text-left p-3 font-bold">Motif</th>
                <th className="text-left p-3 font-bold">Statut</th>
                <th className="text-left p-3 font-bold">Date</th>
                <th className="text-right p-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {disputes.map((d) => (
                <tr key={d.id} className="border-b border-line hover:bg-surface-alt">
                  <td className="p-3 font-medium">{d.order?.number || d.order_number || '—'}</td>
                  <td className="p-3 text-muted">{d.client?.email || d.client_email || '—'}</td>
                  <td className="p-3 text-muted">{d.seller?.commercial_name || d.seller_name || '—'}</td>
                  <td className="p-3 text-muted max-w-[220px] truncate">{d.reason}</td>
                  <td className="p-3">
                    <span className={`inline-block px-2 py-1 text-[10px] font-bold uppercase ${
                      d.status === 'open' ? 'bg-yellow-100 text-yellow-800' :
                      d.status === 'resolved' ? 'bg-accent-soft text-accent-dark' :
                      d.status === 'closed' ? 'bg-surface-alt text-muted' :
                      d.status === 'rejected' ? 'bg-red-100 text-red-700' :
                      'bg-surface-alt text-muted'
                    }`}>
                      {STATUS_LABELS[d.status] || d.status}
                    </span>
                  </td>
                  <td className="p-3 text-muted">
                    {d.created_at ? new Date(d.created_at).toLocaleDateString('fr-FR') : '—'}
                  </td>
                  <td className="p-3 text-right space-x-2">
                    {(d.status === 'open' || d.status === 'in_review') && (
                      <>
                        <button onClick={() => setSelected(d)} className="btn btn-gold btn-sm">Résoudre</button>
                        <button onClick={() => close(d.id)} className="btn btn-outline btn-sm">Clôturer</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-paper border border-line p-6 max-w-md w-full">
            <h3 className="font-display text-[22px] mb-2">Résoudre le litige</h3>
            <p className="text-[12px] text-muted mb-4">
              Commande : {selected.order?.number || selected.order_number || '—'} — Motif : {selected.reason}
            </p>
            <textarea value={resolution} onChange={(e) => setResolution(e.target.value)} rows={4}
              placeholder="Décrivez la résolution (remboursement, échange, etc.)"
              className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent mb-4" />
            <div className="flex gap-2 justify-end">
              <button onClick={() => { setSelected(null); setResolution('') }} className="btn btn-outline btn-sm">Annuler</button>
              <button onClick={() => resolve(selected.id)} disabled={!resolution.trim()} className="btn btn-gold btn-sm">Résoudre</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}