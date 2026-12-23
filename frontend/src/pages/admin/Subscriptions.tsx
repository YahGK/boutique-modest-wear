import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface Subscription {
  id: number
  seller_name?: string
  seller?: { commercial_name?: string }
  plan_name?: string
  plan?: { name: string; price_monthly?: string }
  status: string
  started_at?: string
  expires_at?: string
  amount?: string
}

const STATUS_LABELS: Record<string, string> = {
  active: 'Actif',
  pending: 'En attente',
  expired: 'Expiré',
  cancelled: 'Annulé',
  suspended: 'Suspendu',
}

function fmtDate(v?: string) {
  return v ? new Date(v).toLocaleDateString('fr-FR') : '—'
}

export function AdminSubscriptions() {
  const { data, isLoading, isError, error } = useAdminList<Subscription>('/admin/subscriptions/')
  const subs = unwrapList<Subscription>(data)

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} — {(error as any)?.response?.data?.detail || 'Endpoint introuvable ou accès refusé'}
      </div>
    )
  }

  const active = subs.filter((s) => s.status === 'active').length
  const revenue = subs
    .filter((s) => s.status === 'active')
    .reduce((sum, s) => sum + parseFloat(s.amount || s.plan?.price_monthly || '0'), 0)

  return (
    <div>
      <AdminPageHeader kicker="Finance" title="Abonnements" subtitle="Plans vendeurs : Gratuit · Standard · Premium" />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="border border-line bg-surface p-5">
          <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Abonnements actifs</div>
          <div className="font-display text-[30px] leading-none">{active}</div>
        </div>
        <div className="border border-line bg-surface p-5">
          <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Total inscrits</div>
          <div className="font-display text-[30px] leading-none">{subs.length}</div>
        </div>
        <div className="border border-accent bg-accent-soft p-5">
          <div className="text-[10px] font-bold tracking-[.18em] uppercase text-accent-dark mb-1">Revenu mensuel</div>
          <div className="font-display text-[30px] leading-none">{revenue.toLocaleString('fr-FR')} FDJ</div>
        </div>
      </div>

      {isLoading ? (
        <div className="py-10 text-muted">Chargement…</div>
      ) : subs.length === 0 ? (
        <div className="store-empty"><h2>Aucun abonnement</h2><p>Les abonnements vendeurs apparaîtront ici.</p></div>
      ) : (
        <div className="border border-line overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-alt border-b border-line">
              <tr>
                <th className="text-left p-3 font-bold">Vendeur</th>
                <th className="text-left p-3 font-bold">Plan</th>
                <th className="text-left p-3 font-bold">Début</th>
                <th className="text-left p-3 font-bold">Expiration</th>
                <th className="text-left p-3 font-bold">Statut</th>
              </tr>
            </thead>
            <tbody>
              {subs.map((s) => (
                <tr key={s.id} className="border-b border-line hover:bg-surface-alt">
                  <td className="p-3 font-medium">{s.seller?.commercial_name || s.seller_name || '—'}</td>
                  <td className="p-3">{s.plan?.name || s.plan_name || '—'}</td>
                  <td className="p-3 text-muted">{fmtDate(s.started_at)}</td>
                  <td className="p-3 text-muted">{fmtDate(s.expires_at)}</td>
                  <td className="p-3">
                    <span className={`inline-block px-2 py-1 text-[10px] font-bold uppercase ${
                      s.status === 'active' ? 'bg-accent-soft text-accent-dark' :
                      s.status === 'expired' ? 'bg-surface-alt text-muted' :
                      s.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                      'bg-surface-alt text-muted'
                    }`}>
                      {STATUS_LABELS[s.status] || s.status}
                    </span>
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