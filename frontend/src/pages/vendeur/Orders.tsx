import { useState, useMemo } from 'react'
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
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
  proof_status?: 'none' | 'en_attente' | 'accepte' | 'refuse'
  proof_id?: number | null
  has_pending_proof?: boolean
  has_accepted_proof?: boolean
  order_status?: string | null
  order_id?: number | null
}

interface OrdersStats {
  total_orders: number
  total_revenue: string
  total_commission: string
  total_net: string
  pending_proofs: number
  pending_orders: number
  commissioned_orders: number
  pending_commission_orders: number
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
    product_image?: string | null
    variant_label: string
    quantity: number
    unit_price: string
    line_total: string
    measurements_snapshot: Record<string, unknown>
    measurements_text: string
  }>
  created_at: string
}

interface PaymentProof {
  id: number
  payment_id: number
  order_id: number
  order_number: string
  order_status: string
  order_total: string
  customer_email: string | null
  amount: string
  method: string
  method_name: string
  file_url: string
  note: string
  status: 'en_attente' | 'accepte' | 'refuse'
  status_display: string
  rejection_reason: string
  uploaded_at: string | null
  verified_at: string | null
  verified_by_email: string | null
}

const STATUS_FILTERS = [
  { value: '', label: 'Tous les statuts' },
  { value: 'en_attente', label: 'En attente' },
  { value: 'en_preparation', label: 'En preparation' },
  { value: 'expediee', label: 'Expediees' },
  { value: 'livree', label: 'Livrees' },
  { value: 'annulee', label: 'Annulees' },
]

const NEXT_STATUS: Record<string, Array<{ value: string; label: string }>> = {
  en_attente: [
    { value: 'en_preparation', label: 'Demarrer preparation' },
    { value: 'annulee', label: 'Annuler' },
  ],
  en_preparation: [
    { value: 'expediee', label: 'Marquer expediee' },
    { value: 'annulee', label: 'Annuler' },
  ],
  expediee: [
    { value: 'livree', label: 'Marquer livree' },
  ],
}

const PROOF_BADGE: Record<string, { label: string; cls: string }> = {
  none: { label: 'Aucune preuve', cls: 'bg-[#FAF9F5] text-[#6B7F73] border-[#E5E0D3]' },
  en_attente: { label: 'Preuve a verifier', cls: 'bg-amber-50 text-amber-800 border-amber-300' },
  accepte: { label: 'Preuve acceptee', cls: 'bg-green-50 text-green-800 border-green-300' },
  refuse: { label: 'Preuve refusee', cls: 'bg-red-50 text-red-700 border-red-300' },
}

export function SellerOrders() {
  const [tab, setTab] = useState<'orders' | 'proofs'>('orders')
  const [statusFilter, setStatusFilter] = useState('')
  const [detailId, setDetailId] = useState<number | null>(null)

  const { data: orders = [], isLoading } = useQuery<SubOrderList[]>({
    queryKey: ['seller-orders', statusFilter],
    queryFn: async () => {
      const qs = statusFilter ? `?status=${statusFilter}` : ''
      return (await api.get(`/seller/orders/${qs}`)).data
    },
  })

  const { data: stats } = useQuery<OrdersStats>({
    queryKey: ['seller-orders-stats'],
    queryFn: async () => (await api.get('/seller/orders/stats/')).data,
  })

  const { data: proofs = [], isLoading: proofsLoading } = useQuery<PaymentProof[]>({
    queryKey: ['seller-payment-proofs'],
    queryFn: async () => (await api.get('/seller/payments/proofs/')).data,
  })

  const pendingProofs = useMemo(
    () => proofs.filter(p => p.status === 'en_attente'),
    [proofs]
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-4xl text-[#1A3D2E]">Mes commandes</h1>
        <p className="text-sm text-[#6B7F73] mt-1">
          Verifiez les preuves de paiement de vos clientes et suivez vos commandes.
        </p>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard label="Ventes" value={stats.total_orders} hint={`${stats.commissioned_orders} validee(s)`} accent="neutral" />
          <KpiCard label="Chiffre d'affaires" value={fmtEUR(stats.total_revenue)} hint="Total clients" accent="gold" />
          <KpiCard label="Commission (10%)" value={fmtEUR(stats.total_commission)} hint="A reverser" accent="red" />
          <KpiCard label="Net vendeur" value={fmtEUR(stats.total_net)} hint="Ce que vous gardez" accent="green" />
        </div>
      )}

      {stats && (stats.pending_proofs > 0 || stats.pending_orders > 0) && (
        <div className="flex flex-wrap gap-3">
          {stats.pending_proofs > 0 && (
            <div className="flex-1 min-w-[240px] bg-amber-50 border border-amber-300 rounded-xl p-4">
              <div className="text-sm font-semibold text-amber-800">
                {stats.pending_proofs} preuve{stats.pending_proofs > 1 ? 's' : ''} en attente
              </div>
              <div className="text-xs text-amber-700 mt-1">
                Verifiez la preuve et acceptez/refusez.
              </div>
            </div>
          )}
          {stats.pending_orders > 0 && (
            <div className="flex-1 min-w-[240px] bg-red-50 border border-red-300 rounded-xl p-4">
              <div className="text-sm font-semibold text-red-700">
                {stats.pending_orders} commande{stats.pending_orders > 1 ? 's' : ''} sans preuve
              </div>
              <div className="text-xs text-red-600 mt-1">
                La cliente n'a pas encore envoye sa preuve.
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex gap-1 border-b border-[#E5E0D3]">
        <button
          onClick={() => setTab('orders')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition ${
            tab === 'orders'
              ? 'border-[#C9A96E] text-[#1A3D2E]'
              : 'border-transparent text-[#6B7F73] hover:text-[#1A3D2E]'
          }`}
        >
          Commandes ({orders.length})
        </button>
        <button
          onClick={() => setTab('proofs')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition ${
            tab === 'proofs'
              ? 'border-[#C9A96E] text-[#1A3D2E]'
              : 'border-transparent text-[#6B7F73] hover:text-[#1A3D2E]'
          }`}
        >
          Preuves de paiement
          {pendingProofs.length > 0 && (
            <span className="ml-1.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#C9A96E] text-[#1A3D2E] text-[10px] font-bold">
              {pendingProofs.length}
            </span>
          )}
        </button>
      </div>

      {tab === 'orders' && (
        <OrdersTab
          orders={orders}
          isLoading={isLoading}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          onDetail={setDetailId}
        />
      )}

      {tab === 'proofs' && <ProofsTab proofs={proofs} isLoading={proofsLoading} />}

      {detailId !== null && (
        <OrderDetailModal id={detailId} onClose={() => setDetailId(null)} proofs={proofs} />
      )}
    </div>
  )
}

function KpiCard({
  label, value, hint, accent,
}: {
  label: string
  value: string | number
  hint?: string
  accent: 'neutral' | 'gold' | 'red' | 'green'
}) {
  const topBar = {
    neutral: 'bg-[#6B7F73]',
    gold: 'bg-[#C9A96E]',
    red: 'bg-[#B5484A]',
    green: 'bg-[#166534]',
  }[accent]

  return (
    <div className="relative bg-white border border-[#E5E0D3] rounded-2xl p-5 overflow-hidden">
      <div className={`absolute top-0 left-0 right-0 h-[3px] ${topBar}`} />
      <div className="text-[10px] uppercase tracking-[0.15em] text-[#6B7F73] font-semibold mb-2">{label}</div>
      <div className="font-serif text-2xl text-[#1A3D2E] leading-none">{value}</div>
      {hint && <div className="text-[11px] text-[#6B7F73] mt-2">{hint}</div>}
    </div>
  )
}

function OrdersTab({
  orders, isLoading, statusFilter, setStatusFilter, onDetail,
}: {
  orders: SubOrderList[]
  isLoading: boolean
  statusFilter: string
  setStatusFilter: (v: string) => void
  onDetail: (id: number) => void
}) {
  const qc = useQueryClient()

  const statusMut = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) =>
      (await api.patch(`/seller/suborders/${id}/status/`, { status })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seller-orders'] })
      qc.invalidateQueries({ queryKey: ['seller-orders-stats'] })
    },
  })

  return (
    <>
      <div className="bg-white border border-[#E5E0D3] rounded-2xl p-4 flex flex-wrap gap-2">
        {STATUS_FILTERS.map(f => (
          <button
            key={f.value}
            onClick={() => setStatusFilter(f.value)}
            className={`text-xs px-3 py-1.5 rounded-lg border transition ${
              statusFilter === f.value
                ? 'bg-[#1A3D2E] text-white border-[#1A3D2E] font-semibold'
                : 'bg-white text-[#3C5547] border-[#E5E0D3] hover:border-[#C9A96E]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-[#E5E0D3] rounded-2xl overflow-hidden">
        {isLoading && <div className="p-10 text-center text-sm text-[#6B7F73]">Chargement...</div>}
        {!isLoading && orders.length === 0 && (
          <div className="p-16 text-center text-sm text-[#6B7F73]">Aucune commande.</div>
        )}
        {!isLoading && orders.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-[0.15em] text-[#6B7F73] bg-[#FAF9F5] border-b border-[#E5E0D3]">
                  <th className="py-3 px-4 font-semibold">N°</th>
                  <th className="py-3 px-4 font-semibold">Client</th>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Total</th>
                  <th className="py-3 px-4 font-semibold">Net</th>
                  <th className="py-3 px-4 font-semibold">Preuve</th>
                  <th className="py-3 px-4 font-semibold">Statut</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDE4]">
                {orders.map(o => {
                  const badge = PROOF_BADGE[o.proof_status || 'none'] || PROOF_BADGE.none
                  return (
                    <tr key={o.id} className="hover:bg-[#FAF9F5] transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-[#1A3D2E] text-xs">{o.number}</td>
                      <td className="py-3.5 px-4 text-xs text-[#3C5547]">{o.customer_email ?? '--'}</td>
                      <td className="py-3.5 px-4 text-xs text-[#6B7F73]">{fmtDate(o.created_at)}</td>
                      <td className="py-3.5 px-4 font-semibold text-xs text-[#1A3D2E]">{fmtEUR(o.total)}</td>
                      <td className="py-3.5 px-4 font-semibold text-xs text-[#C9A96E]">{fmtEUR(o.seller_payout_total)}</td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4"><StatusPill status={o.status} gender="f" /></td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2 flex-wrap">
                          <button
                            onClick={() => onDetail(o.id)}
                            className="text-xs font-semibold text-[#1A3D2E] hover:text-[#C9A96E]"
                          >
                            Voir
                          </button>
                          {(NEXT_STATUS[o.status] || []).length > 0 && (
                            <select
                              value=""
                              onChange={(e) => {
                                const val = e.target.value
                                if (!val) return
                                const label = NEXT_STATUS[o.status].find(n => n.value === val)?.label || val
                                if (confirm(`Changer le statut de ${o.number} en "${label}" ?`)) {
                                  statusMut.mutate({ id: o.id, status: val })
                                }
                              }}
                              disabled={statusMut.isPending}
                              className="text-[11px] border border-[#E5E0D3] rounded px-2 py-1 bg-white text-[#1A3D2E] hover:border-[#C9A96E] cursor-pointer disabled:opacity-50"
                            >
                              <option value="">Changer...</option>
                              {NEXT_STATUS[o.status].map(ns => (
                                <option key={ns.value} value={ns.value}>{ns.label}</option>
                              ))}
                            </select>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}

function ProofsTab({ proofs, isLoading }: { proofs: PaymentProof[]; isLoading: boolean }) {
  const qc = useQueryClient()

  const acceptMut = useMutation({
    mutationFn: async (id: number) =>
      (await api.post(`/seller/payments/proofs/${id}/accept/`)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seller-payment-proofs'] })
      qc.invalidateQueries({ queryKey: ['seller-orders'] })
      qc.invalidateQueries({ queryKey: ['seller-orders-stats'] })
    },
  })

  const refuseMut = useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason: string }) =>
      (await api.post(`/seller/payments/proofs/${id}/refuse/`, { reason })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seller-payment-proofs'] })
      qc.invalidateQueries({ queryKey: ['seller-orders'] })
      qc.invalidateQueries({ queryKey: ['seller-orders-stats'] })
    },
  })

  const viewFile = async (proofId: number) => {
    try {
      const response = await api.get(`/payments/proofs/${proofId}/file/`, {
        responseType: 'blob',
      })
      const blob = response.data as Blob
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank')
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch {
      alert('Impossible de charger le fichier.')
    }
  }

  const handleRefuse = (proof: PaymentProof) => {
    const reason = prompt(`Motif de refus pour la preuve de ${proof.order_number} :`, '')
    if (reason && reason.trim()) {
      refuseMut.mutate({ id: proof.id, reason: reason.trim() })
    }
  }

  if (isLoading) {
    return <div className="bg-white border border-[#E5E0D3] rounded-2xl p-10 text-center text-sm text-[#6B7F73]">Chargement...</div>
  }
  if (proofs.length === 0) {
    return (
      <div className="bg-white border border-[#E5E0D3] rounded-2xl p-16 text-center">
        <p className="text-sm text-[#6B7F73]">Aucune preuve de paiement recue.</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {proofs.map(p => {
        const isPending = p.status === 'en_attente'
        return (
          <div key={p.id} className="relative bg-white border border-[#E5E0D3] rounded-2xl p-5 overflow-hidden">
            <div className={`absolute top-0 left-0 right-0 h-[2px] ${
              p.status === 'accepte' ? 'bg-[#166534]'
              : p.status === 'refuse' ? 'bg-[#B5484A]'
              : 'bg-[#C9A96E]'
            }`} />

            <div className="flex items-start justify-between gap-4 flex-wrap mb-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <strong className="text-sm text-[#1A3D2E]">Commande {p.order_number}</strong>
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                    p.status === 'accepte' ? 'bg-green-50 text-green-800 border-green-300'
                    : p.status === 'refuse' ? 'bg-red-50 text-red-800 border-red-300'
                    : 'bg-amber-50 text-amber-800 border-amber-300'
                  }`}>{p.status_display}</span>
                </div>
                <div className="text-xs text-[#6B7F73] mt-1">
                  {p.customer_email || '--'} - {fmtDate(p.uploaded_at)}
                </div>
              </div>
              <div className="text-right">
                <div className="font-serif text-xl text-[#1A3D2E]">{fmtEUR(p.amount)}</div>
                <div className="text-[10px] uppercase tracking-wider text-[#6B7F73]">{p.method_name}</div>
              </div>
            </div>

            {p.note && (
              <div className="bg-[#FAF9F5] border border-[#E5E0D3] rounded-lg p-3 mb-3 text-xs text-[#3C5547]">
                <span className="text-[#6B7F73]">Note cliente :</span> {p.note}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 flex-wrap">
              <button
                onClick={() => viewFile(p.id)}
                className="text-xs font-semibold text-[#1A3D2E] hover:text-[#C9A96E] underline decoration-[#C9A96E] underline-offset-4"
              >
                Voir le fichier
              </button>
              {isPending && (
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      if (confirm(`Accepter le paiement de ${p.order_number} (${fmtEUR(p.amount)}) ?`)) {
                        acceptMut.mutate(p.id)
                      }
                    }}
                    disabled={acceptMut.isPending || refuseMut.isPending}
                    className="text-xs font-semibold px-4 py-2 rounded-lg bg-[#1A3D2E] text-white hover:bg-[#2A5741] disabled:opacity-50"
                  >
                    Accepter
                  </button>
                  <button
                    onClick={() => handleRefuse(p)}
                    disabled={acceptMut.isPending || refuseMut.isPending}
                    className="text-xs font-semibold px-4 py-2 rounded-lg border border-[#B5484A] text-[#B5484A] hover:bg-red-50 disabled:opacity-50"
                  >
                    Refuser
                  </button>
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function OrderDetailModal({ id, onClose, proofs }: { id: number; onClose: () => void; proofs: PaymentProof[] }) {
  const { data, isLoading } = useQuery<SubOrderDetail>({
    queryKey: ['seller-order-detail', id],
    queryFn: async () => (await api.get(`/seller/orders/${id}/`)).data,
  })

  const orderProofs = data ? proofs.filter(p => p.order_number === data.order_number) : []

  return (
    <div className="fixed inset-0 bg-black/40 z-[100] flex items-start justify-center overflow-y-auto p-4">
      <div className="bg-white rounded-3xl w-full max-w-3xl my-8 shadow-2xl border border-[#E5E0D3]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E0D3]">
          <h2 className="font-serif text-2xl text-[#1A3D2E]">Commande {data?.number ?? '...'}</h2>
          <button onClick={onClose} className="w-9 h-9 rounded-xl bg-[#FAF9F5] hover:bg-[#E5E0D3] text-[#3C5547] text-lg">X</button>
        </div>
        {isLoading && <div className="p-10 text-center text-sm text-[#6B7F73]">Chargement...</div>}
        {data && (
          <div className="p-6 space-y-6">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1A3D2E] mb-3">Preuve de paiement</h3>
              {orderProofs.length === 0 ? (
                <div className="bg-[#FAF9F5] border border-[#E5E0D3] rounded-xl p-4 text-xs text-[#6B7F73]">
                  Aucune preuve envoyee.
                </div>
              ) : (
                <div className="space-y-2">
                  {orderProofs.map(p => (
                    <div key={p.id} className="flex items-center justify-between gap-3 bg-[#FAF9F5] border border-[#E5E0D3] rounded-xl p-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#1A3D2E]">{p.method_name} - {fmtEUR(p.amount)}</div>
                        <div className="text-[10px] text-[#6B7F73] mt-0.5">{p.status_display} - {fmtDate(p.uploaded_at)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1A3D2E] mb-3">Articles ({data.items.length})</h3>
              <div className="space-y-3">
                {data.items.map(it => (
                  <div key={it.id} className="bg-[#FAF9F5] border border-[#E5E0D3] rounded-2xl p-4">
                    <div className="flex items-start gap-3 mb-2">
                      {it.product_image ? (
                        <img src={it.product_image} alt={it.product_name} className="w-16 h-20 object-cover rounded-lg border border-[#E5E0D3] bg-white shrink-0" />
                      ) : (
                        <div className="w-16 h-20 rounded-lg bg-[#E5E0D3] shrink-0 grid place-items-center text-[#6B7F73] text-[10px]">N/A</div>
                      )}
                      <div className="flex-1 min-w-0">
                        <strong className="block text-sm text-[#1A3D2E]">{it.product_name}</strong>
                        <small className="text-xs text-[#6B7F73]">{it.variant_label || 'Sans variante'} - Qte {it.quantity}</small>
                        <div className="text-xs font-semibold text-[#1A3D2E] mt-1">{fmtEUR(it.line_total)}</div>
                      </div>
                    </div>
                    {it.measurements_text && (
                      <div className="mt-3 bg-white border border-[#E5E0D3] rounded-xl p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#1A3D2E] mb-1">Mesures</div>
                        <div className="text-xs text-[#3C5547]">{it.measurements_text}</div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#FAF9F5] border border-[#E5E0D3] rounded-2xl p-4 space-y-2 text-sm">
              <Row label="Sous-total" value={fmtEUR(data.subtotal)} />
              <Row label="Livraison" value={fmtEUR(data.shipping_cost)} />
              <div className="border-t border-[#E5E0D3] my-2" />
              <Row label="Total client" value={fmtEUR(data.total)} bold />
              <Row label="Commission" value={`- ${fmtEUR(data.commission_total)}`} muted />
              <Row label="Votre net" value={fmtEUR(data.seller_payout_total)} accent />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function Row({ label, value, bold, muted, accent }: { label: string; value: string; bold?: boolean; muted?: boolean; accent?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className={`${muted ? 'text-[#6B7F73]' : 'text-[#3C5547]'} ${bold ? 'font-semibold' : ''}`}>{label}</span>
      <span className={`${accent ? 'text-[#C9A96E] font-bold' : bold ? 'font-semibold text-[#1A3D2E]' : 'text-[#3C5547]'} ${muted ? 'text-[#6B7F73]' : ''}`}>{value}</span>
    </div>
  )
}