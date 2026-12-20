import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import api from '../../lib/api'
import { fmtDateTime } from '../../lib/adminHelpers'
import { PageHeader } from '../../components/admin/PageHeader'
import { DataTable, type Column } from '../../components/admin/DataTable'
import { StatusPill } from '../../components/admin/StatusPill'
import { Modal } from '../../components/admin/Modal'

interface Dispute {
  id: number
  user_email: string
  order_number: string
  type: string
  status: string
  subject: string
  description: string
  messages: Array<{ id: number; sender_email: string; message: string; is_admin: boolean; created_at: string }>
  created_at: string
}

const RESOLUTIONS = [
  { value: 'remboursement_total', label: 'Remboursement total' },
  { value: 'remboursement_partiel', label: 'Remboursement partiel' },
  { value: 'remplacement', label: 'Remplacement' },
  { value: 'rejet', label: 'Rejet' },
  { value: 'autre', label: 'Autre' },
]

export function AdminDisputes() {
  const qc = useQueryClient()
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [detail, setDetail] = useState<Dispute | null>(null)
  const [message, setMessage] = useState('')
  const [resolution, setResolution] = useState('remboursement_partiel')
  const [note, setNote] = useState('')
  const [refundAmount, setRefundAmount] = useState('')

  const { data, isLoading } = useQuery<Dispute[]>({
    queryKey: ['admin-disputes'],
    queryFn: async () => {
      const r = await api.get('/admin/disputes/')
      return Array.isArray(r.data) ? r.data : r.data?.value ?? []
    },
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin-disputes'] })
    qc.invalidateQueries({ queryKey: ['admin-dashboard'] })
  }

  const sendMessage = useMutation({
    mutationFn: async ({ id, message }: { id: number; message: string }) => { await api.post(`/admin/disputes/${id}/messages/`, { message }) },
    onSuccess: () => { invalidate(); setMessage('') },
  })

  const resolve = useMutation({
    mutationFn: async ({ id, resolution, note, refund_amount }: { id: number; resolution: string; note: string; refund_amount: string }) => {
      await api.post(`/admin/disputes/${id}/resolve/`, { resolution, note, refund_amount: refund_amount || null })
    },
    onSuccess: () => { invalidate(); setNote(''); setRefundAmount(''); setDetail(null) },
  })

  const disputes = useMemo(() => {
    if (!data) return []
    let list = data
    if (statusFilter) list = list.filter((d) => d.status === statusFilter)
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((d) => `${d.subject} ${d.user_email} ${d.order_number}`.toLowerCase().includes(q))
    }
    return list
  }, [data, statusFilter, search])

  const columns: Column<Dispute>[] = [
    { key: 'id', label: 'N°', render: (d) => <strong>#{d.id}</strong> },
    { key: 'subject', label: 'Sujet', render: (d) => d.subject },
    { key: 'client', label: 'Client', render: (d) => d.user_email },
    { key: 'order', label: 'Commande', render: (d) => d.order_number },
    { key: 'status', label: 'Statut', render: (d) => <StatusPill status={d.status} gender="m" /> },
    { key: 'created', label: 'Ouvert le', render: (d) => fmtDateTime(d.created_at) },
    {
      key: 'actions',
      label: 'Actions',
      render: (d) => (
        <button onClick={() => setDetail(d)} className="border border-[#ece6de] bg-white text-[#877968] rounded px-2 py-1 text-[10px] hover:bg-[#f5f0e8]">Ouvrir</button>
      ),
    },
  ]

  const canResolve = detail && ['ouverte', 'en_cours'].includes(detail.status)

  return (
    <div>
      <PageHeader title="Litiges" subtitle="Centralisez les réclamations." />
      <div className="flex flex-wrap gap-3 mb-4">
        <input type="search" placeholder="Rechercher…" value={search} onChange={(e) => setSearch(e.target.value)} className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] w-full sm:w-auto sm:w-full sm:w-auto sm:min-w-[240px]" />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa]">
          <option value="">Tous les statuts</option>
          <option value="ouverte">Ouverte</option>
          <option value="en_cours">En cours</option>
          <option value="resolue">Résolue</option>
          <option value="rejetee">Rejetée</option>
        </select>
        <span className="text-xs text-[#9a9085] self-center ml-auto">{disputes.length} litige{disputes.length > 1 ? 's' : ''}</span>
      </div>
      {isLoading ? <div className="text-sm text-[#92877c]">Chargement…</div> : (
        <DataTable columns={columns} rows={disputes} keyExtractor={(d) => d.id} emptyText="Aucun litige." />
      )}
      <Modal
        open={!!detail}
        title={detail ? `Litige #${detail.id} — ${detail.subject}` : ''}
        onClose={() => setDetail(null)}
        footer={<button onClick={() => setDetail(null)} className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold">Fermer</button>}
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div><div className="text-[#988e83]">Client</div><strong>{detail.user_email}</strong></div>
              <div><div className="text-[#988e83]">Commande</div><strong>{detail.order_number}</strong></div>
              <div><div className="text-[#988e83]">Statut</div><StatusPill status={detail.status} gender="m" /></div>
            </div>
            <div>
              <div className="text-[#988e83] text-xs mb-1">Description</div>
              <div className="bg-[#faf8f4] border border-[#f0ebe5] rounded p-3 text-xs">{detail.description}</div>
            </div>
            <div>
              <div className="text-[#988e83] text-xs mb-2">Messages ({detail.messages.length})</div>
              <div className="space-y-2">
                {detail.messages.map((m) => (
                  <div key={m.id} className={`border rounded p-2 text-xs ${m.is_admin ? 'border-[#e1e7d8] bg-[#f0f2eb]' : 'border-[#f0ebe5] bg-white'}`}>
                    <div className="flex justify-between items-center mb-1">
                      <strong>{m.is_admin ? 'Vous' : m.sender_email}</strong>
                      <span className="text-[10px] text-[#a69c91]">{fmtDateTime(m.created_at)}</span>
                    </div>
                    <div>{m.message}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* ✅ FORMULAIRE MESSAGE TOUJOURS VISIBLE */}
            <div className="border-t border-[#f0ebe5] pt-4">
              <div className="text-[#988e83] text-xs mb-1">Répondre au client</div>
              <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={2} className="w-full border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs" placeholder="Votre message au client…" />
              <button disabled={!message.trim() || sendMessage.isPending} onClick={() => sendMessage.mutate({ id: detail.id, message })} className="mt-2 bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50">
                {sendMessage.isPending ? 'Envoi…' : 'Envoyer le message'}
              </button>
            </div>

            {/* Résolution uniquement si non résolu */}
            {canResolve && (
              <div className="border-t border-[#f0ebe5] pt-4 space-y-2">
                <div className="text-[#988e83] text-xs">Résoudre le litige</div>
                <select value={resolution} onChange={(e) => setResolution(e.target.value)} className="w-full border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs">
                  {RESOLUTIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Note…" className="w-full border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs" />
                {(resolution === 'remboursement_total' || resolution === 'remboursement_partiel') && (
                  <input type="number" step="0.01" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} placeholder="Montant remboursement (€)" className="w-full border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs" />
                )}
                <button disabled={!note.trim() || resolve.isPending} onClick={() => resolve.mutate({ id: detail.id, resolution, note, refund_amount: refundAmount })} className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50">
                  {resolve.isPending ? 'Traitement…' : 'Résoudre'}
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}