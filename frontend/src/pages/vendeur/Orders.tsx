import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'
import { StatusPill } from '../../components/admin/StatusPill'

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

interface SubOrderDetail {
  id: number
  number: string
  status: string
  subtotal: string
  discount_total: string
  shipping_cost: string
  total: string
  commission_total: string
  seller_payout_total: string
  order_number: string | null
  customer_email: string | null
  shipping_address: Record<string, string> | null
  items: Array<{
    id: number
    product: number
    product_slug: string | null
    product_name: string
    variant_label: string
    quantity: number
    unit_price: string
    line_total: string
    measurements_snapshot: Record<string, unknown>
    measurements_text: string
  }>
  created_at: string
}

const FILTERS = [
  { value: '', label: 'Toutes' },
  { value: 'en_attente', label: 'En attente' },
  { value: 'en_preparation', label: 'En préparation' },
  { value: 'expediee', label: 'Expédiées' },
  { value: 'livree', label: 'Livrées' },
  { value: 'annulee', label: 'Annulées' },
]

export function SellerOrders() {
  const [filter, setFilter] = useState('')
  const [detailId, setDetailId] = useState<number | null>(null)

  const { data: orders = [], isLoading } = useQuery<SubOrderList[]>({
    queryKey: ['seller-orders', filter],
    queryFn: async () => {
      const qs = filter ? `?status=${filter}` : ''
      return (await api.get(`/seller/orders/${qs}`)).data
    },
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-4xl text-[#1B2B22]">Mes commandes</h1>
        <p className="text-sm text-[#6B7F73] mt-1">
          Toutes les commandes concernant vos produits. Cliquez sur une ligne pour voir le détail
          et les mesures de confection.
        </p>
      </div>

      <div className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`text-xs px-3 py-1.5 rounded-lg border transition ${
              filter === f.value
                ? 'bg-[#1F4D3A] text-white border-[#1F4D3A] font-semibold'
                : 'bg-white text-[#3C5547] border-[#DCE8E0] hover:border-[#3B8263]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-3xl overflow-hidden">
        {isLoading && (
          <div className="p-10 text-center text-sm text-[#6B7F73]">Chargement...</div>
        )}
        {!isLoading && orders.length === 0 && (
          <div className="p-16 text-center text-sm text-[#6B7F73]">
            {filter ? 'Aucune commande avec ce statut.' : 'Aucune commande pour le moment.'}
          </div>
        )}
        {!isLoading && orders.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-[#6B7F73] bg-[#F3F8F5] border-b border-[#E3EFE8]">
                  <th className="py-3 px-4 font-semibold">N°</th>
                  <th className="py-3 px-4 font-semibold">Client</th>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Art.</th>
                  <th className="py-3 px-4 font-semibold">Total</th>
                  <th className="py-3 px-4 font-semibold">Net vendeur</th>
                  <th className="py-3 px-4 font-semibold">Statut</th>
                  <th className="py-3 px-4"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF5F0]">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-[#F3F8F5] transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-[#1B2B22] text-xs">
                      {o.number}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#3C5547]">
                      {o.customer_email ?? '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#6B7F73]">
                      {fmtDate(o.created_at)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#3C5547]">{o.items_count}</td>
                    <td className="py-3.5 px-4 font-semibold text-xs text-[#1B2B22]">
                      {fmtEUR(o.total)}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-xs text-[#1F4D3A]">
                      {fmtEUR(o.seller_payout_total)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusPill status={o.status} gender="f" />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => setDetailId(o.id)}
                        className="text-xs font-semibold text-[#1F4D3A] hover:underline"
                      >
                        Voir →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {detailId !== null && (
        <OrderDetailModal id={detailId} onClose={() => setDetailId(null)} />
      )}
    </div>
  )
}

function OrderDetailModal({ id, onClose }: { id: number; onClose: () => void }) {
  const { data, isLoading } = useQuery<SubOrderDetail>({
    queryKey: ['seller-order-detail', id],
    queryFn: async () => (await api.get(`/seller/orders/${id}/`)).data,
  })

  return (
    <div className="fixed inset-0 bg-black/40 z-[100] flex items-start justify-center overflow-y-auto p-4">
      <div className="bg-white rounded-3xl w-full max-w-3xl my-8 shadow-2xl border border-[#E3EFE8]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E3EFE8]">
          <div>
            <h2 className="font-serif text-2xl text-[#1B2B22]">
              Commande {data?.number ?? '...'}
            </h2>
            {data?.order_number && (
              <p className="text-xs text-[#6B7F73] mt-0.5">
                Référence globale : {data.order_number}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[#F3F8F5] hover:bg-[#E3EFE8] text-[#3C5547] text-lg"
          >
            ✕
          </button>
        </div>

        {isLoading && (
          <div className="p-10 text-center text-sm text-[#6B7F73]">Chargement...</div>
        )}

        {data && (
          <div className="p-6 space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <span className="text-xs text-[#6B7F73]">Client</span>
                <div className="font-semibold text-sm text-[#1B2B22]">
                  {data.customer_email ?? '—'}
                </div>
              </div>
              <div>
                <span className="text-xs text-[#6B7F73]">Date</span>
                <div className="text-sm text-[#1B2B22]">{fmtDate(data.created_at)}</div>
              </div>
              <div>
                <span className="text-xs text-[#6B7F73]">Statut</span>
                <div className="mt-1">
                  <StatusPill status={data.status} gender="f" />
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1F4D3A] mb-3">
                Articles ({data.items.length})
              </h3>
              <div className="space-y-3">
                {data.items.map((it) => (
                  <div
                    key={it.id}
                    className="bg-[#F3F8F5] border border-[#E3EFE8] rounded-2xl p-4"
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="min-w-0">
                        <strong className="block text-sm text-[#1B2B22]">
                          {it.product_name}
                        </strong>
                        <small className="text-xs text-[#6B7F73]">
                          {it.variant_label || 'Sans variante'} · Qté {it.quantity}
                        </small>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-semibold text-sm text-[#1B2B22]">
                          {fmtEUR(it.line_total)}
                        </div>
                        <small className="text-[10px] text-[#6B7F73]">
                          {it.quantity} × {fmtEUR(it.unit_price)}
                        </small>
                      </div>
                    </div>

                    {it.measurements_text && (
                      <div className="mt-3 bg-white border border-[#DCE8E0] rounded-xl p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#1F4D3A] mb-1">
                          📏 Mesures pour confection
                        </div>
                        <div className="text-xs text-[#3C5547]">{it.measurements_text}</div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {data.shipping_address && Object.keys(data.shipping_address).length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#1F4D3A] mb-2">
                  Adresse de livraison
                </h3>
                <div className="bg-[#F3F8F5] border border-[#E3EFE8] rounded-2xl p-4 text-sm text-[#3C5547] space-y-0.5">
                  <div className="font-semibold text-[#1B2B22]">
                    {data.shipping_address.full_name}
                  </div>
                  <div>{data.shipping_address.line1}</div>
                  {data.shipping_address.line2 && <div>{data.shipping_address.line2}</div>}
                  <div>
                    {data.shipping_address.postal_code} {data.shipping_address.city}
                  </div>
                  <div>{data.shipping_address.country}</div>
                  {data.shipping_address.phone && (
                    <div className="text-xs text-[#6B7F73] pt-1">
                      📞 {data.shipping_address.phone}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="bg-[#EAF2ED] rounded-2xl p-4 space-y-2 text-sm">
              <Row label="Sous-total" value={fmtEUR(data.subtotal)} />
              {Number(data.discount_total) > 0 && (
                <Row label="Remise" value={`- ${fmtEUR(data.discount_total)}`} muted />
              )}
              <Row label="Livraison" value={fmtEUR(data.shipping_cost)} />
              <div className="border-t border-[#D0E1D7] my-2" />
              <Row label="Total client" value={fmtEUR(data.total)} bold />
              <Row
                label="Commission plateforme"
                value={`- ${fmtEUR(data.commission_total)}`}
                muted
              />
              <Row
                label="Votre net vendeur"
                value={fmtEUR(data.seller_payout_total)}
                accent
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function Row({
  label,
  value,
  bold,
  muted,
  accent,
}: {
  label: string
  value: string
  bold?: boolean
  muted?: boolean
  accent?: boolean
}) {
  return (
    <div className="flex items-center justify-between">
      <span
        className={`${muted ? 'text-[#6B7F73]' : 'text-[#3C5547]'} ${
          bold ? 'font-semibold' : ''
        }`}
      >
        {label}
      </span>
      <span
        className={`${
          accent
            ? 'text-[#1F4D3A] font-bold'
            : bold
            ? 'font-semibold text-[#1B2B22]'
            : 'text-[#3C5547]'
        } ${muted ? 'text-[#6B7F73]' : ''}`}
      >
        {value}
      </span>
    </div>
  )
}