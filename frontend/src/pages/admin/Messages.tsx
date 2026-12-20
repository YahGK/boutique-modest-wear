import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import api from '../../lib/api'
import { fmtDateTime } from '../../lib/adminHelpers'
import { PageHeader } from '../../components/admin/PageHeader'
import { DataTable, type Column } from '../../components/admin/DataTable'
import { StatusPill } from '../../components/admin/StatusPill'
import { Modal } from '../../components/admin/Modal'

interface ContactMessage {
  id: number
  name: string
  email: string
  phone: string
  subject: string
  message: string
  status: string
  reply_body: string
  replied_at: string | null
  created_at: string
}

export function AdminMessages() {
  const qc = useQueryClient()
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [detail, setDetail] = useState<ContactMessage | null>(null)
  const [reply, setReply] = useState('')

  const { data, isLoading } = useQuery<ContactMessage[]>({
    queryKey: ['admin-contact'],
    queryFn: async () => {
      const r = await api.get('/admin/contact/messages/')
      return Array.isArray(r.data) ? r.data : r.data?.value ?? []
    },
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin-contact'] })
  const sendReply = useMutation({
    mutationFn: async ({ id, reply }: { id: number; reply: string }) => { await api.post(`/admin/contact/messages/${id}/reply/`, { reply_body: reply }) },
    onSuccess: () => { invalidate(); setReply(''); setDetail(null) },
  })

  const messages = useMemo(() => {
    if (!data) return []
    let list = data
    if (statusFilter) list = list.filter((m) => m.status === statusFilter)
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((m) => `${m.name} ${m.email} ${m.subject} ${m.message}`.toLowerCase().includes(q))
    }
    return list
  }, [data, statusFilter, search])

  const columns: Column<ContactMessage>[] = [
    { key: 'name', label: 'Expéditeur', render: (m) => <strong>{m.name}</strong> },
    { key: 'email', label: 'Email', render: (m) => m.email },
    { key: 'subject', label: 'Sujet', render: (m) => m.subject },
    { key: 'status', label: 'Statut', render: (m) => <StatusPill status={m.status} gender="m" /> },
    { key: 'created', label: 'Reçu le', render: (m) => fmtDateTime(m.created_at) },
    {
      key: 'actions',
      label: 'Actions',
      render: (m) => (
        <button onClick={() => { setDetail(m); setReply(m.reply_body ?? '') }} className="border border-[#ece6de] bg-white text-[#877968] rounded px-2 py-1 text-[10px] hover:bg-[#f5f0e8]">Ouvrir</button>
      ),
    },
  ]

  return (
    <div>
      <PageHeader title="Messages" subtitle="Demandes de contact et support." />
      <div className="flex flex-wrap gap-3 mb-4">
        <input type="search" placeholder="Rechercher…" value={search} onChange={(e) => setSearch(e.target.value)} className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] w-full sm:w-auto sm:w-full sm:w-auto sm:min-w-[240px]" />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa]">
          <option value="">Tous les statuts</option>
          <option value="nouveau">Nouveau</option>
          <option value="en_cours">En cours</option>
          <option value="repondu">Répondu</option>
          <option value="ferme">Fermé</option>
        </select>
        <span className="text-xs text-[#9a9085] self-center ml-auto">{messages.length} message{messages.length > 1 ? 's' : ''}</span>
      </div>
      {isLoading ? <div className="text-sm text-[#92877c]">Chargement…</div> : (
        <DataTable columns={columns} rows={messages} keyExtractor={(m) => m.id} emptyText="Aucun message." />
      )}
      <Modal
        open={!!detail}
        title={detail ? detail.subject : ''}
        onClose={() => { setDetail(null); setReply('') }}
        footer={
          <>
            <button onClick={() => { setDetail(null); setReply('') }} className="border border-[#c9b8a3] bg-white rounded-lg px-4 py-2 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8]">Fermer</button>
            <button disabled={!reply.trim() || sendReply.isPending} onClick={() => detail && sendReply.mutate({ id: detail.id, reply })} className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50">
              {sendReply.isPending ? 'Envoi…' : 'Envoyer la réponse'}
            </button>
          </>
        }
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div><div className="text-[#988e83]">De</div><strong>{detail.name}</strong></div>
              <div><div className="text-[#988e83]">Email</div><strong>{detail.email}</strong></div>
              <div><div className="text-[#988e83]">Statut</div><StatusPill status={detail.status} gender="m" /></div>
            </div>
            <div>
              <div className="text-[#988e83] text-xs mb-1">Message</div>
              <div className="bg-[#faf8f4] border border-[#f0ebe5] rounded p-3 text-xs whitespace-pre-wrap">{detail.message}</div>
            </div>
            <div>
              <div className="text-[#988e83] text-xs mb-1">Réponse</div>
              <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={4} className="w-full border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs" placeholder="Votre réponse au client…" />
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}