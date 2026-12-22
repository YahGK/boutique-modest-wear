import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface Proof {
  id: number
  status: 'en_attente' | 'accepte' | 'refuse'
  order_number?: string
  order?: { number: string; total: string }
  amount?: string
  created_at?: string
  file?: string
}

export function AdminPayments() {
  const qc = useQueryClient()
  const [refuseId, setRefuseId] = useState<number | null>(null)
  const [reason, setReason] = useState('')

  const { data, isLoading } = useAdminList<Proof>('/admin/payments/proofs/', { status: 'en_attente' })
  const proofs = unwrapList<Proof>(data)

  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  const accept = async (id: number) => {
    if (!confirm('Accepter cette preuve ? Les commissions seront créées.')) return
    try {
      await api.post(`/admin/payments/proofs/${id}/accept/`)
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    }
  }

  const refuse = async () => {
    if (!refuseId || !reason.trim()) return
    try {
      await api.post(`/admin/payments/proofs/${refuseId}/refuse/`, { rejection_reason: reason })
      setRefuseId(null)
      setReason('')
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    }
  }

  return (
    <div>
      <AdminPageHeader kicker="Paiements" title="Preuves à vérifier" subtitle="Acceptez ou refusez les justificatifs de paiement" />

      {isLoading ? (
        <div className="py-10 text-muted">Chargement…</div>
      ) : proofs.length === 0 ? (
        <div className="store-empty">
          <h2>Aucune preuve en attente</h2>
          <p>Toutes les preuves ont été traitées.</p>
        </div>
      ) : (
        <div className="border border-line">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-alt border-b border-line">
              <tr>
                <th className="text-left p-3 font-bold">Commande</th>
                <th className="text-left p-3 font-bold">Montant</th>
                <th className="text-left p-3 font-bold">Date</th>
                <th className="text-right p-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {proofs.map((p) => (
                <tr key={p.id} className="border-b border-line hover:bg-surface-alt">
                  <td className="p-3 font-medium">{p.order?.number || p.order_number || '—'}</td>
                  <td className="p-3">{p.amount || p.order?.total || '—'} FDJ</td>
                  <td className="p-3 text-muted">{p.created_at ? new Date(p.created_at).toLocaleDateString('fr-FR') : '—'}</td>
                  <td className="p-3 text-right space-x-2">
                    <button onClick={() => accept(p.id)} className="btn btn-gold btn-sm">Accepter</button>
                    <button onClick={() => setRefuseId(p.id)} className="btn btn-outline btn-sm">Refuser</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {refuseId && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-paper border border-line p-6 max-w-md w-full">
            <h3 className="font-display text-[22px] mb-4">Motif du refus</h3>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              placeholder="Expliquez pourquoi la preuve est refusée…"
              className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent mb-4"
            />
            <div className="flex gap-2 justify-end">
              <button onClick={() => { setRefuseId(null); setReason('') }} className="btn btn-outline btn-sm">Annuler</button>
              <button onClick={refuse} disabled={!reason.trim()} className="btn btn-sm">Confirmer le refus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}