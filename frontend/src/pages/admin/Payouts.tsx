import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface Payout {
  id: number
  seller_name?: string
  seller?: { commercial_name?: string }
  amount: string
  status: string
  reference?: string
  created_at?: string
}

const STATUS_LABELS: Record<string, string> = {
  requested: 'Demandé',
  approved: 'Approuvé',
  paid: 'Payé',
  rejected: 'Rejeté',
}

export function AdminPayouts() {
  const qc = useQueryClient()
  const [rejectId, setRejectId] = useState<number | null>(null)
  const [reason, setReason] = useState('')

  const { data, isLoading, isError, error } = useAdminList<Payout>('/admin/payouts/')
  const payouts = unwrapList<Payout>(data)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  const pay = async (id: number) => {
    if (!confirm('Marquer ce versement comme payé ?')) return
    try {
      await api.post(`/admin/payouts/${id}/pay/`)
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    }
  }

  const reject = async () => {
    if (!rejectId || !reason.trim()) return
    try {
      await api.post(`/admin/payouts/${rejectId}/reject/`, { reason })
      setRejectId(null); setReason(''); refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    }
  }

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} — {(error as any)?.response?.data?.detail || 'Endpoint introuvable'}
      </div>
    )
  }

  return (
    <div>
      <AdminPageHeader kicker="Finance" title="Versements vendeurs" subtitle="Validez ou refusez les demandes de payout" />

      {isLoading ? (
        <div className="py-10 text-muted">Chargement…</div>
      ) : payouts.length === 0 ? (
        <div className="store-empty">
          <h2>Aucune demande de versement</h2>
          <p>Les vendeurs n'ont pas encore demandé de payout.</p>
        </div>
      ) : (
        <div className="border border-line overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-alt border-b border-line">
              <tr>
                <th className="text-left p-3 font-bold">Vendeur</th>
                <th className="text-left p-3 font-bold">Montant</th>
                <th className="text-left p-3 font-bold">Date</th>
                <th className="text-left p-3 font-bold">Statut</th>
                <th className="text-right p-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {payouts.map((p) => (
                <tr key={p.id} className="border-b border-line hover:bg-surface-alt">
                  <td className="p-3 font-medium">{p.seller?.commercial_name || p.seller_name || '—'}</td>
                  <td className="p-3 font-bold">{p.amount} FDJ</td>
                  <td className="p-3 text-muted">
                    {p.created_at ? new Date(p.created_at).toLocaleDateString('fr-FR') : '—'}
                  </td>
                  <td className="p-3">
                    <span className={`inline-block px-2 py-1 text-[10px] font-bold uppercase ${
                      p.status === 'paid' ? 'bg-accent-soft text-accent-dark' :
                      p.status === 'requested' ? 'bg-yellow-100 text-yellow-800' :
                      p.status === 'rejected' ? 'bg-red-100 text-red-700' :
                      'bg-surface-alt text-muted'
                    }`}>
                      {STATUS_LABELS[p.status] || p.status}
                    </span>
                  </td>
                  <td className="p-3 text-right space-x-2">
                    {p.status === 'requested' && (
                      <>
                        <button onClick={() => pay(p.id)} className="btn btn-gold btn-sm">Payer</button>
                        <button onClick={() => setRejectId(p.id)} className="btn btn-outline btn-sm">Refuser</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {rejectId && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-paper border border-line p-6 max-w-md w-full">
            <h3 className="font-display text-[22px] mb-4">Motif du refus</h3>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              placeholder="Ex. RIB manquant, montant incorrect…"
              className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent mb-4"
            />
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