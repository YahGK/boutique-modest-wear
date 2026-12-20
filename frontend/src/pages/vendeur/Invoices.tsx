import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'

interface SubOrderList {
  id: number
  number: string
  status: string
  total: string
  seller_payout_total: string
  order_number: string | null
  customer_email: string | null
  items_count: number
  created_at: string
}

const INVOICEABLE = ['livree', 'expediee', 'en_preparation', 'confirmee']

export function SellerInvoices() {
  const { data: orders = [], isLoading } = useQuery<SubOrderList[]>({
    queryKey: ['seller-orders-invoices'],
    queryFn: async () => (await api.get('/seller/orders/')).data,
  })

  const invoices = orders.filter((o) => INVOICEABLE.includes(o.status))
  const totalInvoiced = invoices.reduce((s, o) => s + Number(o.seller_payout_total), 0)

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-serif text-4xl text-[#1F2420] tracking-[-0.02em]">Factures</h1>
        <p className="text-sm text-[#6B7F73] mt-1">
          Historique de vos ventes facturées. Toutes les commandes livrées et payées.
        </p>
      </div>

      {/* Total */}
      <div className="bg-gradient-to-br from-[#1A3D2E] to-[#2A5843] text-white rounded-2xl p-6 flex items-center justify-between">
        <div>
          <div className="text-[10px] tracking-[0.18em] uppercase text-[#C9A96E] font-semibold">
            Total facturé (net vendeur)
          </div>
          <div className="font-serif text-4xl mt-1 tracking-[-0.02em]">
            {fmtEUR(totalInvoiced.toFixed(2))}
          </div>
          <div className="text-xs text-white/70 mt-1">
            {invoices.length} facture{invoices.length > 1 ? 's' : ''}
          </div>
        </div>
        <div className="text-5xl text-[#C9A96E]/30">⌗</div>
      </div>

      {/* Liste */}
      <div className="bg-white border border-[#1A3D2E]/[0.08] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(26,61,46,0.04)]">
        {isLoading && (
          <div className="p-10 text-center text-sm text-[#6B7F73]">Chargement…</div>
        )}
        {!isLoading && invoices.length === 0 && (
          <div className="p-16 text-center">
            <div className="text-[#C9A96E] text-3xl mb-3">⌗</div>
            <p className="text-sm text-[#6B7F73]">
              Aucune facture pour le moment.
            </p>
            <p className="text-xs text-[#A8A8A0] mt-1">
              Les factures apparaissent quand une commande est payée et confirmée.
            </p>
          </div>
        )}
        {!isLoading && invoices.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-[0.15em] text-[#6B7F73] bg-[#FAF9F5] border-b border-[#1A3D2E]/[0.06]">
                  <th className="py-3.5 px-5 font-semibold">N° Facture</th>
                  <th className="py-3.5 px-5 font-semibold">Client</th>
                  <th className="py-3.5 px-5 font-semibold">Date</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Total</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Net vendeur</th>
                  <th className="py-3.5 px-5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A3D2E]/[0.06]">
                {invoices.map((o) => (
                  <tr key={o.id} className="hover:bg-[#FAF9F5]/50 transition-colors">
                    <td className="py-4 px-5">
                      <div className="font-semibold text-[#1F2420] text-[13px]">{o.number}</div>
                      {o.order_number && (
                        <div className="text-[10px] text-[#6B7F73] mt-0.5">
                          Réf. {o.order_number}
                        </div>
                      )}
                    </td>
                    <td className="py-4 px-5 text-[12px] text-[#3C5547]">
                      {o.customer_email ?? '—'}
                    </td>
                    <td className="py-4 px-5 text-[12px] text-[#6B7F73]">
                      {fmtDate(o.created_at)}
                    </td>
                    <td className="py-4 px-5 text-right font-semibold text-[13px] text-[#1F2420]">
                      {fmtEUR(o.total)}
                    </td>
                    <td className="py-4 px-5 text-right font-semibold text-[13px] text-[#1A3D2E]">
                      {fmtEUR(o.seller_payout_total)}
                    </td>
                    <td className="py-4 px-5 text-right">
                      <a
                        href={`/api/orders/${o.order_number}/invoice/`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-semibold text-[#C9A96E] hover:underline"
                        title="Télécharger la facture PDF (commande globale)"
                      >
                        PDF ↗
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bg-[#FEF3C7] border border-[#FDE68A] rounded-xl p-4 text-xs text-[#854D0E]">
        <strong>Note :</strong> la facture PDF inclut tous les articles de la commande globale.
        Pour une facture détaillée par sous-commande vendeur, le module <em>Invoices</em> sera
        ajouté dans une prochaine mise à jour.
      </div>
    </div>
  )
}