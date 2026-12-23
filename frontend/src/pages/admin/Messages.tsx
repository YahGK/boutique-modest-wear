import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface ContactMessage {
  id: number
  name?: string
  email?: string
  subject?: string
  message?: string
  is_read?: boolean
  is_replied?: boolean
  reply?: string
  created_at?: string
}

export function AdminMessages() {
  const qc = useQueryClient()
  const [selected, setSelected] = useState<ContactMessage | null>(null)
  const [reply, setReply] = useState('')

  const { data, isLoading, isError, error } = useAdminList<ContactMessage>('/admin/contact/messages/')
  const messages = unwrapList<ContactMessage>(data)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  const sendReply = async () => {
    if (!selected || !reply.trim()) return
    try {
      await api.post(`/admin/contact/messages/${selected.id}/reply/`, { reply })
      setSelected(null); setReply(''); refresh()
    } catch (e: any) { alert(e?.response?.data?.detail || 'Erreur') }
  }

  const markRead = async (id: number) => {
    try {
      await api.patch(`/admin/contact/messages/${id}/`, { is_read: true })
      refresh()
    } catch (e: any) { alert(e?.response?.data?.detail || 'Erreur') }
  }

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} — {(error as any)?.response?.data?.detail || 'Endpoint introuvable'}
      </div>
    )
  }

  return (
    <div>
      <AdminPageHeader kicker="Support" title="Messages" subtitle="Messages reçus via le formulaire de contact" />

      {isLoading ? (
        <div className="py-10 text-muted">Chargement…</div>
      ) : messages.length === 0 ? (
        <div className="store-empty"><h2>Aucun message</h2><p>Aucun message de contact pour le moment.</p></div>
      ) : (
        <div className="grid gap-4">
          {messages.map((m) => (
            <div key={m.id} className={`border p-4 bg-surface ${m.is_read ? 'border-line' : 'border-accent'}`}>
              <div className="flex justify-between items-start gap-4 mb-2">
                <div>
                  <div className="font-display text-[18px] font-medium">{m.subject || '(Sans sujet)'}</div>
                  <div className="text-[11px] text-muted">
                    {m.name || '—'} · {m.email || '—'} · {m.created_at ? new Date(m.created_at).toLocaleDateString('fr-FR') : '—'}
                  </div>
                </div>
                <span className={`inline-block px-2 py-1 text-[10px] font-bold uppercase ${
                  m.is_read ? 'bg-surface-alt text-muted' : 'bg-accent-soft text-accent-dark'
                }`}>
                  {m.is_read ? 'Lu' : 'Nouveau'}
                </span>
              </div>
              <p className="text-[13px] text-ink leading-[1.7] mb-3">{m.message}</p>
              <div className="flex gap-2 justify-end">
                {!m.is_read && (
                  <button onClick={() => markRead(m.id)} className="btn btn-outline btn-sm">Marquer comme lu</button>
                )}
                <button onClick={() => { setSelected(m); setReply(m.reply || '') }} className="btn btn-gold btn-sm">
                  {m.is_replied ? 'Voir / modifier la réponse' : 'Répondre'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-paper border border-line p-6 max-w-lg w-full">
            <h3 className="font-display text-[22px] mb-2">Répondre au message</h3>
            <p className="text-[12px] text-muted mb-4">
              À : {selected.email} — Sujet : {selected.subject || '(Sans sujet)'}
            </p>
            <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={6}
              placeholder="Votre réponse…"
              className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent mb-4" />
            <div className="flex gap-2 justify-end">
              <button onClick={() => { setSelected(null); setReply('') }} className="btn btn-outline btn-sm">Annuler</button>
              <button onClick={sendReply} disabled={!reply.trim()} className="btn btn-gold btn-sm">Envoyer la réponse</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}