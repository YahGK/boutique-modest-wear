import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'

interface Invoice {
  id: number
  number?: string
  order_number?: string
  amount?: string
  total?: string
  pdf_url?: string
  created_at: string
  status?: string
}

export function ClientInvoices() {
  const { data: list = [], isLoading } = useQuery<Invoice[]>({
    queryKey: ['client-invoices'],
    queryFn: async () => {
      const r = await api.get('/invoices/')
      return Array.isArray(r.data) ? r.data : r.data?.results ?? r.data?.value ?? []
    },
  })

  return (
    <div>
      <h1 className="font-serif text-2xl text-[#1B2B22] mb-1">Mes factures</h1>
      <p className="text-sm text-[#6B7F73] mb-6">Téléchargez vos factures PDF.</p>

      {isLoading ? (
        <p className="text-sm text-[#6B7F73]">Chargement...</p>
      ) : list.length === 0 ? (
        <div className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-8 text-center text-sm text-[#6B7F73]">
          Aucune facture disponible.
        </div>
      ) : (
        <div className="space-y-2">
          {list.map((inv) => (
            <div
              key={inv.id}
              className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-4 flex items-center justify-between gap-3 flex-wrap"
            >
              <div>
                <strong className="text-sm text-[#1B2B22]">
                  {inv.number ?? inv.order_number ?? `Facture #${inv.id}`}
                </strong>
                <div className="text-[11px] text-[#6B7F73] mt-0.5">
                  {fmtDate(inv.created_at)}
                  {(inv.amount || inv.total) && ` · ${fmtEUR(inv.amount ?? inv.total)}`}
                </div>
              </div>
              <a
                href={inv.pdf_url ?? (inv.order_number ? `/api/orders/${inv.order_number}/invoice/` : '#')}
                target="_blank"
                rel="noreferrer"
                className="border border-[#1F4D3A] text-[#1F4D3A] px-4 py-2 rounded-xl text-xs font-semibold hover:bg-[#1F4D3A] hover:text-white transition"
              >
                Télécharger PDF
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}