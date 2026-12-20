import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import api from '../../lib/api'
import { fmtDateTime } from '../../lib/adminHelpers'

interface Dispute {
  id: number
  order_number?: string
  subject: string
  description?: string
  type?: string
  status: string
  created_at: string
  messages?: Array<{ id: number; message: string; sender_email?: string; is_admin?: boolean; created_at: string }>
}

const TYPES = [
  { value: 'non_conforme', label: 'Produit non conforme' },
  { value: 'manquant', label: 'Produit manquant' },
  { value: 'endommage', label: 'Produit endommagé' },
  { value: 'retard', label: 'Retard de livraison' },
  { value: 'retour', label: 'Demande de retour' },
  { value: 'autre', label: 'Autre' },
]

export function ClientDisputes() {
  const qc = useQueryClient()
  const [detail, setDetail] = useState<Dispute | null>(null)
  const [reply, setReply] = useState('')
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ order_number: '', type: 'non_conforme', subject: '', description: '' })

  const { data: list = [], isLoading } = useQuery<Dispute[]>({
    queryKey: ['client-disputes'],
    queryFn: async () => {
      const r = await api.get('/disputes/')
      return Array.isArray(r.data) ? r.data : r.data?.results ?? r.data?.value ?? []
    },
  })

  const { data: detailData } = useQuery<Dispute>({
    queryKey: ['client-dispute', detail?.id],
    queryFn: async () => (await api.get(`/disputes/${detail!.id}/`)).data,
    enabled: !!detail?.id,
  })

  const create = useMutation({
    mutationFn: async () => (await api.post('/disputes/', form)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['client-disputes'] })
      setCreating(false)
      setForm({ order_number: '', type: 'non_conforme', subject: '', description: '' })
    },
  })

  const sendMessage = useMutation({
    mutationFn: async ({ id, message }: { id: number; message: string }) => {
      await api.post(`/disputes/${id}/messages/`, { message })
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['client-dispute', detail?.id] }); setReply('') },
  })

  const current = detailData ?? detail

  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="font-serif text-2xl text-[#1B2B22]">Litiges</h1>
          <p className="text-sm text-[#6B7F73] mt-1">Réclamations et retours.</p>
        </div>
        <button onClick={() => setCreating(true)} className="bg-[#1F4D3A] text-white px-4 py-2 rounded-xl text-xs font-semibold">
          + Nouveau litige
        </button>
      </div>

      {isLoading ? (
        <p className="text-sm text-[#6B7F73]">Chargement...</p>
      ) : list.length === 0 ? (
        <div className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-8 text-center text-sm text-[#6B7F73]">
          Aucun litige ouvert.
        </div>
      ) : (
        <div className="space-y-2">
          {list.map((d) => (
            <button
              key={d.id}
              onClick={() => setDetail(d)}
              className="w-full text-left bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-4 hover:border-[#3B8263] transition"
            >
              <div className="flex justify-between items-center gap-3">
                <div>
                  <strong className="text-sm text-[#1B2B22]">{d.subject}</strong>
                  <div className="text-[11px] text-[#6B7F73] mt-0.5">
                    {d.order_number ?? `#${d.id}`} · {fmtDateTime(d.created_at)}
                  </div>
                </div>
                <span className="text-[10px] uppercase bg-[#EAF2ED] text-[#1F4D3A] px-2 py-1 rounded-full whitespace-nowrap">
                  {d.status}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {creating && (
        <div className="fixed inset-0 bg-black/50 z-50 grid place-items-center p-4" onClick={() => setCreating(false)}>
          <div className="bg-[#FAFDFB] rounded-2xl w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-[#E3EFE8] flex justify-between">
              <h2 className="font-serif text-lg">Nouveau litige</h2>
              <button onClick={() => setCreating(false)} className="text-2xl text-[#6B7F73]">×</button>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); create.mutate() }} className="p-5 space-y-3">
              <Fld label="Numéro de commande *" v={form.order_number} on={(v) => setForm({ ...form, order_number: v })} />
              <label className="flex flex-col gap-1 text-xs text-[#3C5547]">
                Type
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className="border border-[#DCE8E0] rounded-lg px-3 py-2 bg-white text-xs"
                >
                  {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </label>
              <Fld label="Sujet *" v={form.subject} on={(v) => setForm({ ...form, subject: v })} />
              <label className="flex flex-col gap-1 text-xs text-[#3C5547]">
                Description *
                <textarea
                  rows={4}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="border border-[#DCE8E0] rounded-lg px-3 py-2 bg-white text-xs"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setCreating(false)} className="px-4 py-2 text-xs border border-[#DCE8E0] rounded-lg">
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={!form.order_number || !form.subject || !form.description || create.isPending}
                  className="bg-[#1F4D3A] text-white px-4 py-2 rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  {create.isPending ? 'Envoi...' : 'Créer le litige'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {current && (
        <div className="fixed inset-0 bg-black/50 z-50 grid place-items-center p-4" onClick={() => setDetail(null)}>
          <div className="bg-[#FAFDFB] rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-[#E3EFE8] flex justify-between">
              <div>
                <h2 className="font-serif text-lg text-[#1B2B22]">{current.subject}</h2>
                <p className="text-[11px] text-[#6B7F73] mt-0.5">
                  {current.order_number ?? `#${current.id}`} · {current.status}
                </p>
              </div>
              <button onClick={() => setDetail(null)} className="text-2xl text-[#6B7F73]">×</button>
            </div>
            <div className="p-5 space-y-4">
              {current.description && (
                <div className="bg-[#EAF2ED] border border-[#D0E1D7] rounded-xl p-3 text-xs text-[#3C5547]">
                  {current.description}
                </div>
              )}

              {current.messages && current.messages.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#1B2B22]">Conversation</div>
                  {current.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl text-xs ${
                        m.is_admin ? 'bg-[#EAF2ED] border border-[#D0E1D7]' : 'bg-white border border-[#E3EFE8]'
                      }`}
                    >
                      <div className="flex justify-between mb-1">
                        <strong>{m.is_admin ? 'Support' : 'Vous'}</strong>
                        <span className="text-[10px] text-[#6B7F73]">{fmtDateTime(m.created_at)}</span>
                      </div>
                      <p>{m.message}</p>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <div className="text-xs font-semibold text-[#1B2B22] mb-2">Répondre</div>
                <textarea
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  rows={3}
                  placeholder="Votre message..."
                  className="w-full border border-[#DCE8E0] rounded-lg px-3 py-2 bg-white text-xs"
                />
                <button
                  onClick={() => sendMessage.mutate({ id: current.id, message: reply })}
                  disabled={!reply.trim() || sendMessage.isPending}
                  className="mt-2 bg-[#1F4D3A] text-white px-4 py-2 rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  {sendMessage.isPending ? 'Envoi...' : 'Envoyer'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Fld({ label, v, on }: { label: string; v: string; on: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-[#3C5547]">
      {label}
      <input
        value={v}
        onChange={(e) => on(e.target.value)}
        className="border border-[#DCE8E0] rounded-lg px-3 py-2 bg-white text-[#1B2B22] text-xs focus:outline-none focus:border-[#3B8263]"
      />
    </label>
  )
}