import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface Application {
  id: number
  commercial_name: string
  email?: string
  user_email?: string
  description?: string
  status: string
  created_at?: string
}

const STATUS_LABELS: Record<string, string> = {
  pending: 'En attente',
  in_review: 'En cours d\'examen',
  approved: 'Approuvée',
  rejected: 'Rejetée',
}

export function AdminApplications() {
  const qc = useQueryClient()
  const [rejectId, setRejectId] = useState<number | null>(null)
  const [reason, setReason] = useState('')

  // URL correcte : /admin/sellers/applications/
  const { data, isLoading, isError, error } = useAdminList<Application>('/admin/sellers/applications/')
  const applications = unwrapList<Application>(data)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  const approve = async (id: number) => {
    if (!confirm('Approuver cette candidature ? Le vendeur sera activé.')) return
    try {
      await api.post(`/admin/sellers/applications/${id}/approve/`)
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    }
  }

  const reject = async () => {
    if (!rejectId || !reason.trim()) return
    try {
      await api.post(`/admin/sellers/applications/${rejectId}/reject/`, { reason })
      setRejectId(null); setReason(''); refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    }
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
      <AdminPageHeader kicker="Candidatures" title="Candidatures vendeurs" subtitle="Examinez et validez les demandes d'ouverture de boutique" />

      {isLoading ? (
        <div className="py-10 text-muted">Chargement…</div>
      ) : applications.length === 0 ? (
        <div className="store-empty">
          <h2>Aucune candidature en attente</h2>
          <p>Toutes les candidatures ont été traitées.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {applications.map((a) => (
            <div key={a.id} className="border border-line p-4 bg-surface">
              <div className="flex flex-wrap justify-between gap-4 items-start">
                <div className="flex-1 min-w-0">
                  <div className="font-display text-[20px] font-medium">{a.commercial_name}</div>
                  <div className="text-[11px] text-muted mt-1">
                    {a.email || a.user_email || '—'} · {a.created_at ? new Date(a.created_at).toLocaleDateString('fr-FR') : '—'}
                  </div>
                  {a.description && (
                    <p className="mt-2 text-[12px] text-ink leading-[1.7] max-w-[600px]">{a.description}</p>
                  )}
                  <div className="mt-2 text-[10px] tracking-[.14em] uppercase font-bold text-accent-dark">
                    {STATUS_LABELS[a.status] || a.status}
                  </div>
                </div>
                {(a.status === 'pending' || a.status === 'in_review') && (
                  <div className="flex gap-2 shrink-0">
                    <button onClick={() => approve(a.id)} className="btn btn-gold btn-sm">Approuver</button>
                    <button onClick={() => setRejectId(a.id)} className="btn btn-outline btn-sm">Rejeter</button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {rejectId && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-paper border border-line p-6 max-w-md w-full">
            <h3 className="font-display text-[22px] mb-4">Motif du rejet</h3>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              placeholder="Ex. documents manquants, activité non conforme…"
              className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent mb-4"
            />
            <div className="flex gap-2 justify-end">
              <button onClick={() => { setRejectId(null); setReason('') }} className="btn btn-outline btn-sm">Annuler</button>
              <button onClick={reject} disabled={!reason.trim()} className="btn btn-sm">Confirmer le rejet</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}