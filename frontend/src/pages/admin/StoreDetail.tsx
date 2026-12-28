import { useState, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'
import { StatusPill } from '../../components/admin/StatusPill'

interface StoreOverview {
  id: number
  slug: string
  name: string
  description: string
  logo_url: string | null
  is_active: boolean
  suspended_at: string | null
  suspension_reason: string
  created_at: string | null
  seller: {
    id: number
    commercial_name: string
    email: string
  } | null
}

interface StoreStats {
  total_orders: number
  total_revenue: string
  total_commission: string
  total_net: string
  pending_proofs: number
  pending_orders: number
  commissioned_orders: number
  pending_commission_orders: number
}

interface OrderRow {
  id: number
  number: string
  status: string
  total: string
  seller_payout_total: string
  commission_total: string
  order_number: string
  customer_email: string | null
  created_at: string
  proof_status: 'none' | 'en_attente' | 'accepte' | 'refuse'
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
    product_name: string
    product_image?: string | null
    variant_label: string
    quantity: number
    unit_price: string
    line_total: string
    measurements_text: string
  }>
  created_at: string
}

const STATUS_FILTERS = [
  { value: '', label: 'Tous les statuts' },
  { value: 'en_attente', label: 'En attente' },
  { value: 'en_preparation', label: 'En preparation' },
  { value: 'expediee', label: 'Expediees' },
  { value: 'livree', label: 'Livrees' },
  { value: 'annulee', label: 'Annulees' },
]

const PERIOD_FILTERS: Array<{ value: 'today' | 'week' | 'month' | 'all'; label: string }> = [
  { value: 'today', label: "Aujourd'hui" },
  { value: 'week', label: '7 jours' },
  { value: 'month', label: '30 jours' },
  { value: 'all', label: 'Tout' },
]

const PROOF_BADGE: Record<string, { label: string; cls: string }> = {
  none: { label: 'Aucune preuve', cls: 'bg-[#FAF9F5] text-[#6B7F73] border-[#E5E0D3]' },
  en_attente: { label: 'Preuve en attente', cls: 'bg-amber-50 text-amber-800 border-amber-300' },
  accepte: { label: 'Preuve acceptee', cls: 'bg-green-50 text-green-800 border-green-300' },
  refuse: { label: 'Preuve refusee', cls: 'bg-red-50 text-red-700 border-red-300' },
}

export function AdminStoreDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const qc = useQueryClient()
  const [periodFilter, setPeriodFilter] = useState<'today' | 'week' | 'month' | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState('')
  const [detailId, setDetailId] = useState<number | null>(null)
  const [messageOpen, setMessageOpen] = useState(false)
  const [suspendOpen, setSuspendOpen] = useState(false)

  const { data: store } = useQuery<StoreOverview>({
    queryKey: ['admin-store-overview', slug],
    queryFn: async () => (await api.get(`/admin/stores/${slug}/overview/`)).data,
    enabled: !!slug,
  })

  const { data: stats } = useQuery<StoreStats>({
    queryKey: ['admin-store-stats', slug, periodFilter],
    queryFn: async () => (await api.get(`/admin/stores/${slug}/stats/?period=${periodFilter}`)).data,
    enabled: !!slug,
  })

  const ordersQs = useMemo(() => {
    const params = new URLSearchParams()
    if (periodFilter !== 'all') params.set('period', periodFilter)
    if (statusFilter) params.set('status', statusFilter)
    const s = params.toString()
    return s ? `?${s}` : ''
  }, [periodFilter, statusFilter])

  const { data: orders = [], isLoading } = useQuery<OrderRow[]>({
    queryKey: ['admin-store-orders', slug, periodFilter, statusFilter],
    queryFn: async () => (await api.get(`/admin/stores/${slug}/orders/${ordersQs}`)).data,
    enabled: !!slug,
  })

  const activateMut = useMutation({
    mutationFn: async () => (await api.post(`/admin/stores/${slug}/activate/`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-store-overview', slug] }),
  })

  if (!store) {
    return <div className="p-6 text-sm text-[#6B7F73]">Chargement...</div>
  }

  return (
    <div className="space-y-6">
      <div>
        <Link to="/admin/boutiques" className="text-xs text-[#6B7F73] hover:text-[#C9A96E]">
          Retour aux boutiques
        </Link>
      </div>

      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-serif text-3xl text-[#1A3D2E]">{store.name}</h1>
            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded ${
              store.is_active ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'
            }`}>
              {store.is_active ? 'Active' : 'Suspendue'}
            </span>
          </div>
          <div className="text-xs text-[#6B7F73] mt-1">
            {store.seller ? (
              <>Vendeur : <strong>{store.seller.commercial_name}</strong> - {store.seller.email}</>
            ) : 'Vendeur inconnu'}
          </div>
          {!store.is_active && store.suspension_reason && (
            <div className="text-xs text-red-700 mt-1">Motif : {store.suspension_reason}</div>
          )}
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setMessageOpen(true)}
            className="text-xs font-semibold px-4 py-2 rounded-lg border border-[#1A3D2E] text-[#1A3D2E] hover:bg-[#1A3D2E] hover:text-white transition"
          >
            Message au vendeur
          </button>
          {store.is_active ? (
            <button
              onClick={() => setSuspendOpen(true)}
              className="text-xs font-semibold px-4 py-2 rounded-lg border border-[#B5484A] text-[#B5484A] hover:bg-red-50 transition"
            >
              Suspendre
            </button>
          ) : (
            <button
              onClick={() => {
                if (confirm(`Reactiver la boutique "${store.name}" ?`)) activateMut.mutate()
              }}
              disabled={activateMut.isPending}
              className="text-xs font-semibold px-4 py-2 rounded-lg bg-[#1A3D2E] text-white hover:bg-[#2A5741] disabled:opacity-50"
            >
              Reactiver
            </button>
          )}
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard label="Ventes realisees" value={stats.total_orders} hint={`${stats.commissioned_orders} acceptee(s)`} accent="neutral" />
          <KpiCard label="Chiffre d'affaires" value={fmtEUR(stats.total_revenue)} hint="Total clients" accent="gold" />
          <KpiCard label="Commission (10%)" value={fmtEUR(stats.total_commission)} hint="A reverser" accent="red" />
          <KpiCard label="Net vendeur" value={fmtEUR(stats.total_net)} hint="Garde par le vendeur" accent="green" />
        </div>
      )}

      {stats && (stats.pending_proofs > 0 || stats.pending_orders > 0) && (
        <div className="flex flex-wrap gap-3">
          {stats.pending_proofs > 0 && (
            <div className="flex-1 min-w-[240px] bg-amber-50 border border-amber-300 rounded-xl p-4">
              <div className="text-sm font-semibold text-amber-800">
                {stats.pending_proofs} preuve(s) en attente cote vendeur
              </div>
              <div className="text-xs text-amber-700 mt-1">Le vendeur doit valider ces preuves.</div>
            </div>
          )}
          {stats.pending_orders > 0 && (
            <div className="flex-1 min-w-[240px] bg-red-50 border border-red-300 rounded-xl p-4">
              <div className="text-sm font-semibold text-red-700">
                {stats.pending_orders} commande(s) sans preuve
              </div>
              <div className="text-xs text-red-600 mt-1">Les clientes n'ont pas envoye leur preuve.</div>
            </div>
          )}
        </div>
      )}

      <div className="bg-white border border-[#E5E0D3] rounded-2xl p-4 space-y-3">
        <div>
          <div className="text-[10px] uppercase tracking-[0.15em] text-[#6B7F73] font-semibold mb-2">Periode</div>
          <div className="flex flex-wrap gap-2">
            {PERIOD_FILTERS.map(f => (
              <button
                key={f.value}
                onClick={() => setPeriodFilter(f.value)}
                className={`text-xs px-3 py-1.5 rounded-lg border transition ${
                  periodFilter === f.value
                    ? 'bg-[#1A3D2E] text-white border-[#1A3D2E] font-semibold'
                    : 'bg-white text-[#3C5547] border-[#E5E0D3] hover:border-[#C9A96E]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-[0.15em] text-[#6B7F73] font-semibold mb-2">Statut</div>
          <div className="flex flex-wrap gap-2">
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
        </div>
      </div>

      <div className="bg-white border border-[#E5E0D3] rounded-2xl overflow-hidden">
        {isLoading && (
          <div className="p-10 text-center text-sm text-[#6B7F73]">Chargement...</div>
        )}
        {!isLoading && orders.length === 0 && (
          <div className="p-16 text-center text-sm text-[#6B7F73]">Aucune commande pour cette selection.</div>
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
                  <th className="py-3 px-4 font-semibold">Commission</th>
                  <th className="py-3 px-4 font-semibold">Net</th>
                  <th className="py-3 px-4 font-semibold">Preuve</th>
                  <th className="py-3 px-4 font-semibold">Statut</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDE4]">
                {orders.map(o => {
                  const badge = PROOF_BADGE[o.proof_status] || PROOF_BADGE.none
                  return (
                    <tr key={o.id} className="hover:bg-[#FAF9F5] transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-[#1A3D2E] text-xs">{o.number}</td>
                      <td className="py-3.5 px-4 text-xs text-[#3C5547]">{o.customer_email ?? '--'}</td>
                      <td className="py-3.5 px-4 text-xs text-[#6B7F73]">{fmtDate(o.created_at)}</td>
                      <td className="py-3.5 px-4 font-semibold text-xs text-[#1A3D2E]">{fmtEUR(o.total)}</td>
                      <td className="py-3.5 px-4 text-xs text-[#B5484A]">
                        {Number(o.commission_total) > 0 ? fmtEUR(o.commission_total) : '--'}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-xs text-[#C9A96E]">{fmtEUR(o.seller_payout_total)}</td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusPill status={o.status} gender="f" />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => setDetailId(o.id)}
                          className="text-xs font-semibold text-[#1A3D2E] hover:text-[#C9A96E]"
                        >
                          Voir
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {detailId !== null && <OrderDetailModal id={detailId} onClose={() => setDetailId(null)} />}
      {messageOpen && <MessageModal slug={slug!} storeName={store.name} onClose={() => setMessageOpen(false)} />}
      {suspendOpen && <SuspendModal slug={slug!} storeName={store.name} onClose={() => setSuspendOpen(false)} />}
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

function OrderDetailModal({ id, onClose }: { id: number; onClose: () => void }) {
  const { data, isLoading } = useQuery<SubOrderDetail>({
    queryKey: ['admin-suborder-detail', id],
    queryFn: async () => (await api.get(`/admin/stores/suborders/${id}/`)).data,
  })

  return (
    <div className="fixed inset-0 bg-black/40 z-[100] flex items-start justify-center overflow-y-auto p-4">
      <div className="bg-white rounded-3xl w-full max-w-3xl my-8 shadow-2xl border border-[#E5E0D3]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E0D3]">
          <div>
            <h2 className="font-serif text-2xl text-[#1A3D2E]">Commande {data?.number ?? '...'}</h2>
            {data?.order_number && <p className="text-xs text-[#6B7F73] mt-0.5">Reference : {data.order_number}</p>}
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-xl bg-[#FAF9F5] hover:bg-[#E5E0D3] text-[#3C5547] text-lg">X</button>
        </div>
        {isLoading && <div className="p-10 text-center text-sm text-[#6B7F73]">Chargement...</div>}
        {data && (
          <div className="p-6 space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div><span className="text-xs text-[#6B7F73]">Client</span><div className="font-semibold text-sm text-[#1A3D2E]">{data.customer_email ?? '--'}</div></div>
              <div><span className="text-xs text-[#6B7F73]">Date</span><div className="text-sm text-[#1A3D2E]">{fmtDate(data.created_at)}</div></div>
              <div><span className="text-xs text-[#6B7F73]">Statut</span><div className="mt-1"><StatusPill status={data.status} gender="f" /></div></div>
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
            {data.shipping_address && Object.keys(data.shipping_address).length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#1A3D2E] mb-2">Adresse de livraison</h3>
                <div className="bg-[#FAF9F5] border border-[#E5E0D3] rounded-2xl p-4 text-sm text-[#3C5547] space-y-0.5">
                  <div className="font-semibold text-[#1A3D2E]">{data.shipping_address.full_name}</div>
                  <div>{data.shipping_address.line1}</div>
                  {data.shipping_address.line2 && <div>{data.shipping_address.line2}</div>}
                  <div>{data.shipping_address.postal_code} {data.shipping_address.city}</div>
                  <div>{data.shipping_address.country}</div>
                  {data.shipping_address.phone && <div className="text-xs text-[#6B7F73] pt-1">{data.shipping_address.phone}</div>}
                </div>
              </div>
            )}
            <div className="bg-[#FAF9F5] border border-[#E5E0D3] rounded-2xl p-4 space-y-2 text-sm">
              <Row label="Sous-total" value={fmtEUR(data.subtotal)} />
              {Number(data.discount_total) > 0 && <Row label="Remise" value={`- ${fmtEUR(data.discount_total)}`} muted />}
              <Row label="Livraison" value={fmtEUR(data.shipping_cost)} />
              <div className="border-t border-[#E5E0D3] my-2" />
              <Row label="Total client" value={fmtEUR(data.total)} bold />
              <Row label="Commission plateforme" value={fmtEUR(data.commission_total)} muted />
              <Row label="Net vendeur" value={fmtEUR(data.seller_payout_total)} accent />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function MessageModal({ slug, storeName, onClose }: { slug: string; storeName: string; onClose: () => void }) {
  const [message, setMessage] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const sendMut = useMutation({
    mutationFn: async () => (await api.post(`/admin/stores/${slug}/message/`, { message })).data,
    onSuccess: () => { setSuccess(true); setError(null); setTimeout(() => onClose(), 1500) },
    onError: (e: any) => { setError(e?.response?.data?.detail || "Erreur.") },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!message.trim()) { setError('Le message ne peut pas etre vide.'); return }
    sendMut.mutate()
  }

  return (
    <div className="fixed inset-0 bg-black/40 z-[100] flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-[#E5E0D3]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E0D3]">
          <h2 className="font-serif text-xl text-[#1A3D2E]">Message au vendeur</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-[#FAF9F5] hover:bg-[#E5E0D3] text-[#3C5547]">X</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-[#FAF9F5] border border-[#E5E0D3] rounded-xl p-3 text-xs text-[#6B7F73]">
            Boutique : <strong className="text-[#1A3D2E]">{storeName}</strong>
          </div>
          {error && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-3 text-sm">{error}</div>}
          {success && <div className="bg-green-50 border border-green-200 text-green-800 rounded-lg p-3 text-sm">Message envoye.</div>}
          <div>
            <label className="block text-[10px] font-bold tracking-[0.16em] uppercase text-[#6B7F73] mb-2">Votre message</label>
            <textarea
              value={message}
              onChange={e => setMessage(e.target.value)}
              rows={5}
              placeholder="Bonjour, nous avons constate que..."
              className="w-full border border-[#E5E0D3] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#C9A96E] outline-none"
              disabled={sendMut.isPending || success}
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E0D3]">
            <button type="button" onClick={onClose} disabled={sendMut.isPending}
              className="px-5 py-2 rounded-lg border border-[#E5E0D3] text-sm font-semibold text-[#3C5547] hover:border-[#C9A96E] disabled:opacity-50">
              Annuler
            </button>
            <button type="submit" disabled={sendMut.isPending || success}
              className="px-5 py-2 rounded-lg bg-[#1A3D2E] text-white text-sm font-semibold hover:bg-[#2A5741] disabled:opacity-50">
              {sendMut.isPending ? 'Envoi...' : success ? 'Envoye' : 'Envoyer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function SuspendModal({ slug, storeName, onClose }: { slug: string; storeName: string; onClose: () => void }) {
  const qc = useQueryClient()
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const suspendMut = useMutation({
    mutationFn: async () => (await api.post(`/admin/stores/${slug}/suspend/`, { reason })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-store-overview', slug] })
      onClose()
    },
    onError: (e: any) => { setError(e?.response?.data?.detail || "Erreur.") },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!reason.trim()) { setError('Le motif est obligatoire.'); return }
    suspendMut.mutate()
  }

  return (
    <div className="fixed inset-0 bg-black/40 z-[100] flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-[#E5E0D3]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E0D3]">
          <h2 className="font-serif text-xl text-[#B5484A]">Suspendre la boutique</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-[#FAF9F5] hover:bg-[#E5E0D3] text-[#3C5547]">X</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-3 text-xs">
            La boutique <strong>{storeName}</strong> sera suspendue. Ses produits ne seront plus visibles.
          </div>
          {error && <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-3 text-sm">{error}</div>}
          <div>
            <label className="block text-[10px] font-bold tracking-[0.16em] uppercase text-[#6B7F73] mb-2">Motif de suspension *</label>
            <textarea
              value={reason}
              onChange={e => setReason(e.target.value)}
              rows={4}
              placeholder="Ex. : Preuves non verifiees, comportement suspect..."
              className="w-full border border-[#E5E0D3] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#C9A96E] outline-none"
              disabled={suspendMut.isPending}
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E0D3]">
            <button type="button" onClick={onClose} disabled={suspendMut.isPending}
              className="px-5 py-2 rounded-lg border border-[#E5E0D3] text-sm font-semibold text-[#3C5547] hover:border-[#C9A96E] disabled:opacity-50">
              Annuler
            </button>
            <button type="submit" disabled={suspendMut.isPending}
              className="px-5 py-2 rounded-lg bg-[#B5484A] text-white text-sm font-semibold hover:bg-red-800 disabled:opacity-50">
              {suspendMut.isPending ? 'Suspension...' : 'Confirmer la suspension'}
            </button>
          </div>
        </form>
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