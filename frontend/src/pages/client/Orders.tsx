import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'

interface OrderRow {
  id: number
  number: string
  status: string
  status_display?: string
  total: string
  created_at: string
}

export function ClientOrders() {
  const { data: orders = [], isLoading } = useQuery<OrderRow[]>({
    queryKey: ['client-orders'],
    queryFn: async () => {
      const r = await api.get('/orders/')
      return Array.isArray(r.data) ? r.data : r.data?.results ?? r.data?.value ?? []
    },
  })

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-serif text-2xl sm:text-3xl text-[#1B2B22]">Mes commandes</h1>
        <p className="text-sm text-[#6B7F73] mt-1">Suivez vos achats passés et en cours.</p>
      </div>

      {isLoading ? (
        <p className="text-sm text-[#6B7F73]">Chargement...</p>
      ) : orders.length === 0 ? (
        <div className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-12 text-center">
          <p className="text-sm text-[#6B7F73] mb-4">Vous n'avez encore passé aucune commande.</p>
          <Link to="/" className="inline-block bg-[#1F4D3A] text-white px-5 py-2 rounded-xl text-xs font-semibold">
            Découvrir la boutique
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <Link
              key={o.id}
              to={`/compte/commandes/${o.number}`}
              className="block bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-4 hover:border-[#3B8263] transition"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <strong className="text-base text-[#1B2B22]">{o.number}</strong>
                  <div className="text-[11px] text-[#6B7F73] mt-0.5">{fmtDate(o.created_at)}</div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-base font-bold text-[#1B2B22]">{fmtEUR(o.total)}</div>
                    <div className="text-[10px] uppercase tracking-wider text-[#6B7F73]">
                      {o.status_display ?? o.status}
                    </div>
                  </div>
                  <span className="text-[#1F4D3A] text-lg">→</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}