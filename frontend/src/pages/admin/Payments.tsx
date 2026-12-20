import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import api from '../../lib/api'
import { fmtEUR, fmtDateTime } from '../../lib/adminHelpers'
import { PageHeader } from '../../components/admin/PageHeader'
import { DataTable, type Column } from '../../components/admin/DataTable'
import { StatusPill } from '../../components/admin/StatusPill'
import { Modal } from '../../components/admin/Modal'
import { ProtectedImage } from '../../components/admin/ProtectedImage'

interface PaymentProof {
  id: number
  order: number
  order_number: string | null
  order_total: string | null
  user_email: string | null
  file: string
  file_url: string
  note: string
  status: string
  rejection_reason: string
  verified_by_email: string | null
  verified_at: string | null
}

export function AdminPayments() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [preview, setPreview] = useState<PaymentProof | null>(null)
  const [refuseTarget, setRefuseTarget] = useState<PaymentProof | null>(null)
  const [refuseReason, setRefuseReason] = useState('')

  const { data, isLoading } = useQuery<PaymentProof[]>({
    queryKey: ['admin-payments'],
    queryFn: async () => {
      const res = await api.get('/admin/payments/proofs/')
      return Array.isArray(res.data) ? res.data : res.data?.value ?? []
    },
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin-payments'] })
    qc.invalidateQueries({ queryKey: ['admin-orders'] })
    qc.invalidateQueries({ queryKey: ['admin-dashboard'] })
  }

  const accept = useMutation({
    mutationFn: async (id: number) => {
      await api.post(`/admin/payments/proofs/${id}/accept/`)
    },
    onSuccess: () => {
      invalidate()
      setPreview(null)
    },
  })

  const refuse = useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason: string }) => {
      await api.post(`/admin/payments/proofs/${id}/refuse/`, { reason })
    },
    onSuccess: () => {
      invalidate()
      setRefuseTarget(null)
      setRefuseReason('')
      setPreview(null)
    },
  })

  const proofs = useMemo(() => {
    if (!data) return []
    let list = data
    if (statusFilter) list = list.filter((p) => p.status === statusFilter)
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((p) =>
        `${p.order_number ?? ''} ${p.user_email ?? ''}`.toLowerCase().includes(q)
      )
    }
    return list
  }, [data, search, statusFilter])

  const columns: Column<PaymentProof>[] = [
    {
      key: 'order',
      label: 'Commande',
      render: (p) => <strong className="text-[#433c35]">{p.order_number ?? '—'}</strong>,
    },
    { key: 'client', label: 'Client', render: (p) => p.user_email ?? '—' },
    {
      key: 'amount',
      label: 'Montant',
      render: (p) => <strong>{fmtEUR(p.order_total ?? 0)}</strong>,
    },
    {
      key: 'status',
      label: 'Statut',
      render: (p) => <StatusPill status={p.status} gender="f" />,
    },
    {
      key: 'verified',
      label: 'Verifie le',
      render: (p) => (p.verified_at ? fmtDateTime(p.verified_at) : '—'),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (p) => (
        <div className="flex gap-1.5">
          <button
            onClick={() => setPreview(p)}
            className="border border-[#ece6de] bg-white text-[#877968] rounded px-2 py-1 text-[10px] hover:bg-[#f5f0e8]"
          >
            Voir
          </button>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Paiements"
        subtitle="Verifiez les preuves de paiement envoyees par les clients."
      />

      <div className="flex flex-wrap gap-3 mb-4">
        <input
          type="search"
          placeholder="Rechercher par commande ou client…"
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
          <option value="en_attente">En attente</option>
          <option value="accepte">Accepte</option>
          <option value="refuse">Refuse</option>
        </select>
        <span className="text-xs text-[#9a9085] self-center ml-auto">
          {proofs.length} preuve{proofs.length > 1 ? 's' : ''}
        </span>
      </div>

      {isLoading ? (
        <div className="text-sm text-[#92877c]">Chargement…</div>
      ) : (
        <DataTable
          columns={columns}
          rows={proofs}
          keyExtractor={(p) => p.id}
          emptyText="Aucune preuve de paiement."
        />
      )}

      {/* Modal previsualisation */}
      <Modal
        open={!!preview}
        title={
          preview ? `Preuve — ${preview.order_number ?? 'commande #' + preview.id}` : ''
        }
        onClose={() => setPreview(null)}
        footer={
          preview && preview.status === 'en_attente' ? (
            <>
              <button
                onClick={() => setRefuseTarget(preview)}
                className="border border-[#f0dfdc] bg-[#f8efed] text-[#a46a62] rounded-lg px-4 py-2 text-xs"
              >
                Refuser
              </button>
              <button
                disabled={accept.isPending}
                onClick={() => accept.mutate(preview.id)}
                className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold font-semibold disabled:opacity-50"
              >
                {accept.isPending ? 'Acceptation…' : 'Accepter le paiement'}
              </button>
            </>
          ) : (
            <button
              onClick={() => setPreview(null)}
              className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold font-semibold"
            >
              Fermer
            </button>
          )
        }
      >
        {preview && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-[#988e83]">Client</div>
                <strong>{preview.user_email ?? '—'}</strong>
              </div>
              <div>
                <div className="text-[#988e83]">Montant</div>
                <strong>{fmtEUR(preview.order_total ?? 0)}</strong>
              </div>
              <div>
                <div className="text-[#988e83]">Statut</div>
                <StatusPill status={preview.status} gender="f" />
              </div>
            </div>
            {preview.note && (
              <div className="text-xs">
                <div className="text-[#988e83] mb-1">Note client</div>
                <div className="bg-[#faf8f4] border border-[#f0ebe5] rounded p-2">
                  {preview.note}
                </div>
              </div>
            )}
            <div>
              <div className="text-[#988e83] text-xs mb-1">Justificatif</div>
              <div className="rounded overflow-hidden border border-[#f0ebe5] bg-[#f5f0e8]">
                <ProtectedImage
                  src={preview.file_url}
                  alt={`Preuve ${preview.id}`}
                  className="w-full max-h-[480px] object-contain"
                />
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal refus */}
      <Modal
        open={!!refuseTarget}
        title={`Refuser la preuve ${refuseTarget?.order_number ?? ''}`}
        onClose={() => {
          setRefuseTarget(null)
          setRefuseReason('')
        }}
        footer={
          <>
            <button
              onClick={() => {
                setRefuseTarget(null)
                setRefuseReason('')
              }}
              className="border border-[#c9b8a3] bg-white rounded-lg px-4 py-2 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8]"
            >
              Annuler
            </button>
            <button
              disabled={!refuseReason.trim() || refuse.isPending}
              onClick={() =>
                refuseTarget &&
                refuse.mutate({ id: refuseTarget.id, reason: refuseReason })
              }
              className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold font-semibold disabled:opacity-50"
            >
              {refuse.isPending ? 'Refus…' : 'Confirmer le refus'}
            </button>
          </>
        }
      >
        <label className="block text-xs text-[#776d63] font-semibold mb-1">
          Motif du refus *
        </label>
        <textarea
          value={refuseReason}
          onChange={(e) => setRefuseReason(e.target.value)}
          rows={3}
          className="w-full border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#a38a6c]"
          placeholder="Ex: Montant incorrect, preuve illisible…"
        />
      </Modal>
    </div>
  )
}