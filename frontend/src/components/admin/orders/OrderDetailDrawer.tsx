import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../../../lib/api'

interface Shop {
  shop_id: number | null
  shop_name: string
  seller_id: number | null
  seller_name: string
  seller_manager: string
  seller_email: string
  seller_phone: string
  address: string
  phone: string
  city: string
}

interface OrderItem {
  id: number
  product: number
  product_slug: string | null
  product_name: string
  product_image: string | null
  sku: string
  size: string
  color: string
  category: string
  occasion: string
  variant_label: string
  quantity: number
  unit_price: string
  line_total: string
  measurements_snapshot: Record<string, any>
  measurements_text: string
}

interface SubOrder {
  id: number
  number: string
  seller: number | null
  seller_name: string
  shop: Shop
  status: string
  status_display: string
  subtotal: string
  discount_total: string
  shipping_cost: string
  total: string
  commission_total: string
  seller_payout_total: string
  items: OrderItem[]
}

interface PaymentInfo {
  id: number
  method: string
  method_display: string
  amount: string
  note: string
  payment_method_name?: string | null
  payment_method_account_number?: string | null
  payment_method_account_name?: string | null
}

interface PaymentProof {
  id: number
  status: string
  status_display: string
  note: string
  rejection_reason: string
  file_url: string
  uploaded_at: string | null
  verified_at: string | null
  verified_by_email: string | null
}

interface StatusEvent {
  id: number
  from_status: string
  to_status: string
  note: string
  changed_by_email: string | null
  created_at: string | null
}

interface OrderDetail {
  id: number
  number: string
  status: string
  status_display: string
  currency: string
  user_email: string | null
  client_name: string | null
  client_phone: string | null
  subtotal: string
  discount_total: string
  shipping_cost: string
  total: string
  shipping_address_snapshot: Record<string, any> | null
  internal_note: string
  suborders: SubOrder[]
  items: OrderItem[]
  payment_info: PaymentInfo | null
  payment_proofs: PaymentProof[]
  status_history: StatusEvent[]
  created_at: string
  updated_at: string
  paid_at: string | null
  shipped_at: string | null
  delivered_at: string | null
  cancelled_at: string | null
}

const STATUS_STYLES: Record<string, string> = {
  en_attente_paiement: 'bg-amber-50 text-amber-800 border-amber-300',
  preuve_envoyee: 'bg-blue-50 text-blue-800 border-blue-300',
  paiement_verifie: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  en_preparation: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  expediee: 'bg-indigo-50 text-indigo-800 border-indigo-300',
  livree: 'bg-green-50 text-green-800 border-green-300',
  annulee: 'bg-red-50 text-red-700 border-red-300',
  remboursee: 'bg-orange-50 text-orange-800 border-orange-300',
}

const NEXT_ACTION: Record<string, { label: string; next: string } | null> = {
  en_attente_paiement: null,
  preuve_envoyee: null,
  paiement_verifie: { label: 'Passer en préparation', next: 'en_preparation' },
  en_preparation: { label: 'Marquer expédiée', next: 'expediee' },
  expediee: { label: 'Marquer livrée', next: 'livree' },
  livree: null,
  annulee: null,
  remboursee: null,
}

const MEASUREMENT_LABELS: Record<string, string> = {
  height_cm: 'Hauteur',
  chest_cm: 'Tour de poitrine',
  waist_cm: 'Tour de taille',
  hips_cm: 'Tour de hanches',
  shoulder_width_cm: 'Épaules',
  sleeve_length_cm: 'Longueur manche',
  child_age: 'Âge enfant',
  child_height_cm: 'Taille enfant',
}

function fmtFDJ(v: string | number | null | undefined): string {
  if (v === undefined || v === null || v === '') return '—'
  const n = typeof v === 'string' ? parseFloat(v) : v
  if (isNaN(n)) return '—'
  return `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} FDJ`
}

function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function hasMeasurements(snapshot: Record<string, any> | null | undefined): boolean {
  if (!snapshot) return false
  if (snapshot.mode === 'standard') return false
  return Object.keys(snapshot).some(k => !['mode', 'profile_name'].includes(k) && snapshot[k] != null && snapshot[k] !== '')
}

function renderMeasurements(snapshot: Record<string, any>, text: string): string[] {
  if (text) return [text]
  const out: string[] = []
  for (const [k, v] of Object.entries(snapshot)) {
    if (['mode', 'profile_name', 'is_child'].includes(k)) continue
    if (v == null || v === '') continue
    const label = MEASUREMENT_LABELS[k] || k
    out.push(`${label} : ${v}${typeof v === 'number' ? ' cm' : ''}`)
  }
  return out
}

// ─── Sous-composants ────────────────────────────────────

function StatusBadge({ status, label }: { status: string; label: string }) {
  const cls = STATUS_STYLES[status] || 'bg-surface-alt text-ink border-line'
  return (
    <span className={`inline-block px-2 py-0.5 text-[10px] font-bold uppercase tracking-[.1em] border ${cls}`}>
      {label}
    </span>
  )
}

function SectionTitle({ num, title, sub }: { num?: string; title: string; sub?: string }) {
  return (
    <div className="flex items-start gap-3 pb-3 border-b border-line mb-4">
      {num && (
        <span className="w-7 h-7 border border-accent text-accent-dark grid place-items-center text-[10px] font-bold flex-shrink-0">
          {num}
        </span>
      )}
      <div>
        <h3 className="font-display text-[17px] leading-tight">{title}</h3>
        {sub && <p className="text-[11px] text-muted mt-1">{sub}</p>}
      </div>
    </div>
  )
}

function ShopCard({ sub, defaultOpen }: { sub: SubOrder; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(!!defaultOpen)
  const shop = sub.shop
  const itemCount = sub.items.reduce((s, it) => s + it.quantity, 0)

  return (
    <div className="border border-line bg-surface">
      {/* Header boutique */}
      <div className="p-4 border-b border-line">
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold tracking-[.18em] uppercase text-accent-dark mb-1">
              Boutique {shop.shop_id ? `#${shop.shop_id}` : ''}
            </div>
            <h4 className="font-display text-[18px] leading-tight truncate">{shop.shop_name}</h4>
            <div className="text-[11px] text-muted mt-1">
              {shop.seller_name}
              {shop.seller_manager && ` · ${shop.seller_manager}`}
            </div>
          </div>
          <StatusBadge status={sub.status} label={sub.status_display} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 text-[11px]">
          <div>
            <span className="text-muted">Adresse :</span>{' '}
            <span className="text-ink">
              {shop.address || shop.city || 'Adresse non renseignée'}
            </span>
          </div>
          <div>
            <span className="text-muted">Téléphone :</span>{' '}
            <span className="text-ink">
              {shop.phone || shop.seller_phone || '—'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 mt-3 pt-3 border-t border-line text-[11px]">
          <div>
            <div className="text-muted mb-0.5">Produits</div>
            <div className="font-bold">{itemCount} unité{itemCount > 1 ? 's' : ''}</div>
          </div>
          <div>
            <div className="text-muted mb-0.5">Sous-total</div>
            <div className="font-bold">{fmtFDJ(sub.subtotal)}</div>
          </div>
          <div>
            <div className="text-muted mb-0.5">Commission</div>
            <div className="font-bold text-accent-dark">{fmtFDJ(sub.commission_total)}</div>
          </div>
        </div>
      </div>

      {/* Toggle produits */}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full text-left px-4 py-2.5 text-[11px] font-bold uppercase tracking-[.14em] bg-surface-alt hover:bg-paper-warm transition-colors flex items-center justify-between"
      >
        <span>Voir les produits de cette boutique ({sub.items.length})</span>
        <span>{open ? '−' : '+'}</span>
      </button>

      {open && (
        <div className="border-t border-line">
          {sub.items.map(it => (
            <ProductRow key={it.id} item={it} />
          ))}
        </div>
      )}
    </div>
  )
}

function ProductRow({ item }: { item: OrderItem }) {
  const showMeasures = hasMeasurements(item.measurements_snapshot)
  const measureLines = showMeasures
    ? renderMeasurements(item.measurements_snapshot, item.measurements_text)
    : []

  return (
    <div className="p-4 border-b border-line last:border-b-0">
      <div className="flex gap-3">
        {item.product_image ? (
          <img
            src={item.product_image}
            alt=""
            className="w-[64px] h-[80px] object-cover border border-line bg-accent-soft flex-shrink-0"
          />
        ) : (
          <div className="w-[64px] h-[80px] border border-dashed border-line bg-surface-alt grid place-items-center text-[9px] text-muted flex-shrink-0">
            —
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-display text-[15px] leading-tight truncate">{item.product_name}</div>
              {item.sku && (
                <div className="text-[10px] text-muted font-mono mt-0.5">{item.sku}</div>
              )}
            </div>
            <div className="text-[11px] font-bold text-ink whitespace-nowrap">
              {fmtFDJ(item.line_total)}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2 text-[11px]">
            {item.size && (
              <div>
                <span className="text-muted">Taille :</span>{' '}
                <span className="font-medium">{item.size}</span>
              </div>
            )}
            {item.color && (
              <div>
                <span className="text-muted">Couleur :</span>{' '}
                <span className="font-medium">{item.color}</span>
              </div>
            )}
            <div>
              <span className="text-muted">Qté :</span>{' '}
              <span className="font-bold">{item.quantity}</span>
            </div>
            <div>
              <span className="text-muted">P.U. :</span>{' '}
              <span className="font-medium">{fmtFDJ(item.unit_price)}</span>
            </div>
          </div>

          {item.variant_label && !item.size && !item.color && (
            <div className="text-[11px] text-muted mt-1">Variante : {item.variant_label}</div>
          )}

          {/* Mesures */}
          {showMeasures && measureLines.length > 0 && (
            <div className="mt-3 p-3 border border-accent bg-accent-soft">
              <div className="text-[10px] font-bold tracking-[.18em] uppercase text-accent-dark mb-1.5">
                Mesures personnalisées (figées)
              </div>
              <div className="text-[11px] text-ink space-y-0.5">
                {measureLines.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </div>
            </div>
          )}
          {!showMeasures && (
            <div className="text-[10px] text-muted mt-2 italic">
              Taille standard — aucune mesure personnalisée
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Timeline ───────────────────────────────────────────

function Timeline({ order }: { order: OrderDetail }) {
  const events: Array<{ label: string; date: string | null; note?: string; who?: string | null }> = []

  events.push({ label: 'Commande créée', date: order.created_at })

  const historyMap: Record<string, string> = {
    preuve_envoyee: 'Preuve de paiement envoyée',
    paiement_verifie: 'Paiement vérifié',
    en_preparation: 'Commande en préparation',
    expediee: 'Commande expédiée',
    livree: 'Commande livrée',
    annulee: 'Commande annulée',
    remboursee: 'Commande remboursée',
  }

  for (const h of order.status_history || []) {
    if (h.from_status === 'en_attente_paiement' && h.to_status === 'preuve_envoyee') {
      // already added by history
    }
    events.push({
      label: historyMap[h.to_status] || `Statut → ${h.to_status}`,
      date: h.created_at,
      note: h.note || undefined,
      who: h.changed_by_email,
    })
  }

  events.sort((a, b) => {
    const da = a.date ? new Date(a.date).getTime() : 0
    const db = b.date ? new Date(b.date).getTime() : 0
    return da - db
  })

  return (
    <div className="relative pl-6">
      <div className="absolute left-2 top-1 bottom-1 w-px bg-line" />
      {events.map((ev, i) => (
        <div key={i} className="relative pb-4 last:pb-0">
          <div className="absolute left-[-14px] top-1 w-3 h-3 rounded-full bg-accent border-2 border-paper" />
          <div className="text-[12px] font-bold text-ink">{ev.label}</div>
          <div className="text-[10px] text-muted">
            {fmtDateTime(ev.date)}
            {ev.who && <> · par {ev.who}</>}
          </div>
          {ev.note && <div className="text-[11px] text-muted mt-0.5">{ev.note}</div>}
        </div>
      ))}
    </div>
  )
}

// ─── Drawer principal ───────────────────────────────────

export function OrderDetailDrawer({
  orderId, onClose, onRefreshList,
}: {
  orderId: number | null
  onClose: () => void
  onRefreshList: () => void
}) {
  const qc = useQueryClient()
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [confirmAction, setConfirmAction] = useState<{ type: 'status' | 'accept' | 'refuse' | 'cancel'; proofId?: number; nextStatus?: string; label: string } | null>(null)
  const [refuseReason, setRefuseReason] = useState('')
  const [cancelReason, setCancelReason] = useState('')

  const { data: order, isLoading, isError, error } = useQuery<OrderDetail>({
    queryKey: ['admin-order-detail', orderId],
    queryFn: async () => {
      const { data } = await api.get(`/admin/orders/${orderId}/`)
      return data
    },
    enabled: orderId !== null,
  })

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin-order-detail', orderId] })
    qc.invalidateQueries({ queryKey: ['admin-orders-list'] })
    qc.invalidateQueries({ queryKey: ['admin-orders-stats'] })
    onRefreshList()
  }

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message })
    window.setTimeout(() => setToast(null), 3500)
  }

  const statusMutation = useMutation({
    mutationFn: async ({ status, note }: { status: string; note: string }) => {
      await api.patch(`/admin/orders/${orderId}/status/`, { status, note })
    },
    onSuccess: () => {
      showToast('success', 'Statut mis à jour.')
      refresh()
      setConfirmAction(null)
    },
    onError: (e: any) => {
      showToast('error', e?.response?.data?.detail || 'Erreur lors du changement de statut.')
    },
  })

  const acceptMutation = useMutation({
    mutationFn: async (proofId: number) => {
      await api.post(`/admin/payments/proofs/${proofId}/accept/`)
    },
    onSuccess: () => {
      showToast('success', 'Paiement accepté. Commissions générées.')
      refresh()
      setConfirmAction(null)
    },
    onError: (e: any) => {
      showToast('error', e?.response?.data?.detail || 'Erreur lors de l\'acceptation.')
    },
  })

  const refuseMutation = useMutation({
    mutationFn: async ({ proofId, reason }: { proofId: number; reason: string }) => {
      await api.post(`/admin/payments/proofs/${proofId}/refuse/`, { reason })
    },
    onSuccess: () => {
      showToast('success', 'Preuve refusée. Articles remis dans le panier.')
      refresh()
      setConfirmAction(null)
      setRefuseReason('')
    },
    onError: (e: any) => {
      showToast('error', e?.response?.data?.detail || 'Erreur lors du refus.')
    },
  })

  if (orderId === null) return null

  // Drawer overlay
  return (
    <>
      {toast && (
        <div
          className={`fixed top-4 right-4 z-[400] px-4 py-3 text-[13px] shadow-lg border max-w-[420px] ${
            toast.type === 'success'
              ? 'bg-green-50 border-green-300 text-green-800'
              : 'bg-red-50 border-red-300 text-red-800'
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* Backdrop */}
      <div
        className="fixed inset-0 z-[300] bg-black/50"
        onClick={() => { if (!confirmAction) onClose() }}
      />

      {/* Drawer */}
      <aside className="fixed right-0 top-0 bottom-0 z-[310] bg-paper w-full max-w-[820px] overflow-y-auto shadow-2xl">
        {isLoading ? (
          <div className="p-10 text-center text-muted">Chargement…</div>
        ) : isError || !order ? (
          <div className="p-10 text-center">
            <div className="text-red-700 text-[13px] mb-1">Impossible de charger la commande.</div>
            <div className="text-[11px] text-muted mb-3">
              {(error as any)?.response?.data?.detail || (error as any)?.message || 'Erreur inconnue'}
            </div>
            <button onClick={onClose} className="btn btn-outline btn-sm">Fermer</button>
          </div>
        ) : (
          <>
            {/* Header sticky */}
            <div className="sticky top-0 z-10 bg-paper border-b border-line px-6 py-4 flex items-start justify-between gap-4">
              <div>
                <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-1">
                  Commande
                </div>
                <h2 className="font-display text-[22px] leading-tight font-mono">{order.number}</h2>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <StatusBadge status={order.status} label={order.status_display} />
                  <span className="text-[11px] text-muted">· {fmtDateTime(order.created_at)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-muted hover:text-ink text-[24px] leading-none"
                aria-label="Fermer"
              >
                ×
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* SECTION 1 — Infos générales */}
              <section className="border border-line bg-surface p-5">
                <SectionTitle num="01" title="Informations générales" sub="Client, livraison, paiement" />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[12px]">
                  <div>
                    <div className="text-[10px] uppercase tracking-[.16em] text-muted mb-1">Client</div>
                    <div className="font-bold text-ink">{order.client_name || '—'}</div>
                    <div className="text-muted text-[11px] mt-0.5">{order.user_email || '—'}</div>
                    {order.client_phone && (
                      <div className="text-muted text-[11px] mt-0.5">{order.client_phone}</div>
                    )}
                  </div>

                  <div>
                    <div className="text-[10px] uppercase tracking-[.16em] text-muted mb-1">Adresse de livraison</div>
                    {order.shipping_address_snapshot ? (
                      <div className="text-[11px] text-ink leading-relaxed">
                        {order.shipping_address_snapshot.full_name}<br />
                        {order.shipping_address_snapshot.line1}
                        {order.shipping_address_snapshot.line2 && <><br />{order.shipping_address_snapshot.line2}</>}
                        <br />
                        {order.shipping_address_snapshot.postal_code} {order.shipping_address_snapshot.city}
                        <br />
                        {order.shipping_address_snapshot.country}
                      </div>
                    ) : <div className="text-muted text-[11px]">—</div>}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-line text-[11px]">
                  <div>
                    <div className="text-[10px] uppercase tracking-[.14em] text-muted mb-1">Montant total</div>
                    <div className="font-bold text-[15px]">{fmtFDJ(order.total)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-[.14em] text-muted mb-1">Livraison</div>
                    <div className="font-medium">{fmtFDJ(order.shipping_cost)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-[.14em] text-muted mb-1">Mode paiement</div>
                    <div className="font-medium">{order.payment_info?.payment_method_name || order.payment_info?.method_display || '—'}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-[.14em] text-muted mb-1">Preuve</div>
                    <div className="font-medium">
                      {order.payment_proofs.length > 0 ? (
                        <StatusBadge
                          status={order.payment_proofs[0].status}
                          label={order.payment_proofs[0].status_display}
                        />
                      ) : (
                        <span className="text-muted">Aucune</span>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              {/* SECTION 2 — Points de collecte */}
              <section>
                <SectionTitle
                  num="02"
                  title="Points de collecte — Boutiques partenaires"
                  sub={`${order.suborders.length} boutique${order.suborders.length > 1 ? 's' : ''} concernée${order.suborders.length > 1 ? 's' : ''}`}
                />
                {order.suborders.length === 0 ? (
                  <div className="border border-dashed border-line p-6 text-center text-muted text-[12px]">
                    Aucune boutique associée à cette commande.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {order.suborders.map(sub => (
                      <ShopCard key={sub.id} sub={sub} defaultOpen={order.suborders.length === 1} />
                    ))}
                  </div>
                )}
              </section>

              {/* SECTION 3 — Historique */}
              <section className="border border-line bg-surface p-5">
                <SectionTitle num="03" title="Historique de la commande" sub="Timeline" />
                <Timeline order={order} />
              </section>

              {/* SECTION 4 — Récapitulatif financier */}
              <section className="border border-line bg-surface p-5">
                <SectionTitle num="04" title="Récapitulatif financier" />
                <div className="text-[12px] space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-muted">Sous-total produits</span>
                    <span className="font-medium">{fmtFDJ(order.subtotal)}</span>
                  </div>
                  {Number(order.discount_total) > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted">Réduction</span>
                      <span className="font-medium text-[#64745c]">− {fmtFDJ(order.discount_total)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted">Frais de livraison</span>
                    <span className="font-medium">{fmtFDJ(order.shipping_cost)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-line mt-2">
                    <span className="font-bold">Total payé</span>
                    <span className="font-bold text-[15px]">{fmtFDJ(order.total)}</span>
                  </div>

                  {order.suborders.length > 0 && (
                    <>
                      <div className="flex justify-between pt-3 border-t border-line mt-3">
                        <span className="text-muted">Commission plateforme (total)</span>
                        <span className="font-medium text-accent-dark">
                          {fmtFDJ(order.suborders.reduce((s, sub) => s + parseFloat(sub.commission_total || '0'), 0))}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted">Revenus vendeurs (total)</span>
                        <span className="font-medium">
                          {fmtFDJ(order.suborders.reduce((s, sub) => s + parseFloat(sub.seller_payout_total || '0'), 0))}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </section>

              {/* SECTION 5 — Actions */}
              <section className="border-2 border-accent bg-accent-soft p-5">
                <SectionTitle num="05" title="Actions" sub="Chaque action demande une confirmation" />

                <div className="space-y-3">
                  {/* Accepter/Refuser preuve */}
                  {order.payment_proofs.length > 0 && order.payment_proofs[0].status === 'en_attente' && (
                    <div className="border border-line bg-white p-3">
                      <div className="text-[11px] text-muted mb-2">
                        Preuve <strong>#{order.payment_proofs[0].id}</strong> en attente de vérification
                        · déposée le {fmtDateTime(order.payment_proofs[0].uploaded_at)}
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmAction({ type: 'accept', proofId: order.payment_proofs[0].id, label: 'Accepter le paiement' })}
                          className="btn btn-gold btn-sm"
                        >
                          Accepter le paiement
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmAction({ type: 'refuse', proofId: order.payment_proofs[0].id, label: 'Refuser la preuve' })}
                          className="btn btn-outline btn-sm"
                        >
                          Refuser la preuve
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Next status */}
                  {NEXT_ACTION[order.status] && (
                    <button
                      type="button"
                      onClick={() => setConfirmAction({
                        type: 'status',
                        nextStatus: NEXT_ACTION[order.status]!.next,
                        label: NEXT_ACTION[order.status]!.label,
                      })}
                      className="btn btn-gold btn-sm w-full"
                    >
                      {NEXT_ACTION[order.status]!.label}
                    </button>
                  )}

                  {/* Cancel */}
                  {!['livree', 'annulee', 'remboursee'].includes(order.status) && (
                    <button
                      type="button"
                      onClick={() => setConfirmAction({ type: 'cancel', label: 'Annuler la commande' })}
                      className="btn btn-outline btn-sm w-full text-red-600 border-red-200 hover:border-red-600"
                    >
                      Annuler la commande
                    </button>
                  )}

                  {['livree', 'annulee', 'remboursee'].includes(order.status) && (
                    <div className="text-[11px] text-muted">
                      Cette commande est <strong>{order.status_display}</strong> — aucune action supplémentaire.
                    </div>
                  )}
                </div>
              </section>
            </div>
          </>
        )}
      </aside>

      {/* Confirmations */}
      {confirmAction && (
        <div className="fixed inset-0 z-[400] bg-black/60 grid place-items-center p-4">
          <div className="bg-paper border border-line max-w-lg w-full p-6 shadow-2xl">
            <div className="text-[10px] font-bold tracking-[.2em] uppercase text-accent-dark mb-2">
              Confirmation
            </div>
            <h3 className="font-display text-[20px] leading-tight mb-4">{confirmAction.label}</h3>

            {confirmAction.type === 'accept' && (
              <div className="text-[12px] text-ink space-y-2">
                <p>Cette action va :</p>
                <ul className="list-disc pl-5 space-y-0.5 text-muted">
                  <li>marquer la preuve comme acceptée ;</li>
                  <li>passer la commande en <strong>Paiement vérifié</strong> ;</li>
                  <li>générer les commissions ;</li>
                  <li>notifier le client.</li>
                </ul>
              </div>
            )}

            {confirmAction.type === 'refuse' && (
              <div>
                <label className="block text-[11px] font-bold mb-2">
                  Motif du refus <span className="text-red-600">*</span>
                </label>
                <textarea
                  value={refuseReason}
                  onChange={(e) => setRefuseReason(e.target.value)}
                  rows={3}
                  placeholder="Expliquez pourquoi la preuve est refusée..."
                  className="input-clean w-full"
                />
                <div className="text-[10px] text-muted mt-2">
                  La commande repassera en attente de paiement. Le client pourra envoyer une nouvelle preuve.
                </div>
              </div>
            )}

            {confirmAction.type === 'status' && (
              <div className="text-[12px] text-ink">
                Passer la commande au statut <strong>{confirmAction.nextStatus}</strong> ?
              </div>
            )}

            {confirmAction.type === 'cancel' && (
              <div>
                <label className="block text-[11px] font-bold mb-2">
                  Motif d'annulation <span className="text-red-600">*</span>
                </label>
                <textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  rows={3}
                  placeholder="Ex. Demande client, rupture de stock..."
                  className="input-clean w-full"
                />
              </div>
            )}

            <div className="flex gap-2 justify-end mt-5">
              <button
                type="button"
                onClick={() => {
                  setConfirmAction(null)
                  setRefuseReason('')
                  setCancelReason('')
                }}
                className="btn btn-outline btn-sm"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={
                  statusMutation.isPending ||
                  acceptMutation.isPending ||
                  refuseMutation.isPending ||
                  (confirmAction.type === 'refuse' && refuseReason.trim().length < 5) ||
                  (confirmAction.type === 'cancel' && cancelReason.trim().length < 3)
                }
                onClick={() => {
                  if (confirmAction.type === 'accept' && confirmAction.proofId) {
                    acceptMutation.mutate(confirmAction.proofId)
                  } else if (confirmAction.type === 'refuse' && confirmAction.proofId) {
                    refuseMutation.mutate({ proofId: confirmAction.proofId, reason: refuseReason.trim() })
                  } else if (confirmAction.type === 'status' && confirmAction.nextStatus) {
                    statusMutation.mutate({ status: confirmAction.nextStatus, note: '' })
                  } else if (confirmAction.type === 'cancel') {
                    statusMutation.mutate({ status: 'annulee', note: cancelReason.trim() })
                  }
                }}
                className="btn btn-gold btn-sm disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {statusMutation.isPending || acceptMutation.isPending || refuseMutation.isPending
                  ? 'En cours...'
                  : 'Confirmer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
