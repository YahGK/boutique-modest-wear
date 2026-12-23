import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface Invoice {
  id: number
  number?: string
  order_number?: string
  order?: { number: string }
  seller_name?: string
  seller?: { commercial_name?: string }
  client_email?: string
  client?: { email: string }
  total?: string
  amount?: string
  status?: string
  created_at?: string
}

export function AdminInvoices() {
  const { data, isLoading, isError, error } = useAdminList<Invoice>('/invoices/')
  const invoices = unwrapList<Invoice>(data)

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} — {(error as any)?.response?.data?.detail || 'Endpoint introuvable'}
      </div>
    )
  }

  return (
    <div>
      <AdminPageHeader kicker="Finance" title="Factures" subtitle="Toutes les factures générées par la plateforme" />

      {isLoading ? (
        <div className="py-10 text-muted">Chargement…</div>
      ) : invoices.length === 0 ? (
        <div className="store-empty"><h2>Aucune facture</h2><p>Les factures apparaîtront ici après les premières commandes.</p></div>
      ) : (
        <div className="border border-line overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-alt border-b border-line">
              <tr>
                <th className="text-left p-3 font-bold">N° Facture</th>
                <th className="text-left p-3 font-bold">Commande</th>
                <th className="text-left p-3 font-bold">Vendeur</th>
                <th className="text-left p-3 font-bold">Client</th>
                <th className="text-left p-3 font-bold">Montant</th>
                <th className="text-left p-3 font-bold">Date</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id} className="border-b border-line hover:bg-surface-alt">
                  <td className="p-3 font-mono font-medium">{inv.number || `INV-${inv.id}`}</td>
                  <td className="p-3 text-muted">{inv.order?.number || inv.order_number || '—'}</td>
                  <td className="p-3 text-muted">{inv.seller?.commercial_name || inv.seller_name || '—'}</td>
                  <td className="p-3 text-muted">{inv.client?.email || inv.client_email || '—'}</td>
                  <td className="p-3 font-bold">{inv.total || inv.amount || '—'} FDJ</td>
                  <td className="p-3 text-muted">
                    {inv.created_at ? new Date(inv.created_at).toLocaleDateString('fr-FR') : '—'}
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