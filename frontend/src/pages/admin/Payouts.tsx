import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import api from '../../lib/api'
import { fmtEUR, fmtDateTime } from '../../lib/adminHelpers'
import { PageHeader } from '../../components/admin/PageHeader'
import { DataTable, type Column } from '../../components/admin/DataTable'
import { StatusPill } from '../../components/admin/StatusPill'
import { Modal } from '../../components/admin/Modal'

interface Payout {
  id: number
  seller: number
  seller_name: string | null
  amount: string
  status: string
  note: string
  rejection_reason: string
  requested_at: string
  processed_at: string | null
  processed_by_email?: string | null
}

export function AdminPayouts() {
  const qc = useQueryClient()
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [payTarget, setPayTarget] = useState<Payout | null>(null)
  const [payReference, setPayReference] = useState('')
  const [payNote, setPayNote] = useState('')
  const [rejectTarget, setRejectTarget] = useState<Payout | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  const { data, isLoading } = useQuery<Payout[]>({
    queryKey: ['admin-payouts'],
    queryFn: async () => {
      const r = await api.get('/admin/payouts/')
      return Array.isArray(r.data) ? r.data : r.data?.value ?? []
    },
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin-payouts'] })
    qc.invalidateQueries({ queryKey: ['admin-dashboard'] })
  }

  const pay = useMutation({
    mutationFn: async ({ id, reference, note }: { id: number; reference: string; note: string }) => {
      await api.post(`/admin/payouts/${id}/pay/`, { reference, note })
    },
    onSuccess: () => {
      invalidate()
      setPayTarget(null)
      setPayReference('')
      setPayNote('')
    },
  })

  const reject = useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason: string }) => {
      await api.post(`/admin/payouts/${id}/reject/`, { reason })
    },
    onSuccess: () => {
      invalidate()
      setRejectTarget(null)
      setRejectReason('')
    },
  })

  const payouts = useMemo(() => {
    if (!data) return []
    let list = data
    if (statusFilter) list = list.filter((p) => p.status === statusFilter)
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((p) =>
        `${p.seller_name ?? ''} ${p.note ?? ''}`.toLowerCase().includes(q)
      )
    }
    return list
  }, [data, statusFilter, search])

  const columns: Column<Payout>[] = [
    { key: 'id', label: 'Référence', render: (p) => <strong>#{p.id}</strong> },
    { key: 'seller', label: 'Vendeur', render: (p) => p.seller_name ?? '—' },
    { key: 'amount', label: 'Montant', render: (p) => <strong>{fmtEUR(p.amount)}</strong> },
    { key: 'status', label: 'Statut', render: (p) => <StatusPill status={p.status} /> },
    {
      key: 'requested',
      label: 'Demandé le',
      render: (p) => fmtDateTime(p.requested_at),
    },
    {
      key: 'processed',
      label: 'Traité le',
      render: (p) => (p.processed_at ? fmtDateTime(p.processed_at) : '—'),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (p) => (
        <div className="flex gap-1.5">
          {['requested', 'approved'].includes(p.status) && (
            <>
              <button
                onClick={() => setPayTarget(p)}
                className="border border-[#e1e7d8] bg-[#f0f2eb] text-[#607052] rounded px-2 py-1 text-[10px] hover:opacity-80"
              >
                Marquer payé
              </button>
              <button
                onClick={() => setRejectTarget(p)}
                className="border border-[#f0dfdc] bg-[#f8efed] text-[#a46a62] rounded px-2 py-1 text-[10px] hover:opacity-80"
              >
                Refuser
              </button>
            </>
          )}
          {p.status === 'paid' && (
            <span className="text-[10px] text-[#64745c]">✓ Versé</span>
          )}
          {p.status === 'rejected' && (
            <span className="text-[10px] text-[#a46a62]">✗ Refusé</span>
          )}
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Versements vendeurs"
        subtitle="Contrôlez les demandes et consignez les paiements aux vendeurs."
      />

      <div className="flex flex-wrap gap-3 mb-4">
        <input
          type="search"
          placeholder="Rechercher vendeur…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] w-full sm:w-auto sm:w-full sm:w-auto sm:min-w-[240px] focus:outline-none focus:border-[#a38a6c]"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] focus:outline-none focus:border-[#a38a6c]"
        >
          <option value="">Tous les statuts</option>
          <option value="requested">Demandé</option>
          <option value="approved">Approuvé</option>
          <option value="paid">Versé</option>
          <option value="rejected">Refusé</option>
        </select>
        <span className="text-xs text-[#9a9085] self-center ml-auto">
          {payouts.length} versement{payouts.length > 1 ? 's' : ''}
        </span>
      </div>

      {isLoading ? (
        <div className="text-sm text-[#92877c]">Chargement…</div>
      ) : (
        <DataTable
          columns={columns}
          rows={payouts}
          keyExtractor={(p) => p.id}
          emptyText="Aucune demande de versement."
        />
      )}

      {/* Modal pay */}
      <Modal
        open={!!payTarget}
        title={`Verser ${payTarget ? fmtEUR(payTarget.amount) : ''} à ${payTarget?.seller_name ?? ''}`}
        onClose={() => {
          setPayTarget(null)
          setPayReference('')
          setPayNote('')
        }}
        footer={
          <>
            <button
              onClick={() => {
                setPayTarget(null)
                setPayReference('')
                setPayNote('')
              }}
              className="border border-[#c9b8a3] bg-white rounded-lg px-4 py-2 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8]"
            >
              Annuler
            </button>
            <button
              disabled={pay.isPending}
              onClick={() =>
                payTarget &&
                pay.mutate({
                  id: payTarget.id,
                  reference: payReference.trim(),
                  note: payNote.trim(),
                })
              }
              className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold font-semibold disabled:opacity-50"
            >
              {pay.isPending ? 'Versement…' : 'Confirmer le versement'}
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div className="bg-[#f0f2eb] border border-[#e1e7d8] rounded p-3 text-[#607052]">
            Le vendeur sera débité de son solde disponible. Un mouvement{' '}
            <strong>payout_debit</strong> est créé automatiquement.
          </div>
          <label className="flex flex-col gap-1">
            Référence externe (virement, mobile money…)
            <input
              value={payReference}
              onChange={(e) => setPayReference(e.target.value)}
              placeholder="Ex: VIR-2026-001"
              className="border border-[#e8e0d6] rounded-lg px-3 py-2"
            />
          </label>
          <label className="flex flex-col gap-1">
            Note interne (optionnelle)
            <textarea
              rows={2}
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              className="border border-[#e8e0d6] rounded-lg px-3 py-2"
            />
          </label>
        </div>
      </Modal>

      {/* Modal reject */}
      <Modal
        open={!!rejectTarget}
        title="Refuser le versement"
        onClose={() => {
          setRejectTarget(null)
          setRejectReason('')
        }}
        footer={
          <>
            <button
              onClick={() => {
                setRejectTarget(null)
                setRejectReason('')
              }}
              className="border border-[#c9b8a3] bg-white rounded-lg px-4 py-2 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8]"
            >
              Annuler
            </button>
            <button
              disabled={!rejectReason.trim() || reject.isPending}
              onClick={() =>
                rejectTarget &&
                reject.mutate({ id: rejectTarget.id, reason: rejectReason })
              }
              className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold font-semibold disabled:opacity-50"
            >
              {reject.isPending ? 'Refus…' : 'Confirmer le refus'}
            </button>
          </>
        }
      >
        <label className="block text-xs text-[#776d63] font-semibold mb-1">
          Motif du refus *
        </label>
        <textarea
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          rows={3}
          className="w-full border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#a38a6c]"
          placeholder="Ex: Coordonnées bancaires invalides…"
        />
      </Modal>
    </div>
  )
}