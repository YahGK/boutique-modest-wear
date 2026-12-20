import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import api from '../../lib/api'
import { fmtEUR, fmtDate, fmtDateTime } from '../../lib/adminHelpers'
import { PageHeader } from '../../components/admin/PageHeader'
import { DataTable, type Column } from '../../components/admin/DataTable'
import { StatusPill } from '../../components/admin/StatusPill'
import { Modal } from '../../components/admin/Modal'
import { ProtectedImage } from '../../components/admin/ProtectedImage'

interface OrderListRow {
  id: number
  number: string
  status: string
  total: string
  user_email: string | null
  suborder_count: number
  payment_status: string | null
  created_at: string
}

interface OrderItem {
  id: number
  product_name: string
  variant_label: string | null
  quantity: number
  unit_price: string
  line_total: string
  measurements_text?: string
}

interface SubOrder {
  id: number
  number: string
  seller_name: string | null
  status: string
  subtotal: string
  shipping_cost: string
  total: string
  commission_total: string
  seller_payout_total: string
  items: OrderItem[]
}

interface PaymentProof {
  id: number
  status: string
  note: string
  rejection_reason: string
  file_url: string
  verified_at: string | null
}

interface OrderDetail {
  id: number
  number: string
  status: string
  total: string
  subtotal: string
  shipping_cost: string
  user_email: string | null
  shipping_address_snapshot: Record<string, string>
  billing_address_snapshot: Record<string, string> | null
  internal_note: string
  suborders: SubOrder[]
  items: OrderItem[]
  payment_proofs: PaymentProof[]
  shipments: Array<{ id: number; number: string; status: string; carrier: string | null; tracking_number: string }>
  disputes: Array<{ id: number; subject: string; type: string; status: string }>
  created_at: string
  paid_at: string | null
  shipped_at: string | null
  delivered_at: string | null
}

const STATUS_OPTIONS = [
  { value: 'en_attente_paiement', label: 'En attente paiement' },
  { value: 'preuve_envoyee', label: 'Preuve envoyee' },
  { value: 'paiement_verifie', label: 'Paiement verifie' },
  { value: 'en_preparation', label: 'En preparation' },
  { value: 'expediee', label: 'Expediee' },
  { value: 'livree', label: 'Livree' },
  { value: 'annulee', label: 'Annulee' },
  { value: 'remboursee', label: 'Remboursee' },
]

export function AdminOrders() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [detailId, setDetailId] = useState<number | null>(null)
  const [newStatus, setNewStatus] = useState('')
  const [note, setNote] = useState('')

  const { data, isLoading } = useQuery<OrderListRow[]>({
    queryKey: ['admin-orders'],
    queryFn: async () => {
      const res = await api.get('/admin/orders/')
      return Array.isArray(res.data) ? res.data : res.data?.value ?? []
    },
  })

  const { data: detail } = useQuery<OrderDetail>({
    queryKey: ['admin-order-detail', detailId],
    queryFn: async () => (await api.get(`/admin/orders/${detailId}/`)).data,
    enabled: detailId !== null,
  })

  const changeStatus = useMutation({
    mutationFn: async ({ id, status, note }: { id: number; status: string; note: string }) => {
      await api.patch(`/admin/orders/${id}/status/`, { status, note })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-orders'] })
      qc.invalidateQueries({ queryKey: ['admin-order-detail', detailId] })
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] })
      setNote('')
    },
  })

  const orders = useMemo(() => {
    if (!data) return []
    let list = data
    if (statusFilter) list = list.filter((o) => o.status === statusFilter)
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((o) =>
        `${o.number} ${o.user_email ?? ''}`.toLowerCase().includes(q)
      )
    }
    return list
  }, [data, search, statusFilter])

  const columns: Column<OrderListRow>[] = [
    {
      key: 'number',
      label: 'Reference',
      render: (o) => <strong className="text-[#433c35]">{o.number}</strong>,
    },
    {
      key: 'client',
      label: 'Client',
      render: (o) => o.user_email ?? '—',
    },
    {
      key: 'suborders',
      label: 'Vendeurs',
      render: (o) => `${o.suborder_count} vendeur${o.suborder_count > 1 ? 's' : ''}`,
    },
    {
      key: 'total',
      label: 'Total',
      render: (o) => <strong>{fmtEUR(o.total)}</strong>,
    },
    {
      key: 'status',
      label: 'Statut',
      render: (o) => <StatusPill status={o.status} gender="f" />,
    },
    {
      key: 'payment',
      label: 'Paiement',
      render: (o) =>
        o.payment_status ? (
          <StatusPill status={o.payment_status} gender="f" />
        ) : (
          <span className="text-[10px] text-[#a79e94]">—</span>
        ),
    },
    {
      key: 'created',
      label: 'Creee le',
      render: (o) => fmtDate(o.created_at),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (o) => (
        <button
          onClick={() => {
            setDetailId(o.id)
            setNewStatus(o.status)
          }}
          className="border border-[#ece6de] bg-white text-[#877968] rounded px-2 py-1 text-[10px] hover:bg-[#f5f0e8]"
        >
          Details
        </button>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Commandes"
        subtitle="Suivez chaque commande, de la validation du paiement a la livraison."
      />

      <div className="flex flex-wrap gap-3 mb-4">
        <input
          type="search"
          placeholder="Rechercher par numero ou client…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] w-full sm:w-auto sm:min-w-[240px] focus:outline-none focus:border-[#a38a6c]"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] focus:outline-none focus:border-[#a38a6c]"
        >
          <option value="">Tous les statuts</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <span className="text-xs text-[#9a9085] self-center ml-auto">
          {orders.length} commande{orders.length > 1 ? 's' : ''}
        </span>
      </div>

      {isLoading ? (
        <div className="text-sm text-[#92877c]">Chargement…</div>
      ) : (
        <DataTable
          columns={columns}
          rows={orders}
          keyExtractor={(o) => o.id}
          emptyText="Aucune commande."
        />
      )}

      <Modal
        open={detailId !== null}
        title={detail ? `Commande ${detail.number}` : 'Commande'}
        onClose={() => {
          setDetailId(null)
          setNote('')
        }}
        footer={
          <button
            onClick={() => {
              setDetailId(null)
              setNote('')
            }}
            className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold font-semibold"
          >
            Fermer
          </button>
        }
      >
        {!detail ? (
          <div className="text-xs text-[#a69c91]">Chargement…</div>
        ) : (
          <div className="space-y-5 text-sm">
            {/* Header */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-[#988e83]">Client</div>
                <strong>{detail.user_email ?? '—'}</strong>
              </div>
              <div>
                <div className="text-[#988e83]">Total</div>
                <strong>{fmtEUR(detail.total)}</strong>
              </div>
              <div>
                <div className="text-[#988e83]">Creee</div>
                <strong>{fmtDateTime(detail.created_at)}</strong>
              </div>
              <div>
                <div className="text-[#988e83]">Statut</div>
                <StatusPill status={detail.status} gender="f" />
              </div>
            </div>

            {/* Adresse */}
            {detail.shipping_address_snapshot && (
              <div>
                <div className="text-[#988e83] text-xs mb-1">Adresse de livraison</div>
                <div className="bg-[#faf8f4] border border-[#f0ebe5] rounded p-3 text-xs">
                  {detail.shipping_address_snapshot.first_name}{' '}
                  {detail.shipping_address_snapshot.last_name}
                  <br />
                  {detail.shipping_address_snapshot.address}
                  <br />
                  {detail.shipping_address_snapshot.postal_code}{' '}
                  {detail.shipping_address_snapshot.city}
                  <br />
                  {detail.shipping_address_snapshot.country}
                </div>
              </div>
            )}

            {/* Sous-commandes */}
            {detail.suborders.length > 0 && (
              <div>
                <div className="text-[#988e83] text-xs mb-2">
                  Sous-commandes par vendeur
                </div>
                <div className="space-y-3">
                  {detail.suborders.map((s) => (
                    <div key={s.id} className="border border-[#f0ebe5] rounded p-3">
                      <div className="flex justify-between items-center mb-2">
                        <div>
                          <strong>{s.seller_name ?? 'Vendeur inconnu'}</strong>
                          <div className="text-[10px] text-[#a69c91]">{s.number}</div>
                        </div>
                        <StatusPill status={s.status} gender="f" />
                      </div>
                      <div className="text-[10px] text-[#a69c91] mb-2">
                        Total {fmtEUR(s.total)} — Commission {fmtEUR(s.commission_total)} — Net vendeur{' '}
                        <strong>{fmtEUR(s.seller_payout_total)}</strong>
                      </div>
                      {s.items.map((it) => (
                        <div key={it.id} className="text-xs flex justify-between py-1 border-t border-[#f8f4ef]">
                          <span>
                            {it.quantity} x {it.product_name}
                            {it.variant_label && ` (${it.variant_label})`}
                          </span>
                          <span>{fmtEUR(it.line_total)}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Preuves de paiement */}
            {detail.payment_proofs.length > 0 && (
              <div>
                <div className="text-[#988e83] text-xs mb-2">Preuves de paiement</div>
                <div className="space-y-2">
                  {detail.payment_proofs.map((p) => (
                    <div key={p.id} className="border border-[#f0ebe5] rounded p-2 flex gap-3">
                      <div className="w-16 h-16 shrink-0 rounded overflow-hidden bg-[#f5f0e8]">
                        <ProtectedImage
                          src={p.file_url}
                          alt={`Preuve ${p.id}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 text-xs">
                        <div className="flex items-center gap-2 mb-1">
                          <StatusPill status={p.status} gender="f" />
                          {p.verified_at && (
                            <span className="text-[10px] text-[#a69c91]">
                              {fmtDateTime(p.verified_at)}
                            </span>
                          )}
                        </div>
                        {p.note && <div className="text-[#71675e]">Note : {p.note}</div>}
                        {p.rejection_reason && (
                          <div className="text-[#a46a62] mt-1">
                            Motif : {p.rejection_reason}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Litiges */}
            {detail.disputes.length > 0 && (
              <div>
                <div className="text-[#988e83] text-xs mb-2">Litiges</div>
                <div className="space-y-1">
                  {detail.disputes.map((d) => (
                    <div key={d.id} className="text-xs flex justify-between border border-[#f0ebe5] rounded p-2">
                      <span>
                        <strong>{d.subject}</strong> ({d.type})
                      </span>
                      <StatusPill status={d.status} gender="m" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Changer statut */}
            <div className="border-t border-[#f0ebe5] pt-4">
              <div className="text-[#988e83] text-xs mb-2">Changer le statut</div>
              <div className="flex flex-col gap-2">
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#a38a6c]"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  placeholder="Note interne (optionnelle)…"
                  className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#a38a6c]"
                />
                <button
                  disabled={
                    newStatus === detail.status || changeStatus.isPending
                  }
                  onClick={() =>
                    changeStatus.mutate({
                      id: detail.id,
                      status: newStatus,
                      note,
                    })
                  }
                  className="self-end bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold font-semibold disabled:opacity-50"
                >
                  {changeStatus.isPending ? 'Enregistrement…' : 'Enregistrer'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}