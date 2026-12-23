import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface Commission {
  id: number
  order_number?: string
  order?: { number: string }
  seller_name?: string
  seller?: { commercial_name?: string }
  base_amount: string
  rate_applied: string
  amount: string
  created_at?: string
  note?: string
}

function fmt(v: string | number | undefined): string {
  if (v === undefined || v === null) return '—'
  const n = typeof v === 'string' ? parseFloat(v) : v
  return isNaN(n) ? '—' : n.toLocaleString('fr-FR')
}

export function AdminCommissions() {
  const { data, isLoading, isError, error } = useAdminList<Commission>('/admin/commissions/')
  const commissions = unwrapList<Commission>(data)

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} — {(error as any)?.response?.data?.detail || 'Endpoint introuvable ou accès refusé'}
      </div>
    )
  }

  const total = commissions.reduce((s, c) => s + (parseFloat(c.amount) || 0), 0)

  return (
    <div>
      <AdminPageHeader kicker="Finance" title="Commissions" subtitle="Commissions perçues sur chaque vente" />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="border border-line bg-surface p-5">
          <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Total commissions</div>
          <div className="font-display text-[30px] leading-none">{fmt(total)} FDJ</div>
        </div>
        <div className="border border-line bg-surface p-5">
          <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Nombre</div>
          <div className="font-display text-[30px] leading-none">{commissions.length}</div>
        </div>
        <div className="border border-accent bg-accent-soft p-5">
          <div className="text-[10px] font-bold tracking-[.18em] uppercase text-accent-dark mb-1">Taux moyen</div>
          <div className="font-display text-[30px] leading-none">10%</div>
        </div>
      </div>

      {isLoading ? (
        <div className="py-10 text-muted">Chargement…</div>
      ) : commissions.length === 0 ? (
        <div className="store-empty"><h2>Aucune commission</h2><p>Les commissions apparaissent dès qu'un paiement est validé.</p></div>
      ) : (
        <div className="border border-line overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-alt border-b border-line">
              <tr>
                <th className="text-left p-3 font-bold">Commande</th>
                <th className="text-left p-3 font-bold">Vendeur</th>
                <th className="text-left p-3 font-bold">Base</th>
                <th className="text-left p-3 font-bold">Taux</th>
                <th className="text-left p-3 font-bold">Montant</th>
                <th className="text-left p-3 font-bold">Date</th>
              </tr>
            </thead>
            <tbody>
              {commissions.map((c) => (
                <tr key={c.id} className="border-b border-line hover:bg-surface-alt">
                  <td className="p-3 font-medium">{c.order?.number || c.order_number || '—'}</td>
                  <td className="p-3 text-muted">{c.seller?.commercial_name || c.seller_name || '—'}</td>
                  <td className="p-3">{fmt(c.base_amount)} FDJ</td>
                  <td className="p-3">{(parseFloat(c.rate_applied) * 100).toFixed(2)} %</td>
                  <td className="p-3 font-bold text-accent-dark">{fmt(c.amount)} FDJ</td>
                  <td className="p-3 text-muted">
                    {c.created_at ? new Date(c.created_at).toLocaleDateString('fr-FR') : '—'}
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