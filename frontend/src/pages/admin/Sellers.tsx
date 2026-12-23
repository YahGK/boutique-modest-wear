import { useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface Seller {
  id: number
  commercial_name: string
  user_email?: string
  user?: { email: string }
  status: string
  created_at?: string
  products_count?: number
}

const STATUS_LABELS: Record<string, string> = {
  active: 'Actif',
  pending: 'En attente',
  suspended: 'Suspendu',
  rejected: 'Rejeté',
}

export function AdminSellers() {
  const qc = useQueryClient()
  // URL correcte : /admin/sellers/list/
  const { data, isLoading, isError, error } = useAdminList<Seller>('/admin/sellers/list/')
  const sellers = unwrapList<Seller>(data)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  const suspend = async (id: number) => {
    if (!confirm('Suspendre ce vendeur ?')) return
    try {
      await api.post(`/admin/sellers/list/${id}/suspend/`)
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    }
  }

  const reactivate = async (id: number) => {
    if (!confirm('Réactiver ce vendeur ?')) return
    try {
      await api.post(`/admin/sellers/list/${id}/reactivate/`)
      refresh()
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
      <AdminPageHeader kicker="Vendeurs" title="Vendeurs de la plateforme" subtitle="Gérez les statuts des vendeurs actifs" />

      {isLoading ? (
        <div className="py-10 text-muted">Chargement…</div>
      ) : sellers.length === 0 ? (
        <div className="store-empty">
          <h2>Aucun vendeur</h2>
          <p>Aucun vendeur enregistré pour le moment.</p>
        </div>
      ) : (
        <div className="border border-line overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-alt border-b border-line">
              <tr>
                <th className="text-left p-3 font-bold">Marque</th>
                <th className="text-left p-3 font-bold">Email</th>
                <th className="text-left p-3 font-bold">Statut</th>
                <th className="text-left p-3 font-bold">Inscrit le</th>
                <th className="text-right p-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sellers.map((s) => (
                <tr key={s.id} className="border-b border-line hover:bg-surface-alt">
                  <td className="p-3 font-medium">{s.commercial_name}</td>
                  <td className="p-3 text-muted">{s.user?.email || s.user_email || '—'}</td>
                  <td className="p-3">
                    <span className={`inline-block px-2 py-1 text-[10px] font-bold uppercase ${
                      s.status === 'active' ? 'bg-accent-soft text-accent-dark' :
                      s.status === 'suspended' ? 'bg-red-100 text-red-700' :
                      'bg-surface-alt text-muted'
                    }`}>
                      {STATUS_LABELS[s.status] || s.status}
                    </span>
                  </td>
                  <td className="p-3 text-muted">
                    {s.created_at ? new Date(s.created_at).toLocaleDateString('fr-FR') : '—'}
                  </td>
                  <td className="p-3 text-right space-x-2">
                    {s.status !== 'active' && (
                      <button onClick={() => reactivate(s.id)} className="btn btn-gold btn-sm">Activer</button>
                    )}
                    {s.status === 'active' && (
                      <button onClick={() => suspend(s.id)} className="btn btn-outline btn-sm">Suspendre</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}