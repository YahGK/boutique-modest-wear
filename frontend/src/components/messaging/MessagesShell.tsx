import { useEffect, useRef, useState, type DragEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'

type Target = { kind: string; user_id?: number | null; store_slug?: string; label: string }
type OtherParticipant = { id: number | null; name: string; email: string; role: string; logo: string | null; store_slug: string | null }
type StoreBrief = { id: number; name: string; slug: string; logo: string | null }
type Attachment = { id: number; mime: string; size: number; original_name: string; url: string }
type Message = {
  id: number
  sender_id: number | null
  sender_name: string
  sender_role: string
  body: string
  created_at: string | null
  attachments: Attachment[]
}
type Conversation = {
  id: number
  kind: string
  subject?: string | null
  title?: string | null
  is_resolved: boolean
  resolved_at: string | null
  resolved_by: string
  store: StoreBrief | null
  other_participant: OtherParticipant | null
  unread_count: number
  created_at: string | null
  updated_at: string | null
  last_message: Message | null
}
type Scope = { key: string; label: string }
type Props = {
  role: 'client' | 'vendeur' | 'admin'
  scopes: Scope[]
  showResolved?: boolean
  showContactLink?: boolean
}

const MAX_FILE_SIZE = 5 * 1024 * 1024
const ALLOWED_EXT = ['jpg', 'jpeg', 'png', 'pdf']
const MAX_FILES = 5

const fmtDateTime = (s: string | null | undefined) => {
  if (!s) return '—'
  const d = new Date(s)
  if (isNaN(d.getTime())) return '—'
  const now = new Date()
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  if (sameDay) return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' })
}

const convTitle = (c: Conversation) =>
  c.subject || c.title || c.other_participant?.name || c.store?.name || 'Conversation'

export function MessagesShell({ role, scopes, showResolved, showContactLink }: Props) {
  const qc = useQueryClient()

  const [activeScope, setActiveScope] = useState(scopes[0]?.key || '')
  const [filter, setFilter] = useState<'all' | 'unread' | 'resolved'>('all')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [mobileView, setMobileView] = useState<'list' | 'conv'>('list')
  const [body, setBody] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [dragOver, setDragOver] = useState(false)
  const [sending, setSending] = useState(false)
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null)
  const [newOpen, setNewOpen] = useState(false)
  const [newKind, setNewKind] = useState('')
  const [newTargetId, setNewTargetId] = useState('')
  const [newStoreSlug, setNewStoreSlug] = useState('')
  const [newBody, setNewBody] = useState('')
  const [creating, setCreating] = useState(false)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const messagesEndRef = useRef<HTMLDivElement | null>(null)

  const showToast = (type: 'ok' | 'err', msg: string) => {
    setToast({ type, msg })
    window.setTimeout(() => setToast(null), 3000)
  }

  const listQ = useQuery<Conversation[]>({
    queryKey: ['messaging-conversations', activeScope, filter, search],
    queryFn: async () => {
      const params: Record<string, string> = { scope: activeScope, filter }
      if (search.trim()) params.search = search.trim()
      const res = await api.get('/messages/conversations/', { params })
      const data = res.data
      return Array.isArray(data) ? data : data?.results || []
    },
  })
  const conversations = listQ.data || []

  const detailQ = useQuery<{ conversation: Conversation; messages: Message[] }>({
    queryKey: ['messaging-conversation', selectedId],
    queryFn: async () => (await api.get(`/messages/conversations/${selectedId}/`)).data,
    enabled: !!selectedId,
  })

  const targetsQ = useQuery<{ targets: Target[] }>({
    queryKey: ['messaging-targets'],
    queryFn: async () => (await api.get('/messages/targets/')).data,
    enabled: newOpen,
  })

  useEffect(() => {
    const conv = detailQ.data?.conversation
    if (conv && conv.unread_count > 0) {
      api.post(`/messages/conversations/${conv.id}/read/`).then(() => {
        qc.invalidateQueries({ queryKey: ['messaging-conversations'] })
        qc.invalidateQueries({ queryKey: ['messaging-conversation', selectedId] })
      }).catch(() => {})
    }
  }, [detailQ.data?.conversation?.id, detailQ.data?.conversation?.unread_count, qc, selectedId])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [detailQ.data?.messages?.length])

  useEffect(() => {
    setSelectedId(null)
    setFilter('all')
    setMobileView('list')
  }, [activeScope])

  const addFiles = (newFiles: File[]) => {
    const errors: string[] = []
    const valid = newFiles.filter((f) => {
      const ext = (f.name.split('.').pop() || '').toLowerCase()
      if (!ALLOWED_EXT.includes(ext)) {
        errors.push(`Format non autorisé : ${f.name}`)
        return false
      }
      if (f.size > MAX_FILE_SIZE) {
        errors.push(`Trop volumineux (5 Mo max) : ${f.name}`)
        return false
      }
      return true
    })
    if (errors.length > 0) showToast('err', errors[0])
    if (valid.length > 0) {
      setFiles((prev) => [...prev, ...valid].slice(0, MAX_FILES))
    }
  }

  const removeFile = (idx: number) =>
    setFiles((prev) => prev.filter((_, i) => i !== idx))

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragOver(false)
    if (e.dataTransfer.files) addFiles(Array.from(e.dataTransfer.files))
  }

  const send = async () => {
    if (!selectedId) return
    if (!body.trim() && files.length === 0) {
      showToast('err', 'Message vide.')
      return
    }
    setSending(true)
    try {
      if (files.length === 0) {
        await api.post(`/messages/conversations/${selectedId}/messages/`, {
          body: body.trim(),
        })
      } else {
        for (let i = 0; i < files.length; i++) {
          const fd = new FormData()
          fd.append('body', i === files.length - 1 ? body.trim() : '')
          fd.append('file', files[i])
          await api.post(`/messages/conversations/${selectedId}/messages/`, fd, {
            headers: { 'Content-Type': 'multipart/form-data' },
          })
        }
      }
      setBody('')
      setFiles([])
      if (fileRef.current) fileRef.current.value = ''
      await qc.invalidateQueries({ queryKey: ['messaging-conversation', selectedId] })
      await qc.invalidateQueries({ queryKey: ['messaging-conversations'] })
    } catch (e: any) {
      showToast('err', e?.response?.data?.detail || "Erreur lors de l'envoi.")
    } finally {
      setSending(false)
    }
  }

  const hideConversation = async () => {
    if (!selectedId) return
    if (!window.confirm('Supprimer cette conversation ? Elle ne sera masquée que pour vous.')) return
    try {
      await api.delete(`/messages/conversations/${selectedId}/`)
      setSelectedId(null)
      setMobileView('list')
      await qc.invalidateQueries({ queryKey: ['messaging-conversations'] })
      showToast('ok', 'Conversation supprimée.')
    } catch (e: any) {
      showToast('err', e?.response?.data?.detail || 'Erreur.')
    }
  }

  const hideMessage = async (msgId: number) => {
    if (!window.confirm('Supprimer ce message ? Il ne sera masqué que pour vous.')) return
    try {
      await api.delete(`/messages/messages/${msgId}/`)
      await qc.invalidateQueries({ queryKey: ['messaging-conversation', selectedId] })
      showToast('ok', 'Message supprimé.')
    } catch (e: any) {
      showToast('err', e?.response?.data?.detail || 'Erreur.')
    }
  }

  const resolveConversation = async (mode: 'resolve' | 'reopen') => {
    if (!selectedId) return
    try {
      if (mode === 'resolve') {
        await api.post(`/messages/conversations/${selectedId}/resolve/`)
        showToast('ok', 'Conversation marquée comme traitée.')
      } else {
        await api.delete(`/messages/conversations/${selectedId}/resolve/`)
        showToast('ok', 'Conversation rouverte.')
      }
      await qc.invalidateQueries({ queryKey: ['messaging-conversation', selectedId] })
      await qc.invalidateQueries({ queryKey: ['messaging-conversations'] })
    } catch (e: any) {
      showToast('err', e?.response?.data?.detail || 'Erreur.')
    }
  }

  const openNewModal = () => {
    setNewKind('')
    setNewTargetId('')
    setNewStoreSlug('')
    setNewBody('')
    setNewOpen(true)
  }

  const createNewConversation = async () => {
    if (!newKind) {
      showToast('err', 'Choisissez un destinataire.')
      return
    }
    setCreating(true)
    try {
      const payload: Record<string, any> = { kind: newKind }
      if (newKind === 'client_vendor' && role === 'client') {
        if (!newStoreSlug) {
          showToast('err', 'Choisissez une boutique.')
          setCreating(false)
          return
        }
        payload.store_slug = newStoreSlug
      }
      if (role === 'admin') {
        if (!newTargetId) {
          showToast('err', 'Choisissez un destinataire.')
          setCreating(false)
          return
        }
        payload.target_user_id = Number(newTargetId)
      }
      if (newBody.trim()) payload.body = newBody.trim()
      const res = await api.post('/messages/conversations/', payload)
      const convId = res.data?.id
      setNewOpen(false)
      await qc.invalidateQueries({ queryKey: ['messaging-conversations'] })
      if (convId) {
        setSelectedId(convId)
        setMobileView('conv')
      }
    } catch (e: any) {
      showToast('err', e?.response?.data?.detail || 'Erreur lors de la création.')
    } finally {
      setCreating(false)
    }
  }

  const selected = detailQ.data?.conversation
  const messages = detailQ.data?.messages || []
  const canResolve = role === 'vendeur' || role === 'admin'
  const targets = targetsQ.data?.targets || []
  const targetClients = targets.filter((t) => t.kind === 'client_admin' && t.user_id)
  const targetVendors = targets.filter((t) => t.kind === 'vendor_admin' && t.user_id)
  const targetStores = targets.filter((t) => t.kind === 'client_vendor' && t.store_slug)

  const newKindOptions: { value: string; label: string }[] = []
  if (role === 'client') {
    newKindOptions.push({ value: 'client_vendor', label: 'Écrire à un vendeur (boutique)' })
    newKindOptions.push({ value: 'client_admin', label: "Écrire à l'administrateur" })
  } else if (role === 'vendeur') {
    newKindOptions.push({ value: 'vendor_admin', label: "Écrire à l'administrateur" })
  } else if (role === 'admin') {
    newKindOptions.push({ value: 'client_admin', label: 'Écrire à un client' })
    newKindOptions.push({ value: 'vendor_admin', label: 'Écrire à un vendeur' })
  }

  const filterOptions: { key: 'all' | 'unread' | 'resolved'; label: string }[] = [
    { key: 'all', label: 'Tous' },
    { key: 'unread', label: 'Non lus' },
    ...(showResolved ? [{ key: 'resolved' as const, label: 'Traités' }] : []),
  ]

  return (
    <div className="messages-shell-root flex h-full w-full min-h-0 flex-1 flex-col overflow-hidden bg-white p-0 m-0">
      <div className="flex flex-1 min-h-0 overflow-hidden">

        {/* LISTE */}
        <aside
          className={`w-full max-w-[340px] shrink-0 flex-col min-h-0 overflow-hidden border-r border-line bg-white ${
            selectedId && mobileView === 'conv' ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="flex gap-2 px-3 py-2.5 border-b border-line shrink-0">
            {scopes.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setActiveScope(s.key)}
                className={`flex-1 h-9 text-[10px] font-bold tracking-[.14em] uppercase whitespace-nowrap transition border ${
                  activeScope === s.key
                    ? 'bg-ink text-paper border-ink'
                    : 'bg-white text-ink border-line hover:border-ink'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="flex gap-2 px-3 py-2 border-b border-line shrink-0">
            {filterOptions.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`h-8 px-3 text-[10px] font-bold tracking-[.1em] uppercase whitespace-nowrap transition border ${
                  filter === f.key
                    ? 'bg-ink text-paper border-ink'
                    : 'bg-white text-ink border-line hover:border-ink'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 px-3 py-2 border-b border-line shrink-0">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher…"
              className="flex-1 h-9 min-w-0 px-3 text-[12px] text-ink border border-line bg-white outline-none"
            />
            <button
              type="button"
              onClick={openNewModal}
              className="h-9 px-3 bg-ink text-paper text-[10px] font-bold tracking-[.1em] uppercase whitespace-nowrap"
            >
              + Nouveau
            </button>
          </div>

          {showContactLink && (
            <a
              href="/admin/contact-messages"
              className="block px-3 py-2 text-[11px] font-semibold text-[#8C6A2E] border-b border-line shrink-0"
            >
              Formulaire de contact →
            </a>
          )}

          <div className="flex-1 overflow-y-auto min-h-0 no-scrollbar">
            {listQ.isLoading && (
              <div className="px-4 py-6 text-center text-[12px] text-muted">Chargement…</div>
            )}
            {!listQ.isLoading && conversations.length === 0 && (
              <div className="px-4 py-6 text-center text-[12px] text-muted">
                Aucune conversation.
              </div>
            )}
            {conversations.map((c) => {
              const title = convTitle(c)
              const isActive = selectedId === c.id
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(c.id)
                    setMobileView('conv')
                  }}
                  className={`w-full text-left px-3 py-2.5 border-b border-line transition ${
                    isActive ? 'bg-[#f1e5c9]' : 'bg-white hover:bg-[#faf7f0]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-ink truncate">{title}</span>
                    <span className="text-[10px] text-muted shrink-0">
                      {fmtDateTime(c.updated_at)}
                    </span>
                  </div>
                  <div className="text-[11px] text-muted truncate mt-1">
                    {c.last_message?.body || '—'}
                  </div>
                  {c.unread_count > 0 && (
                    <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-[#1B2B22]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#1B2B22] inline-block" />
                      Non lu
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </aside>

        {/* CONVERSATION */}
        <section
          className={`flex-1 min-w-0 min-h-0 flex-col overflow-hidden bg-white ${
            selectedId && mobileView === 'conv' ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!selectedId ? (
            <div className="flex-1 flex items-center justify-center p-10 text-center">
              <div>
                <div
                  className="text-[20px] text-ink mb-2"
                  style={{ fontFamily: 'Cormorant Garamond, serif' }}
                >
                  Sélectionnez une conversation
                </div>
                <div className="text-[12px] text-muted">
                  Cliquez sur un message à gauche pour l’ouvrir.
                </div>
              </div>
            </div>
          ) : detailQ.isLoading ? (
            <div className="flex-1 flex items-center justify-center p-10 text-[12px] text-muted">
              Chargement…
            </div>
          ) : !selected ? (
            <div className="flex-1 flex items-center justify-center p-10 text-[12px] text-muted">
              Conversation introuvable.
            </div>
          ) : (
            <>
              <div className="shrink-0 px-5 py-3 border-b border-line flex items-start justify-between gap-3 bg-white">
                <div className="min-w-0 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMobileView('list')}
                    aria-label="Retour"
                    className="md:hidden h-9 w-9 border border-line bg-white text-ink flex items-center justify-center"
                  >
                    ←
                  </button>
                  <div className="min-w-0">
                    <h2
                      className="truncate text-[22px] leading-tight text-ink"
                      style={{ fontFamily: 'Cormorant Garamond, serif' }}
                    >
                      {convTitle(selected)}
                    </h2>
                    {(selected.other_participant?.name || selected.other_participant?.email) && (
                      <div className="text-[11px] text-muted truncate">
                        {selected.other_participant?.name}
                        {selected.other_participant?.email
                          ? ` · ${selected.other_participant.email}`
                          : ''}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {canResolve && (selected.kind !== 'client_vendor' || role === 'vendeur') && (
                    selected.is_resolved ? (
                      <button
                        type="button"
                        onClick={() => resolveConversation('reopen')}
                        className="h-9 px-4 border border-line bg-white text-ink text-[11px] font-semibold uppercase tracking-wide hover:border-ink"
                      >
                        Rouvrir
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => resolveConversation('resolve')}
                        className="h-9 px-4 border border-line bg-white text-ink text-[11px] font-semibold uppercase tracking-wide hover:border-ink"
                      >
                        Marquer comme traité
                      </button>
                    )
                  )}
                  <button
                    type="button"
                    onClick={hideConversation}
                    className="h-9 px-4 border border-[#E5B8B8] bg-white text-[#A33A3A] text-[11px] font-semibold uppercase tracking-wide"
                  >
                    Supprimer
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto min-h-0 px-5 py-4 bg-[#faf8f3] no-scrollbar">
                {messages.length === 0 && (
                  <div className="text-center text-[12px] text-muted py-10">Aucun message.</div>
                )}
                <div className="flex flex-col gap-4">
                  {messages.map((m) => (
                    <div key={m.id} className="pb-4 border-b border-line last:border-b-0">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[12px] font-semibold text-ink truncate">
                            {m.sender_name}
                          </span>
                          <span className="text-[11px] text-muted shrink-0">
                            {fmtDateTime(m.created_at)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => hideMessage(m.id)}
                          className="text-[11px] font-medium text-[#A33A3A] hover:underline shrink-0"
                        >
                          Supprimer
                        </button>
                      </div>
                      {m.body && (
                        <div className="text-[13px] text-ink mt-2 whitespace-pre-line leading-relaxed">
                          {m.body}
                        </div>
                      )}
                      {m.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-3">
                          {m.attachments.map((a) => (
                            <a
                              key={a.id}
                              href={a.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-2 px-3 py-2 border border-line rounded bg-white text-[11px] text-ink no-underline"
                            >
                              <span className="font-semibold text-ink">
                                {a.mime?.startsWith('image/') ? 'PNG' : 'PDF'}
                              </span>
                              <span className="text-muted">·</span>
                              <span className="truncate max-w-[180px]">
                                {a.original_name || 'pièce jointe'}
                              </span>
                              <span className="text-muted">·</span>
                              <span className="text-muted">
                                {Math.ceil(a.size / 1024)} Ko
                              </span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </div>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragOver(true)
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className="shrink-0 border-t border-line bg-white px-5 py-3 relative"
                style={dragOver ? { outline: '2px solid #C9A96E', outlineOffset: -2 } : undefined}
              >
                {dragOver && (
                  <div className="absolute inset-0 bg-[#f1e5c9]/60 flex items-center justify-center pointer-events-none z-10">
                    <span className="text-[13px] font-semibold text-[#7a5c1c]">
                      Déposez vos fichiers ici
                    </span>
                  </div>
                )}

                {files.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {files.map((f, i) => (
                      <div
                        key={i}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#f7f2e8] border border-line rounded text-[11px] max-w-full"
                      >
                        <span className="text-[#9a752f] shrink-0">📎</span>
                        <span className="truncate">{f.name}</span>
                        <span className="text-muted shrink-0">{Math.ceil(f.size / 1024)} Ko</span>
                        <button
                          type="button"
                          onClick={() => removeFile(i)}
                          aria-label="Retirer"
                          className="shrink-0 text-[#A33A3A] bg-transparent border-none font-bold text-[14px] leading-none cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={3}
                  placeholder="Écrivez votre réponse…"
                  className="w-full px-3 py-2 border border-line rounded text-[13px] text-ink bg-white outline-none resize-none"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      void send()
                    }
                  }}
                />

                <div className="flex items-center gap-3 mt-2 flex-wrap">
                  <input
                    ref={fileRef}
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,application/pdf"
                    onChange={(e) => {
                      addFiles(Array.from(e.target.files || []))
                      if (fileRef.current) fileRef.current.value = ''
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="h-9 px-3 border border-line bg-white text-ink text-[11px] font-semibold inline-flex items-center gap-1.5"
                  >
                    📎 Joindre un fichier
                  </button>
                  <span className="text-[10px] text-muted">JPG, PNG, PDF · max 5 Mo</span>
                  <button
                    type="button"
                    onClick={() => void send()}
                    disabled={sending}
                    className={`ml-auto h-9 px-5 bg-ink text-paper text-[11px] font-bold uppercase tracking-wide ${
                      sending ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                  >
                    {sending ? 'Envoi…' : 'Envoyer'}
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* MODAL */}
      {newOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setNewOpen(false)}
        >
          <div
            className="bg-white border border-line rounded-lg shadow-2xl w-full max-w-[500px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-line flex items-center justify-between">
              <h3
                className="text-[18px] text-ink"
                style={{ fontFamily: 'Cormorant Garamond, serif' }}
              >
                Nouvelle conversation
              </h3>
              <button
                onClick={() => setNewOpen(false)}
                className="h-8 w-8 border border-line bg-white text-ink text-[18px] leading-none"
              >
                ×
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-muted mb-1.5">
                  Destinataire
                </label>
                <div className="flex flex-col gap-1.5">
                  {newKindOptions.map((o) => (
                    <label
                      key={o.value}
                      className="flex items-center gap-2 px-2.5 py-2 border border-line rounded cursor-pointer"
                    >
                      <input
                        type="radio"
                        name="newKind"
                        value={o.value}
                        checked={newKind === o.value}
                        onChange={() => setNewKind(o.value)}
                      />
                      <span className="text-[12px] text-ink">{o.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {newKind === 'client_vendor' && role === 'client' && (
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-muted mb-1.5">
                    Boutique
                  </label>
                  <select
                    value={newStoreSlug}
                    onChange={(e) => setNewStoreSlug(e.target.value)}
                    className="w-full h-10 px-3 border border-line rounded text-[13px] bg-white text-ink"
                  >
                    <option value="">— Choisir une boutique —</option>
                    {targetStores.map((t) => (
                      <option key={t.store_slug} value={t.store_slug}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {role === 'admin' && newKind === 'client_admin' && (
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-muted mb-1.5">
                    Client
                  </label>
                  <select
                    value={newTargetId}
                    onChange={(e) => setNewTargetId(e.target.value)}
                    className="w-full h-10 px-3 border border-line rounded text-[13px] bg-white text-ink"
                  >
                    <option value="">— Choisir un client —</option>
                    {targetClients.map((t) => (
                      <option key={String(t.user_id)} value={String(t.user_id)}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {role === 'admin' && newKind === 'vendor_admin' && (
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-muted mb-1.5">
                    Vendeur
                  </label>
                  <select
                    value={newTargetId}
                    onChange={(e) => setNewTargetId(e.target.value)}
                    className="w-full h-10 px-3 border border-line rounded text-[13px] bg-white text-ink"
                  >
                    <option value="">— Choisir un vendeur —</option>
                    {targetVendors.map((t) => (
                      <option key={String(t.user_id)} value={String(t.user_id)}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-muted mb-1.5">
                  Message initial (optionnel)
                </label>
                <textarea
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-line rounded text-[13px] text-ink bg-white outline-none resize-none"
                />
              </div>
            </div>

            <div className="px-5 py-4 border-t border-line flex items-center justify-end gap-2">
              <button
                onClick={() => setNewOpen(false)}
                className="h-9 px-4 border border-line bg-white text-ink text-[11px] font-semibold uppercase"
              >
                Annuler
              </button>
              <button
                onClick={() => void createNewConversation()}
                disabled={creating}
                className={`h-9 px-5 bg-ink text-paper text-[11px] font-bold uppercase ${
                  creating ? 'opacity-50 cursor-not-allowed' : ''
                }`}
              >
                {creating ? 'Création…' : 'Créer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[70] px-4 py-3 rounded-lg shadow-xl text-[12px] font-semibold text-white ${
            toast.type === 'ok' ? 'bg-[#1f6b43]' : 'bg-[#a33a3a]'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  )
}

export default MessagesShell
