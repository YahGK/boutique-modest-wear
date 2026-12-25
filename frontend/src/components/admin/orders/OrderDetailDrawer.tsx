import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../../../lib/api'

interface Shop {
  shop_id: number | null; shop_name: string
  seller_id: number | null; seller_name: string
  seller_manager: string; seller_email: string; seller_phone: string
  address: string; phone: string; city: string
}

interface OrderItem {
  id: number; product: number; product_slug: string | null
  product_name: string; product_image: string | null
  sku: string; size: string; color: string; category: string; occasion: string
  variant_label: string; quantity: number; unit_price: string; line_total: string
  measurements_snapshot: Record<string, any>; measurements_text: string
}

interface SubOrder {
  id: number; number: string; seller: number | null; seller_name: string
  shop: Shop
  status: string; status_display: string
  subtotal: string; discount_total: string; shipping_cost: string; total: string
  commission_total: string; seller_payout_total: string
  items: OrderItem[]
}

interface PaymentInfo {
  id: number; method: string; method_display: string
  amount: string; note: string
  payment_method_name?: string | null
  payment_method_account_number?: string | null
  payment_method_account_name?: string | null
}

interface PaymentProof {
  id: number; status: string; status_display: string; note: string
  rejection_reason: string; file_url: string
  uploaded_at: string | null; verified_at: string | null; verified_by_email: string | null
}

interface StatusEvent {
  id: number; from_status: string; to_status: string; note: string
  changed_by_email: string | null; created_at: string | null
}

interface OrderDetail {
  id: number; number: string; status: string; status_display: string; currency: string
  user_email: string | null; client_name: string | null; client_phone: string | null
  subtotal: string; discount_total: string; shipping_cost: string; total: string
  shipping_address_snapshot: Record<string, any> | null; internal_note: string
  suborders: SubOrder[]; items: OrderItem[]
  payment_info: PaymentInfo | null; payment_proofs: PaymentProof[]
  status_history: StatusEvent[]
  created_at: string; updated_at: string
  paid_at: string | null; shipped_at: string | null
  delivered_at: string | null; cancelled_at: string | null
  archived_at: string | null; archive_expires_at: string | null; is_archived: boolean
}

const ORDER_PILL: Record<string, { bg: string; fg: string; label: string }> = {
  en_attente_paiement: { bg: '#fff3df', fg: '#a96919', label: 'Attente paiement' },
  preuve_envoyee:      { bg: '#eaf1f8', fg: '#3e668d', label: 'Preuve à vérifier' },
  paiement_verifie:    { bg: '#e8f4ec', fg: '#23734d', label: 'Paiement vérifié' },
  en_preparation:      { bg: '#e8f4ec', fg: '#23734d', label: 'En préparation' },
  expediee:            { bg: '#eaf1f8', fg: '#3e668d', label: 'Expédiée' },
  livree:              { bg: '#e8f4ec', fg: '#23734d', label: 'Livrée' },
  annulee:             { bg: '#faeaea', fg: '#a74646', label: 'Annulée' },
  remboursee:          { bg: '#fff3df', fg: '#a96919', label: 'Remboursée' },
}

const PROOF_PILL: Record<string, { bg: string; fg: string; label: string }> = {
  en_attente: { bg: '#fff3df', fg: '#a96919', label: 'En attente' },
  accepte:    { bg: '#e8f4ec', fg: '#23734d', label: 'Acceptée' },
  refuse:     { bg: '#faeaea', fg: '#a74646', label: 'Refusée' },
}

const SUB_PILL: Record<string, { bg: string; fg: string }> = {
  en_attente:     { bg: '#fff3df', fg: '#a96919' },
  en_preparation: { bg: '#e8f4ec', fg: '#23734d' },
  expediee:       { bg: '#eaf1f8', fg: '#3e668d' },
  livree:         { bg: '#e8f4ec', fg: '#23734d' },
  annulee:        { bg: '#faeaea', fg: '#a74646' },
  remboursee:     { bg: '#fff3df', fg: '#a96919' },
}

const NEXT_ACTION: Record<string, { label: string; next: string } | null> = {
  en_attente_paiement: null,
  preuve_envoyee:      null,
  paiement_verifie:    { label: 'Passer en préparation', next: 'en_preparation' },
  en_preparation:      { label: 'Marquer expédiée', next: 'expediee' },
  expediee:            { label: 'Marquer livrée', next: 'livree' },
  livree:              null,
  annulee:             null,
  remboursee:          null,
}

const REFUSE_PRESETS = ['Preuve illisible ou floue', 'Montant incorrect', 'Référence introuvable', 'Justificatif non conforme']

function fmtFDJ(v: string | number | null | undefined): string {
  if (v === undefined || v === null || v === '') return '—'
  const n = typeof v === 'string' ? parseFloat(v) : v
  if (isNaN(n)) return '—'
  return `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} FDJ`
}

function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso); if (isNaN(d.getTime())) return '—'
  return d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function fmtLongDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso); if (isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })
}

function isStandardMeasures(text: string | null | undefined): boolean {
  if (!text) return true
  const t = text.trim().toLowerCase()
  return !t || t === 'standard' || t.includes('taille standard')
}

function Pill({ bg, fg, label }: { bg: string; fg: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-[.05em] whitespace-nowrap" style={{ backgroundColor: bg, color: fg }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: fg }} />
      {label}
    </span>
  )
}

function buildTimeline(order: OrderDetail): Array<{ label: string; date: string | null; note?: string; who?: string | null; done: boolean }> {
  const events: Array<{ label: string; date: string | null; note?: string; who?: string | null; done: boolean }> = []
  events.push({ label: 'Commande créée', date: order.created_at, done: true })
  const labels: Record<string, string> = {
    preuve_envoyee: 'Preuve de paiement envoyée',
    paiement_verifie: 'Paiement vérifié',
    en_preparation: 'Préparation des produits',
    expediee: 'Commande expédiée',
    livree: 'Livraison au client',
    annulee: 'Commande annulée',
    remboursee: 'Commande remboursée',
  }
  const history = [...(order.status_history || [])].sort((a, b) =>
    new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
  )
  for (const h of history) {
    if (h.from_status === 'en_attente_paiement' && h.to_status === 'preuve_envoyee') continue
    events.push({
      label: labels[h.to_status] || `Statut → ${h.to_status}`,
      date: h.created_at,
      note: h.note || undefined,
      who: h.changed_by_email,
      done: true,
    })
  }
  // Future steps (pending)
  if (order.status !== 'livree' && order.status !== 'annulee' && order.status !== 'remboursee') {
    if (order.status === 'en_attente_paiement' || order.status === 'preuve_envoyee') {
      events.push({ label: 'Paiement vérifié', date: null, done: false })
    }
    if (order.status === 'paiement_verifie' || order.status === 'preuve_envoyee' || order.status === 'en_attente_paiement') {
      events.push({ label: 'Préparation des produits', date: null, done: false })
    }
    if (order.status !== 'expediee') {
      events.push({ label: 'Remise au client', date: null, done: false })
    } else {
      events.push({ label: 'Remise au client', date: null, done: false })
    }
  }
  return events
}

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
    queryFn: async () => (await api.get(`/admin/orders/${orderId}/`)).data,
    enabled: orderId !== null,
  })

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin-order-detail', orderId] })
    qc.invalidateQueries({ queryKey: ['admin-orders-list'] })
    qc.invalidateQueries({ queryKey: ['admin-orders-stats'] })
    qc.invalidateQueries({ queryKey: ['admin-customer-dossier'] })
    onRefreshList()
  }

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message })
    window.setTimeout(() => setToast(null), 3500)
  }

  const openProof = async (url: string) => {
    try {
      const res = await api.get(url, { responseType: 'blob' })
      window.open(URL.createObjectURL(res.data), '_blank')
    } catch { showToast('error', 'Impossible de charger le fichier.') }
  }

  const statusMutation = useMutation({
    mutationFn: async ({ status, note }: { status: string; note: string }) => {
      await api.patch(`/admin/orders/${orderId}/status/`, { status, note })
    },
    onSuccess: () => {
      showToast('success', 'Statut mis à jour.')
      refresh(); setConfirmAction(null)
    },
    onError: (e: any) => showToast('error', e?.response?.data?.detail || 'Erreur lors du changement de statut.'),
  })

  const acceptMutation = useMutation({
    mutationFn: async (proofId: number) => { await api.post(`/admin/payments/proofs/${proofId}/accept/`) },
    onSuccess: () => {
      showToast('success', 'Paiement accepté. Commissions générées.')
      refresh(); setConfirmAction(null)
    },
    onError: (e: any) => showToast('error', e?.response?.data?.detail || "Erreur lors de l'acceptation."),
  })

  const refuseMutation = useMutation({
    mutationFn: async ({ proofId, reason }: { proofId: number; reason: string }) => {
      await api.post(`/admin/payments/proofs/${proofId}/refuse/`, { reason })
    },
    onSuccess: () => {
      showToast('success', 'Preuve refusée. La commande repasse en attente de paiement.')
      refresh(); setConfirmAction(null); setRefuseReason('')
    },
    onError: (e: any) => showToast('error', e?.response?.data?.detail || 'Erreur lors du refus.'),
  })

  if (orderId === null) return null

  const proofPending = order?.payment_proofs?.length && order.payment_proofs[0].status === 'en_attente'
  const nextAction = order ? NEXT_ACTION[order.status] : null
  const canCancel = order && !['livree', 'annulee', 'remboursee'].includes(order.status)
  const hasActions = Boolean(proofPending || nextAction || canCancel)
  const itemCount = order?.suborders?.reduce((s, sub) => s + sub.items.reduce((s2, it) => s2 + it.quantity, 0), 0) || 0

  return (
    <>
      {toast && (
        <div
          className="fixed top-4 right-4 z-[500] px-4 py-3 text-[13px] shadow-lg border rounded-lg max-w-[420px]"
          style={{
            backgroundColor: toast.type === 'success' ? '#e8f4ec' : '#faeaea',
            borderColor: toast.type === 'success' ? '#23734d' : '#a74646',
            color: toast.type === 'success' ? '#23734d' : '#a74646',
          }}
        >
          {toast.message}
        </div>
      )}

      <div className="fixed inset-0 z-[300] bg-black/50" onClick={() => { if (!confirmAction) onClose() }} />

      <aside
        className="fixed right-0 top-0 bottom-0 z-[310] flex flex-col"
        style={{ width: 'min(760px, 94vw)', background: '#f8f9f6', boxShadow: '-20px 0 60px rgba(0,0,0,.18)' }}
      >
        {isLoading ? (
          <div className="p-10 text-center text-muted text-[13px]">Chargement…</div>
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
            {/* Header */}
            <div style={{ background: 'white', borderBottom: '1px solid #e8e9e3', padding: '20px 25px 17px', display: 'flex', justifyContent: 'space-between', gap: 15, alignItems: 'flex-start', flexShrink: 0 }}>
              <div className="min-w-0">
                <div style={{ fontSize: 9, letterSpacing: '1.7px', color: '#b9985d', fontWeight: 700 }}>DÉTAIL DE LA COMMANDE</div>
                <div className="font-display" style={{ fontSize: 21, fontWeight: 600, marginTop: 5, color: '#20251f' }}>{order.number}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 9, fontSize: 10, color: '#778078', flexWrap: 'wrap' }}>
                  {(() => {
                    const cfg = ORDER_PILL[order.status] || { bg: '#eff0ed', fg: '#657067', label: order.status_display }
                    return <Pill bg={cfg.bg} fg={cfg.fg} label={cfg.label} />
                  })()}
                  <span>{fmtLongDate(order.created_at)}</span>
                </div>
                {order.is_archived && (
                  <div style={{ marginTop: 10, padding: '7px 11px', background: '#f6f0e4', borderLeft: '3px solid #b9985d', fontSize: 10, color: '#6e5b3c' }}>
                    Archivée le {fmtDateTime(order.archived_at)} · Expire le {fmtDateTime(order.archive_expires_at)}
                  </div>
                )}
              </div>
              <button
                onClick={onClose}
                className="flex-shrink-0"
                style={{ width: 34, height: 34, border: '1px solid #e8e9e3', background: 'white', borderRadius: '50%', fontSize: 18, color: '#667168', cursor: 'pointer' }}
                aria-label="Fermer"
              >×</button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-auto" style={{ padding: '20px 25px 30px' }}>
              {/* SECTION 01 — Infos générales */}
              <section style={{ background: 'white', border: '1px solid #e8e9e3', borderRadius: 7, marginBottom: 14 }}>
                <div style={{ padding: '14px 17px', borderBottom: '1px solid #e8e9e3', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="font-display" style={{ fontSize: 16, fontWeight: 600, color: '#20251f' }}>
                    <span style={{ fontSize: 9, color: '#b9985d', letterSpacing: '1px', fontWeight: 700, marginRight: 8 }}>01</span>
                    Informations générales
                  </div>
                </div>
                <div style={{ padding: '16px 17px' }}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
                    <div>
                      <div style={{ fontSize: 8, letterSpacing: '1.2px', color: '#929990', textTransform: 'uppercase', marginBottom: 5 }}>Client</div>
                      <div style={{ fontSize: 11, fontWeight: 600, color: '#20251f' }}>{order.client_name || '—'}</div>
                      <div style={{ fontSize: 11, color: '#667168', marginTop: 2 }}>{order.user_email || '—'}</div>
                      {order.client_phone && <div style={{ fontSize: 11, color: '#667168' }}>{order.client_phone}</div>}
                    </div>
                    <div>
                      <div style={{ fontSize: 8, letterSpacing: '1.2px', color: '#929990', textTransform: 'uppercase', marginBottom: 5 }}>Adresse de livraison</div>
                      {order.shipping_address_snapshot && Object.keys(order.shipping_address_snapshot).length > 0 ? (
                        <div style={{ fontSize: 11, fontWeight: 600, color: '#20251f', lineHeight: 1.55 }}>
                          {order.shipping_address_snapshot.full_name}<br />
                          {order.shipping_address_snapshot.line1}
                          {order.shipping_address_snapshot.line2 && <><br />{order.shipping_address_snapshot.line2}</>}
                          <br />
                          {order.shipping_address_snapshot.postal_code} {order.shipping_address_snapshot.city}
                          <br />
                          {order.shipping_address_snapshot.country}
                        </div>
                      ) : (
                        <div style={{ fontSize: 11, color: '#929990' }}>Adresse non renseignée</div>
                      )}
                    </div>
                    <div>
                      <div style={{ fontSize: 8, letterSpacing: '1.2px', color: '#929990', textTransform: 'uppercase', marginBottom: 5 }}>Mode de paiement</div>
                      <div style={{ fontSize: 11, fontWeight: 600, color: '#20251f' }}>
                        {order.payment_info?.payment_method_name || order.payment_info?.method_display || '—'}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 8, letterSpacing: '1.2px', color: '#929990', textTransform: 'uppercase', marginBottom: 5 }}>Preuve de paiement</div>
                      {order.payment_proofs.length > 0 ? (
                        <div className="flex items-center gap-2 flex-wrap">
                          {(() => {
                            const p = order.payment_proofs[0]
                            const cfg = PROOF_PILL[p.status] || { bg: '#eff0ed', fg: '#657067', label: p.status_display }
                            return <Pill bg={cfg.bg} fg={cfg.fg} label={cfg.label} />
                          })()}
                          <button
                            onClick={() => openProof(order.payment_proofs[0].file_url)}
                            style={{ border: 0, background: 'transparent', color: '#183d30', fontSize: 10, fontWeight: 700, textDecoration: 'underline', cursor: 'pointer' }}
                          >Voir →</button>
                        </div>
                      ) : (
                        <div style={{ fontSize: 11, color: '#929990' }}>Aucune preuve</div>
                      )}
                    </div>
                  </div>

                  {/* Amount row */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" style={{ borderTop: '1px solid #e8e9e3', marginTop: 15, paddingTop: 14 }}>
                    <div>
                      <div style={{ fontSize: 9, color: '#778078' }}>Montant total</div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#20251f', marginTop: 5 }}>{fmtFDJ(order.total)}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 9, color: '#778078' }}>Livraison</div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#20251f', marginTop: 5 }}>{fmtFDJ(order.shipping_cost)}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 9, color: '#778078' }}>Produits</div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#20251f', marginTop: 5 }}>{itemCount} article{itemCount > 1 ? 's' : ''}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 9, color: '#778078' }}>Boutiques</div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#20251f', marginTop: 5 }}>{order.suborders.length} partenaire{order.suborders.length > 1 ? 's' : ''}</div>
                    </div>
                  </div>
                </div>
              </section>

              {/* SECTION 02 — Points de collecte */}
              <section style={{ background: 'white', border: '1px solid #e8e9e3', borderRadius: 7, marginBottom: 14 }}>
                <div style={{ padding: '14px 17px', borderBottom: '1px solid #e8e9e3', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="font-display" style={{ fontSize: 16, fontWeight: 600, color: '#20251f' }}>
                    <span style={{ fontSize: 9, color: '#b9985d', letterSpacing: '1px', fontWeight: 700, marginRight: 8 }}>02</span>
                    Points de collecte — Boutiques partenaires
                  </div>
                  <Pill bg="#fff3df" fg="#a96919" label={`${order.suborders.length} boutique${order.suborders.length > 1 ? 's' : ''}`} />
                </div>
                <div style={{ padding: '16px 17px' }}>
                  {order.suborders.length === 0 ? (
                    <div style={{ padding: 24, textAlign: 'center', color: '#929990', fontSize: 11 }}>
                      Aucune boutique associée à cette commande.
                    </div>
                  ) : (
                    order.suborders.map((sub, idx) => {
                      const subPill = SUB_PILL[sub.status] || { bg: '#eff0ed', fg: '#657067' }
                      const shop = sub.shop
                      const units = sub.items.reduce((s, it) => s + it.quantity, 0)
                      return (
                        <article key={sub.id} style={{ border: '1px solid #e8e9e3', borderRadius: 6, marginBottom: idx === order.suborders.length - 1 ? 0 : 10, overflow: 'hidden' }}>
                          {/* Store head */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '13px 14px', background: '#fcfcfa', gap: 10 }}>
                            <div className="min-w-0">
                              <div style={{ fontSize: 8, letterSpacing: '1.2px', color: '#b9985d', fontWeight: 700 }}>
                                BOUTIQUE N°{String(idx + 1).padStart(2, '0')}
                              </div>
                              <div className="font-display" style={{ fontSize: 16, fontWeight: 600, marginTop: 3, color: '#20251f' }}>
                                {shop.shop_name}
                              </div>
                              <div style={{ fontSize: 9, color: '#778078', marginTop: 4 }}>
                                Adresse : {shop.address || shop.city || 'Non renseignée'}
                                {shop.phone || shop.seller_phone ? ` · Téléphone : ${shop.phone || shop.seller_phone}` : ''}
                              </div>
                              {shop.seller_name && shop.seller_name !== shop.shop_name && (
                                <div style={{ fontSize: 9, color: '#778078', marginTop: 2 }}>
                                  Vendeur : {shop.seller_name}
                                </div>
                              )}
                            </div>
                            <Pill bg={subPill.bg} fg={subPill.fg} label={sub.status_display} />
                          </div>

                          {/* Store body */}
                          <div style={{ padding: '12px 14px' }}>
                            {/* Summary */}
                            <div className="flex flex-wrap" style={{ gap: '6px 22px', fontSize: 9, color: '#778078', marginBottom: 11 }}>
                              <span>Produits <strong style={{ color: '#20251f', marginLeft: 4 }}>{units} unité{units > 1 ? 's' : ''}</strong></span>
                              <span>Sous-total <strong style={{ color: '#20251f', marginLeft: 4 }}>{fmtFDJ(sub.subtotal)}</strong></span>
                              <span>Commission <strong style={{ color: '#20251f', marginLeft: 4 }}>{fmtFDJ(sub.commission_total)}</strong></span>
                            </div>

                            {/* Product rows */}
                            {sub.items.map((it, i) => {
                              const showMeasures = !isStandardMeasures(it.measurements_text)
                              return (
                                <div
                                  key={it.id}
                                  className="grid items-center"
                                  style={{
                                    gridTemplateColumns: '42px 1fr auto',
                                    gap: 10,
                                    padding: '9px 0',
                                    borderTop: i === 0 ? '1px solid #f0f1ed' : '1px solid #f0f1ed',
                                  }}
                                >
                                  {it.product_image ? (
                                    <img src={it.product_image} alt="" style={{ width: 42, height: 49, objectFit: 'cover', background: '#eee', borderRadius: 4 }} />
                                  ) : (
                                    <div style={{ width: 42, height: 49, background: '#f5f5f2', border: '1px dashed #e8e9e3', borderRadius: 4, display: 'grid', placeItems: 'center', fontSize: 10, color: '#929990' }}>—</div>
                                  )}
                                  <div className="min-w-0">
                                    <div style={{ fontSize: 10, fontWeight: 700, color: '#20251f' }}>{it.product_name}</div>
                                    <div style={{ fontSize: 9, color: '#778078', marginTop: 4, lineHeight: 1.5 }}>
                                      {[it.color, it.size ? `Taille ${it.size}` : (it.variant_label || 'Standard'), `Quantité ${it.quantity}`].filter(Boolean).join(' · ')}
                                    </div>
                                    {showMeasures && (
                                      <div style={{ fontSize: 9, color: '#6e5b3c', background: '#f6f0e4', border: '1px solid #e8e0c8', borderRadius: 3, padding: '2px 6px', marginTop: 4, display: 'inline-block' }}>
                                        Mesures : {it.measurements_text}
                                      </div>
                                    )}
                                  </div>
                                  <div style={{ fontSize: 10, fontWeight: 700, color: '#20251f', whiteSpace: 'nowrap' }}>
                                    {fmtFDJ(it.line_total)}
                                  </div>
                                </div>
                              )
                            })}

                            {/* Store actions */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #f0f1ed', paddingTop: 11, marginTop: 5, gap: 10 }}>
                              <span style={{ fontSize: 9, color: '#778078' }}>
                                {sub.status === 'livree' ? 'Livraison : confirmée' :
                                 sub.status === 'expediee' ? 'Livraison : en cours' :
                                 sub.status === 'en_preparation' ? 'Livraison : en préparation' :
                                 'Livraison : à confirmer'}
                              </span>
                              <button
                                onClick={() => document.getElementById('delivery-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                                style={{ border: 0, background: 'transparent', color: '#183d30', fontSize: 9, fontWeight: 700, letterSpacing: '.6px', padding: '5px 0', cursor: 'pointer', textTransform: 'uppercase' }}
                              >
                                Voir le suivi de livraison ↗
                              </button>
                            </div>
                          </div>
                        </article>
                      )
                    })
                  )}
                </div>
              </section>

              {/* SECTION 03 — Suivi de livraison */}
              <section id="delivery-section" style={{ background: 'white', border: '1px solid #e8e9e3', borderRadius: 7, marginBottom: 14 }}>
                <div style={{ padding: '14px 17px', borderBottom: '1px solid #e8e9e3', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="font-display" style={{ fontSize: 16, fontWeight: 600, color: '#20251f' }}>
                    <span style={{ fontSize: 9, color: '#b9985d', letterSpacing: '1px', fontWeight: 700, marginRight: 8 }}>03</span>
                    Suivi de livraison
                  </div>
                  {(() => {
                    if (order.status === 'livree') return <Pill bg="#e8f4ec" fg="#23734d" label="Livrée" />
                    if (order.status === 'annulee') return <Pill bg="#faeaea" fg="#a74646" label="Annulée" />
                    if (order.status === 'remboursee') return <Pill bg="#fff3df" fg="#a96919" label="Remboursée" />
                    return <Pill bg="#fff3df" fg="#a96919" label="Non livrée" />
                  })()}
                </div>
                <div style={{ padding: '16px 17px' }}>
                  {order.paid_at && order.status !== 'livree' && order.status !== 'annulee' && order.status !== 'remboursee' && (
                    <div style={{ padding: '12px 14px', background: '#f6f0e4', borderLeft: '3px solid #b9985d', fontSize: 10, lineHeight: 1.6, color: '#6e5b3c', marginBottom: 16 }}>
                      <strong>Attention :</strong> le paiement est vérifié, mais cela ne confirme pas la remise des produits au client.
                    </div>
                  )}

                  {/* Timeline */}
                  <div style={{ marginLeft: 4, paddingLeft: 17, borderLeft: '1px solid #d9ded7' }}>
                    {buildTimeline(order).map((ev, i) => (
                      <div key={i} style={{ position: 'relative', padding: '0 0 16px 7px' }}>
                        <div
                          style={{
                            position: 'absolute',
                            width: 8, height: 8, borderRadius: '50%',
                            background: ev.done ? '#b9985d' : '#cbd0ca',
                            left: -21.5, top: 3,
                            boxShadow: ev.done ? '0 0 0 3px #f5f0e6' : '0 0 0 3px #f1f2ee',
                          }}
                        />
                        <div style={{ fontSize: 10, fontWeight: 700, color: ev.done ? '#20251f' : '#929990' }}>{ev.label}</div>
                        <div style={{ fontSize: 9, color: '#778078', marginTop: 3 }}>
                          {ev.date ? fmtDateTime(ev.date) : 'En attente'}
                          {ev.who && <> · par {ev.who}</>}
                        </div>
                        {ev.note && <div style={{ fontSize: 9, color: '#778078', marginTop: 2 }}>{ev.note}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </div>

            {/* Sticky footer — actions */}
            {hasActions && (
              <div style={{ background: 'white', borderTop: '1px solid #e8e9e3', padding: '14px 25px', display: 'flex', gap: 10, justifyContent: 'flex-end', flexShrink: 0, flexWrap: 'wrap' }}>
                {canCancel && (
                  <button
                    onClick={() => setConfirmAction({ type: 'cancel', label: 'Annuler la commande' })}
                    style={{ border: '1px solid #f0cfcf', background: 'white', color: '#a74646', fontSize: 10, fontWeight: 700, letterSpacing: '.8px', padding: '10px 16px', borderRadius: 4, cursor: 'pointer', textTransform: 'uppercase' }}
                  >
                    Annuler la commande
                  </button>
                )}
                {proofPending && order.payment_proofs[0] && (
                  <>
                    <button
                      onClick={() => setConfirmAction({ type: 'refuse', proofId: order.payment_proofs[0].id, label: 'Refuser la preuve' })}
                      style={{ border: '1px solid #e8e9e3', background: 'white', color: '#20251f', fontSize: 10, fontWeight: 700, letterSpacing: '.8px', padding: '10px 16px', borderRadius: 4, cursor: 'pointer', textTransform: 'uppercase' }}
                    >
                      Refuser
                    </button>
                    <button
                      onClick={() => setConfirmAction({ type: 'accept', proofId: order.payment_proofs[0].id, label: 'Accepter le paiement' })}
                      style={{ border: '1px solid #183d30', background: '#183d30', color: 'white', fontSize: 10, fontWeight: 700, letterSpacing: '.8px', padding: '10px 18px', borderRadius: 4, cursor: 'pointer', textTransform: 'uppercase' }}
                    >
                      Accepter le paiement
                    </button>
                  </>
                )}
                {nextAction && !proofPending && (
                  <button
                    onClick={() => setConfirmAction({ type: 'status', nextStatus: nextAction.next, label: nextAction.label })}
                    style={{ border: '1px solid #183d30', background: '#183d30', color: 'white', fontSize: 10, fontWeight: 700, letterSpacing: '.8px', padding: '10px 18px', borderRadius: 4, cursor: 'pointer', textTransform: 'uppercase' }}
                  >
                    {nextAction.label} →
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </aside>

      {/* Confirmation modal */}
      {confirmAction && (
        <div className="fixed inset-0 z-[400] bg-black/60 grid place-items-center p-4" onClick={() => { if (!acceptMutation.isPending && !refuseMutation.isPending && !statusMutation.isPending) { setConfirmAction(null); setRefuseReason(''); setCancelReason('') } }}>
          <div className="bg-white border border-line rounded-lg max-w-lg w-full p-6 shadow-2xl" onClick={e => e.stopPropagation()} style={{ background: 'white' }}>
            <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: '2px', color: '#b9985d', marginBottom: 8 }}>CONFIRMATION</div>
            <h3 className="font-display" style={{ fontSize: 20, fontWeight: 600, color: '#20251f', marginBottom: 16 }}>{confirmAction.label}</h3>

            {confirmAction.type === 'accept' && (
              <div style={{ fontSize: 12, color: '#20251f' }}>
                <p style={{ marginBottom: 8 }}>Cette action va :</p>
                <ul style={{ paddingLeft: 20, margin: 0, color: '#778078', lineHeight: 1.7 }}>
                  <li>marquer la preuve comme acceptée ;</li>
                  <li>passer la commande en <strong style={{ color: '#20251f' }}>Paiement vérifié</strong> ;</li>
                  <li>générer les commissions ;</li>
                  <li>notifier le client.</li>
                </ul>
              </div>
            )}

            {confirmAction.type === 'refuse' && (
              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 8, color: '#20251f' }}>
                  Motif du refus <span style={{ color: '#a74646' }}>*</span>
                </label>
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {REFUSE_PRESETS.map(p => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setRefuseReason(p)}
                      style={{
                        border: refuseReason === p ? '1px solid #183d30' : '1px solid #e8e9e3',
                        background: refuseReason === p ? '#183d30' : 'white',
                        color: refuseReason === p ? 'white' : '#20251f',
                        fontSize: 10, padding: '5px 10px', borderRadius: 3, cursor: 'pointer',
                      }}
                    >{p}</button>
                  ))}
                </div>
                <textarea
                  value={refuseReason}
                  onChange={e => setRefuseReason(e.target.value)}
                  rows={3}
                  placeholder="Expliquez pourquoi la preuve est refusée..."
                  style={{ width: '100%', border: '1px solid #e8e9e3', borderRadius: 4, padding: '8px 10px', fontSize: 12, outline: 'none' }}
                />
                <div style={{ fontSize: 10, color: '#778078', marginTop: 8 }}>
                  La commande repassera en attente de paiement. Le client pourra envoyer une nouvelle preuve.
                </div>
              </div>
            )}

            {confirmAction.type === 'status' && (
              <div style={{ fontSize: 12, color: '#20251f' }}>
                Passer la commande au statut <strong>{confirmAction.nextStatus}</strong> ?
              </div>
            )}

            {confirmAction.type === 'cancel' && (
              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 8, color: '#20251f' }}>
                  Motif d'annulation <span style={{ color: '#a74646' }}>*</span>
                </label>
                <textarea
                  value={cancelReason}
                  onChange={e => setCancelReason(e.target.value)}
                  rows={3}
                  placeholder="Ex. Demande client, rupture de stock..."
                  style={{ width: '100%', border: '1px solid #e8e9e3', borderRadius: 4, padding: '8px 10px', fontSize: 12, outline: 'none' }}
                />
              </div>
            )}

            <div className="flex gap-2 justify-end" style={{ marginTop: 20 }}>
              <button
                type="button"
                onClick={() => { setConfirmAction(null); setRefuseReason(''); setCancelReason('') }}
                disabled={acceptMutation.isPending || refuseMutation.isPending || statusMutation.isPending}
                style={{ border: '1px solid #e8e9e3', background: 'white', color: '#20251f', fontSize: 10, fontWeight: 700, letterSpacing: '.8px', padding: '10px 16px', borderRadius: 4, cursor: 'pointer', textTransform: 'uppercase' }}
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={
                  acceptMutation.isPending || refuseMutation.isPending || statusMutation.isPending ||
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
                style={{
                  border: '1px solid #183d30', background: '#183d30', color: 'white',
                  fontSize: 10, fontWeight: 700, letterSpacing: '.8px',
                  padding: '10px 18px', borderRadius: 4, textTransform: 'uppercase',
                  cursor: 'pointer', opacity: (acceptMutation.isPending || refuseMutation.isPending || statusMutation.isPending) ? 0.5 : 1,
                }}
              >
                {acceptMutation.isPending || refuseMutation.isPending || statusMutation.isPending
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
