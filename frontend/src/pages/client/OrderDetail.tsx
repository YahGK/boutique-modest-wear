import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'

interface OrderItem {
  id: number
  product_name: string
  variant_label?: string | null
  quantity: number
  unit_price: string
  line_total: string
}

interface SubOrder {
  id: number
  number: string
  seller_name?: string | null
  status: string
  total: string
  items: OrderItem[]
}

interface OrderDetail {
  id: number
  number: string
  status: string
  status_display?: string
  subtotal: string
  discount_total: string
  shipping_cost: string
  total: string
  created_at: string
  shipping_address?: Record<string, string> | null
  items?: OrderItem[]
  suborders?: SubOrder[]
}

export function ClientOrderDetail() {
  const { number } = useParams<{ number: string }>()
  const { data: order, isLoading, error } = useQuery<OrderDetail>({
    queryKey: ['client-order', number],
    queryFn: async () => (await api.get(`/orders/${number}/`)).data,
    enabled: !!number,
  })

  if (isLoading) return <p className="text-sm text-[#6B7F73]">Chargement...</p>
  if (error || !order) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-4 text-sm">
        Commande introuvable. <Link to="/compte/commandes" className="underline">Retour</Link>
      </div>
    )
  }

  const needsProof = ['en_attente_paiement', 'preuve_envoyee'].includes(order.status)

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <Link to="/compte/commandes" className="text-xs text-[#6B7F73] hover:underline">
            ← Mes commandes
          </Link>
          <h1 className="font-serif text-2xl text-[#1B2B22] mt-1">Commande {order.number}</h1>
          <p className="text-xs text-[#6B7F73] mt-0.5">
            {fmtDate(order.created_at)} · <span className="uppercase tracking-wider">{order.status_display ?? order.status}</span>
          </p>
        </div>
        <a
          href={`/api/orders/${order.number}/invoice/`}
          target="_blank"
          rel="noreferrer"
          className="border border-[#1F4D3A] text-[#1F4D3A] px-4 py-2 rounded-xl text-xs font-semibold hover:bg-[#1F4D3A] hover:text-white transition"
        >
          Télécharger la facture PDF
        </a>
      </div>

      {needsProof && (
        <Link
          to={`/commande/${order.number}/paiement`}
          className="block bg-[#FEF9C3] border border-[#FDE68A] text-[#854D0E] rounded-xl p-4 text-sm hover:bg-[#FEF3C7]"
        >
          Paiement en attente — <strong>envoyer ma preuve</strong>
        </Link>
      )}

      <div className="grid lg:grid-cols-[1.5fr_1fr] gap-5">
        <div className="space-y-4">
          {order.suborders && order.suborders.length > 0 ? (
            order.suborders.map((s) => (
              <div key={s.id} className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <strong className="text-sm text-[#1B2B22]">{s.seller_name ?? 'Boutique'}</strong>
                    <div className="text-[10px] text-[#6B7F73]">{s.number}</div>
                  </div>
                  <span className="text-[10px] uppercase tracking-wider bg-[#EAF2ED] text-[#1F4D3A] px-2 py-1 rounded-full">
                    {s.status}
                  </span>
                </div>
                <div className="space-y-2">
                  {s.items?.map((it) => (
                    <div key={it.id} className="flex justify-between text-xs border-t border-[#EEF5F0] pt-2">
                      <span>
                        {it.quantity} × {it.product_name}
                        {it.variant_label && ` (${it.variant_label})`}
                      </span>
                      <span className="font-semibold">{fmtEUR(it.line_total)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          ) : (
            <div className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-5">
              <div className="space-y-2">
                {order.items?.map((it) => (
                  <div key={it.id} className="flex justify-between text-xs border-b border-[#EEF5F0] pb-2 last:border-0">
                    <span>
                      {it.quantity} × {it.product_name}
                      {it.variant_label && ` (${it.variant_label})`}
                    </span>
                    <span className="font-semibold">{fmtEUR(it.line_total)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-5">
            <h2 className="font-serif text-base text-[#1B2B22] mb-3">Récapitulatif</h2>
            <div className="space-y-1.5 text-xs">
              <Row label="Sous-total" value={fmtEUR(order.subtotal)} />
              {Number(order.discount_total) > 0 && (
                <Row label="Remise" value={`− ${fmtEUR(order.discount_total)}`} green />
              )}
              <Row label="Livraison" value={fmtEUR(order.shipping_cost)} />
              <div className="border-t border-[#E3EFE8] pt-2 mt-2">
                <Row label="Total" value={fmtEUR(order.total)} bold />
              </div>
            </div>
          </div>

          {order.shipping_address && (
            <div className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-5">
              <h2 className="font-serif text-base text-[#1B2B22] mb-2">Livraison</h2>
              <div className="text-xs text-[#3C5547] leading-relaxed">
                {order.shipping_address.full_name}<br />
                {order.shipping_address.line1}<br />
                {order.shipping_address.postal_code} {order.shipping_address.city}<br />
                {order.shipping_address.country}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function Row({ label, value, bold, green }: { label: string; value: string; bold?: boolean; green?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? 'font-bold text-sm' : ''}`}>
      <span className={green ? 'text-[#64745c]' : 'text-[#6B7F73]'}>{label}</span>
      <span className={green ? 'text-[#64745c]' : 'text-[#1B2B22]'}>{value}</span>
    </div>
  )
}