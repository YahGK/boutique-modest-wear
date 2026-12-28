import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { useAuthStore } from '../../stores/authStore'

type Target = { kind: string; user_id?: number | null; store_slug?: string; label: string }
type OtherParticipant = { id: number | null; name: string; email: string; role: string; logo: string | null; store_slug: string | null }
type StoreBrief = { id: number; name: string; slug: string; logo: string | null }
type Attachment = { id: number; mime: string; size: number; original_name: string; url: string }
type Message = { id: number; sender_id: number | null; sender_name: string; sender_role: string; body: string; created_at: string | null; attachments: Attachment[] }
type Conversation = {
  id: number; kind: string; is_resolved: boolean; resolved_at: string | null; resolved_by: string
  store: StoreBrief | null; other_participant: OtherParticipant | null; unread_count: number
  created_at: string | null; updated_at: string | null; last_message: Message | null
}
type Scope = { key: string; label: string }
type Props = { role: 'client' | 'vendeur' | 'admin'; scopes: Scope[]; showResolved?: boolean; showContactLink?: boolean }

const MAX_FILE_SIZE = 5 * 1024 * 1024
const ALLOWED_EXT = ['jpg', 'jpeg', 'png', 'pdf']
const MAX_FILES = 5
const GREEN_BTN = 'bg-[#1B2B22] hover:bg-[#243B2F]'

const fmtDateTime = (s: string | null | undefined) => {
  if (!s) return '—'
  const d = new Date(s)
  if (isNaN(d.getTime())) return '—'
  const now = new Date()
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
  if (sameDay) return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' })
}

const kindLabel = (kind: string, role: 'client' | 'vendeur' | 'admin') => {
  if (kind === 'client_vendor') {
    if (role === 'client') return 'Vendeur'
    if (role === 'vendeur') return 'Client'
    return 'Client / Vendeur'
  }
  if (kind === 'client_admin') {
    if (role === 'client') return 'Administrateur'
    if (role === 'admin') return 'Client'
    return 'Client / Admin'
  }
  if (kind === 'vendor_admin') {
    if (role === 'vendeur') return 'Administrateur'
    if (role === 'admin') return 'Vendeur'
    return 'Vendeur / Admin'
  }
  return kind
}

export function MessagesShell({ role, scopes, showResolved, showContactLink }: Props) {
  const currentUser = useAuthStore((s) => s.user)
  const currentUserId = currentUser?.id ?? null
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

  const listQ = useQuery<{ results: Conversation[] }>({
    queryKey: ['messaging-conversations', activeScope, filter, search],
    queryFn: async () => {
      const params: Record<string, string> = { scope: activeScope, filter }
      if (search.trim()) params.search = search.trim()
      return (await api.get('/messages/conversations/', { params })).data
    },
  })
  const conversations = listQ.data?.results || []

  const detailQ = useQuery<{ conversation: Conversation; messages: Message[] }>({
    queryKey: ['messaging-conversation', selectedId],
    queryFn: async () => (await api.get(`/messages/conversations/${selectedId}/`)).data,
    enabled: !!selectedId,
  })

  const targetsQ = useQuery<{ scope: string[]; targets: Target[] }>({
    queryKey: ['messaging-targets'],
    queryFn: async () => (await api.get('/messages/targets/')).data,
    enabled: newOpen,
  })

  useEffect(() => {
    if (detailQ.data?.conversation && detailQ.data.conversation.unread_count > 0) {
      api.post(`/messages/conversations/${detailQ.data.conversation.id}/read/`).then(() => {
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

  const filteredConversations = useMemo(() => conversations, [conversations])

  const addFiles = (newFiles: File[]) => {
    const errors: string[] = []
    const valid = newFiles.filter((f) => {
      const ext = (f.name.split('.').pop() || '').toLowerCase()
      if (!ALLOWED_EXT.includes(ext)) { errors.push(`Format non autorisé: ${f.name}`); return false }
      if (f.size > MAX_FILE_SIZE) { errors.push(`Trop volumineux (5 Mo max): ${f.name}`); return false }
      return true
    })
    if (errors.length > 0) showToast('err', errors[0])
    if (valid.length > 0) {
      setFiles((prev) => {
        const combined = [...prev, ...valid]
        if (combined.length > MAX_FILES) return combined.slice(0, MAX_FILES)
        return combined
      })
    }
  }

  const removeFile = (idx: number) => setFiles((prev) => prev.filter((_, i) => i !== idx))

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    if (e.dataTransfer.files) addFiles(Array.from(e.dataTransfer.files))
  }

  const send = async () => {
    if (!selectedId) return
    if (!body.trim() && files.length === 0) { showToast('err', 'Message vide.'); return }
    setSending(true)
    try {
      if (files.length === 0) {
        await api.post(`/messages/conversations/${selectedId}/messages/`, { body: body.trim() })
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
    setNewKind(''); setNewTargetId(''); setNewStoreSlug(''); setNewBody(''); setNewOpen(true)
  }

  const createNewConversation = async () => {
    if (!newKind) { showToast('err', 'Choisissez un destinataire.'); return }
    setCreating(true)
    try {
      const payload: Record<string, any> = { kind: newKind }
      if (newKind === 'client_vendor' && role === 'client') {
        if (!newStoreSlug) { showToast('err', 'Choisissez une boutique.'); setCreating(false); return }
        payload.store_slug = newStoreSlug
      }
      if (role === 'admin') {
        if (!newTargetId) { showToast('err', 'Choisissez un destinataire.'); setCreating(false); return }
        payload.target_user_id = Number(newTargetId)
      }
      if (newBody.trim()) payload.body = newBody.trim()
      const res = await api.post('/messages/conversations/', payload)
      const convId = res.data?.id
      setNewOpen(false)
      await qc.invalidateQueries({ queryKey: ['messaging-conversations'] })
      if (convId) { setSelectedId(convId); setMobileView('conv') }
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

  const showListOnMobile = mobileView === 'list' || !selectedId
  const showConvOnMobile = mobileView === 'conv' && !!selectedId

  return (
    <div className="h-full flex flex-col bg-white border border-line rounded-md overflow-hidden">
      <div className="flex-1 min-h-0 flex flex-col md:flex-row">
        {/* LISTE À GAUCHE */}
        <aside className={`flex-col min-h-0 w-full md:w-1/3 lg:w-1/4 border-b md:border-b-0 md:border-r border-line ${showListOnMobile ? 'flex' : 'hidden md:flex'}`}>
          {/* Tabs */}
          <div className="shrink-0 border-b border-line px-3 py-2 flex items-center gap-1 overflow-x-auto">
            {scopes.map((s) => (
              <button key={s.key} type="button" onClick={() => setActiveScope(s.key)}
                className={`shrink-0 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[.12em] rounded-md transition ${activeScope === s.key ? GREEN_BTN + ' text-white' : 'text-muted hover:bg-[#f7f2e8]'}`}>
                {s.label}
              </button>
            ))}
          </div>
          {/* Filtres */}
          <div className="shrink-0 border-b border-line px-3 py-2 flex items-center gap-1.5 flex-wrap">
            <button type="button" onClick={() => setFilter('all')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded ${filter === 'all' ? 'bg-[#f1e5c9] text-[#7a5c1c]' : 'text-muted hover:bg-[#f7f2e8]'}`}>Tous</button>
            <button type="button" onClick={() => setFilter('unread')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded ${filter === 'unread' ? 'bg-[#f1e5c9] text-[#7a5c1c]' : 'text-muted hover:bg-[#f7f2e8]'}`}>Non lus</button>
            {showResolved && (
              <button type="button" onClick={() => setFilter('resolved')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded ${filter === 'resolved' ? 'bg-[#f1e5c9] text-[#7a5c1c]' : 'text-muted hover:bg-[#f7f2e8]'}`}>Traités</button>
            )}
          </div>
          {/* Nouveau message + recherche */}
          <div className="shrink-0 border-b border-line px-3 py-2 space-y-2">
            <button type="button" onClick={openNewModal}
              className={`w-full h-9 ${GREEN_BTN} text-white text-[11px] font-bold rounded-md transition`}>
              + Nouveau message
            </button>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher…"
              className="w-full h-9 px-2.5 text-[12px] border border-line bg-surface rounded-md outline-none focus:border-accent" />
          </div>
          {/* Contact form link */}
          {showContactLink && (
            <a href="/admin/contact-messages" className="shrink-0 block border-b border-line px-3 py-2 text-[11px] font-semibold text-[#8C6A2E] hover:bg-[#f7f2e8]">
              Formulaire de contact →
            </a>
          )}
          {/* Liste */}
          <div className="flex-1 overflow-y-auto min-h-0">
            {listQ.isLoading && <div className="p-6 text-center text-[12px] text-muted">Chargement…</div>}
            {!listQ.isLoading && filteredConversations.length === 0 && (
              <div className="p-6 text-center text-[12px] text-muted">Aucune conversation dans cet onglet.</div>
            )}
            {filteredConversations.map((c) => {
              const other = c.other_participant
              const store = c.store
              const displayName = other?.name || store?.name || 'Conversation'
              const logo = store?.logo || other?.logo
              return (
                <button key={c.id} type="button" onClick={() => { setSelectedId(c.id); setMobileView('conv') }}
                  className={`w-full text-left px-3 py-3 border-b border-line transition ${selectedId === c.id ? 'bg-[#f1e5c9]' : 'hover:bg-[#f7f2e8]'}`}>
                  <div className="flex items-start gap-2.5">
                    {logo ? (
                      <img src={logo} alt={displayName} className="w-9 h-9 rounded-full object-cover border border-line bg-[#f7f2e8] shrink-0" />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-[#1B2B22] text-[#C9A96E] flex items-center justify-center text-[11px] font-bold shrink-0">
                        {displayName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[12px] font-semibold text-ink truncate">{displayName}</span>
                        <span className="text-[10px] text-muted shrink-0">{fmtDateTime(c.updated_at)}</span>
                      </div>
                      {role === 'admin' && (other?.email || store?.slug) && (
                        <div className="text-[10px] text-muted truncate mt-0.5">{other?.email || store?.slug}</div>
                      )}
                      <div className="text-[10px] uppercase tracking-[.1em] text-[#9a752f] mt-0.5">
                        {kindLabel(c.kind, role)}{c.is_resolved && ' · Traité'}
                      </div>
                      <div className="text-[11px] text-muted mt-1 truncate">{c.last_message?.body || '—'}</div>
                      {c.unread_count > 0 && (
                        <div className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#1B2B22] text-white text-[10px] font-bold">
                          {c.unread_count} non lu{c.unread_count > 1 ? 's' : ''}
                        </div>
                      )}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </aside>

        {/* CONVERSATION À DROITE */}
        <section className={`flex-1 flex-col min-h-0 ${showConvOnMobile ? 'flex' : 'hidden md:flex'}`}>
          {!selectedId ? (
            <div className="flex-1 flex items-center justify-center p-10 text-center">
              <div>
                <div className="font-display text-[22px] text-ink mb-2">Sélectionnez une conversation</div>
                <div className="text-[12px] text-muted">Choisissez une conversation à gauche ou cliquez sur « Nouveau message ».</div>
              </div>
            </div>
          ) : detailQ.isLoading ? (
            <div className="flex-1 flex items-center justify-center p-10 text-[12px] text-muted">Chargement…</div>
          ) : !selected ? (
            <div className="flex-1 flex items-center justify-center p-10 text-[12px] text-muted">Conversation introuvable.</div>
          ) : (
            <>
              {/* Header conversation */}
              <div className="shrink-0 px-3 sm:px-4 py-3 border-b border-line flex items-center justify-between gap-3 bg-[#faf9f5]">
                <div className="min-w-0 flex items-center gap-2 sm:gap-3 flex-1">
                  <button type="button" onClick={() => setMobileView('list')} aria-label="Retour à la liste"
                    className="md:hidden shrink-0 w-9 h-9 rounded-md border border-line flex items-center justify-center text-[#1c1c1c] hover:bg-[#f7f2e8]">
                    ←
                  </button>
                  {(selected.store?.logo || selected.other_participant?.logo) ? (
                    <img src={(selected.store?.logo || selected.other_participant?.logo) as string} alt="logo"
                      className="w-10 h-10 rounded-full object-cover border border-line shrink-0" />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[#1B2B22] text-[#C9A96E] flex items-center justify-center text-[12px] font-bold shrink-0">
                      {(selected.store?.name || selected.other_participant?.name || '?').slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-ink truncate">
                      {selected.other_participant?.name || selected.store?.name || 'Conversation'}
                    </div>
                    <div className="text-[11px] text-muted truncate">
                      {kindLabel(selected.kind, role)}
                      {role === 'admin' && selected.other_participant?.email && ` · ${selected.other_participant.email}`}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                  {canResolve && selected.kind !== 'client_vendor' && (
                    selected.is_resolved ? (
                      <button type="button" onClick={() => resolveConversation('reopen')}
                        className="h-8 px-3 border border-line rounded-md text-[11px] font-semibold hover:bg-[#f7f2e8]">Rouvrir</button>
                    ) : (
                      <button type="button" onClick={() => resolveConversation('resolve')}
                        className={`h-8 px-3 ${GREEN_BTN} text-white rounded-md text-[11px] font-semibold`}>Marquer traité</button>
                    )
                  )}
                  {canResolve && selected.kind === 'client_vendor' && role === 'vendeur' && (
                    selected.is_resolved ? (
                      <button type="button" onClick={() => resolveConversation('reopen')}
                        className="h-8 px-3 border border-line rounded-md text-[11px] font-semibold hover:bg-[#f7f2e8]">Rouvrir</button>
                    ) : (
                      <button type="button" onClick={() => resolveConversation('resolve')}
                        className={`h-8 px-3 ${GREEN_BTN} text-white rounded-md text-[11px] font-semibold`}>Marquer traité</button>
                    )
                  )}
                  <button type="button" onClick={hideConversation}
                    className="h-8 px-3 border border-[#E5B8B8] text-[#A33A3A] rounded-md text-[11px] font-semibold hover:bg-[#FCEEEE]">Supprimer</button>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto min-h-0 px-3 sm:px-4 py-4 space-y-3 bg-[#faf9f5]">
                {messages.length === 0 && (
                  <div className="text-center text-[12px] text-muted py-10">Aucun message.</div>
                )}
                {messages.map((m) => {
                  const isMine = m.sender_id === currentUserId
                  const hasContent = !!m.body || m.attachments.length > 0
                  return (
                    <div key={m.id} className="flex items-start gap-2">
                      <div className="w-8 h-8 rounded-full bg-[#1B2B22] text-[#C9A96E] flex items-center justify-center text-[10px] font-bold shrink-0">
                        {(m.sender_name || '?').slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="text-[11px] font-semibold text-ink">{m.sender_name}</span>
                          <span className="text-[10px] uppercase tracking-[.1em] text-[#9a752f]">{m.sender_role}</span>
                          <span className="text-[10px] text-muted">{fmtDateTime(m.created_at)}</span>
                          {!isMine && (
                            <button type="button" onClick={() => hideMessage(m.id)}
                              className="ml-auto text-[10px] text-[#A33A3A] hover:underline">Supprimer</button>
                          )}
                        </div>
                        {hasContent && (
                          <div className={`rounded-md px-3 py-2 border ${isMine ? 'bg-[#eaf4ee] border-[#c5e1d0]' : 'bg-white border-line'}`}>
                            {m.body && (
                              <div className="text-[13px] text-ink whitespace-pre-line leading-relaxed">{m.body}</div>
                            )}
                            {m.attachments.length > 0 && (
                              <div className={`flex flex-wrap gap-2 ${m.body ? 'mt-2' : ''}`}>
                                {m.attachments.map((a) => (
                                  <a key={a.id} href={a.url} target="_blank" rel="noreferrer"
                                    className="inline-flex items-center gap-2 px-2.5 py-1.5 border border-line rounded-md bg-white hover:bg-[#f7f2e8] text-[11px]">
                                    <span className="text-[#9a752f]">{a.mime?.startsWith('image/') ? '🖼' : '📎'}</span>
                                    <span className="truncate max-w-[160px]">{a.original_name || 'pièce jointe'}</span>
                                    <span className="text-muted">{Math.ceil(a.size / 1024)} Ko</span>
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer */}
              <div
                onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`shrink-0 border-t border-line px-3 sm:px-4 py-3 bg-white relative ${dragOver ? 'ring-2 ring-inset ring-[#C9A96E]' : ''}`}
              >
                {dragOver && (
                  <div className="absolute inset-0 bg-[#f1e5c9]/60 rounded-md flex items-center justify-center pointer-events-none z-10">
                    <span className="text-[13px] font-semibold text-[#7a5c1c]">Déposez vos fichiers ici</span>
                  </div>
                )}
                {files.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {files.map((f, i) => (
                      <div key={i} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#f7f2e8] border border-line rounded-md text-[11px] max-w-full">
                        <span className="text-[#9a752f] shrink-0">📎</span>
                        <span className="truncate">{f.name}</span>
                        <span className="text-muted shrink-0">{Math.ceil(f.size / 1024)} Ko</span>
                        <button type="button" onClick={() => removeFile(i)} aria-label="Retirer"
                          className="shrink-0 text-[#A33A3A] hover:text-[#7a1e1e] font-bold text-[14px] leading-none">×</button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex flex-col sm:flex-row sm:items-end gap-2">
                  <div className="flex-1 min-w-0">
                    <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={2}
                      placeholder="Écrire un message…"
                      className="w-full px-3 py-2 border border-line bg-surface rounded-md text-[13px] outline-none focus:border-accent resize-none"
                      onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send() } }}
                    />
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                      <input ref={fileRef} type="file" multiple accept="image/png,image/jpeg,application/pdf"
                        onChange={(e) => { addFiles(Array.from(e.target.files || [])); if (fileRef.current) fileRef.current.value = '' }}
                        className="hidden"
                      />
                      <button type="button" onClick={() => fileRef.current?.click()}
                        className="h-8 px-3 border border-line rounded-md text-[11px] font-semibold hover:bg-[#f7f2e8] inline-flex items-center gap-1.5">
                        <span>📎</span> Joindre un fichier
                      </button>
                      <span className="text-[10px] text-muted">JPG, PNG, PDF · max 5 Mo</span>
                    </div>
                  </div>
                  <button type="button" onClick={() => void send()} disabled={sending}
                    className={`h-10 px-5 ${GREEN_BTN} text-white text-[12px] font-bold rounded-md disabled:opacity-50 transition shrink-0`}>
                    {sending ? 'Envoi…' : 'Envoyer'}
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Modal nouvelle conversation */}
      {newOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setNewOpen(false)}>
          <div className="bg-white border border-line rounded-md shadow-xl w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-line flex items-center justify-between">
              <h3 className="font-display text-[18px] text-ink">Nouvelle conversation</h3>
              <button onClick={() => setNewOpen(false)} className="w-8 h-8 rounded-md border border-line text-lg leading-none">×</button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-muted mb-1.5">Destinataire</label>
                <div className="space-y-1.5">
                  {newKindOptions.map((o) => (
                    <label key={o.value} className="flex items-center gap-2 p-2 rounded-md border border-line cursor-pointer hover:bg-[#faf9f5]">
                      <input type="radio" name="newKind" value={o.value} checked={newKind === o.value} onChange={() => setNewKind(o.value)} />
                      <span className="text-[12px] text-ink">{o.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              {newKind === 'client_vendor' && role === 'client' && (
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-muted mb-1.5">Boutique</label>
                  <select value={newStoreSlug} onChange={(e) => setNewStoreSlug(e.target.value)}
                    className="w-full h-10 px-3 border border-line bg-surface rounded-md text-[13px]">
                    <option value="">— Choisir une boutique —</option>
                    {targetStores.map((t) => (<option key={t.store_slug} value={t.store_slug}>{t.label}</option>))}
                  </select>
                </div>
              )}
              {role === 'admin' && newKind === 'client_admin' && (
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-muted mb-1.5">Client</label>
                  <select value={newTargetId} onChange={(e) => setNewTargetId(e.target.value)}
                    className="w-full h-10 px-3 border border-line bg-surface rounded-md text-[13px]">
                    <option value="">— Choisir un client —</option>
                    {targetClients.map((t) => (<option key={String(t.user_id)} value={String(t.user_id)}>{t.label}</option>))}
                  </select>
                </div>
              )}
              {role === 'admin' && newKind === 'vendor_admin' && (
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-muted mb-1.5">Vendeur</label>
                  <select value={newTargetId} onChange={(e) => setNewTargetId(e.target.value)}
                    className="w-full h-10 px-3 border border-line bg-surface rounded-md text-[13px]">
                    <option value="">— Choisir un vendeur —</option>
                    {targetVendors.map((t) => (<option key={String(t.user_id)} value={String(t.user_id)}>{t.label}</option>))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-muted mb-1.5">Message initial (optionnel)</label>
                <textarea value={newBody} onChange={(e) => setNewBody(e.target.value)} rows={3}
                  className="w-full px-3 py-2 border border-line bg-surface rounded-md text-[13px] outline-none focus:border-accent resize-none" />
              </div>
            </div>
            <div className="px-5 py-4 border-t border-line flex items-center justify-end gap-2">
              <button onClick={() => setNewOpen(false)} className="h-10 px-4 border border-line rounded-md text-[12px] font-semibold">Annuler</button>
              <button onClick={() => void createNewConversation()} disabled={creating}
                className={`h-10 px-5 ${GREEN_BTN} text-white text-[12px] font-bold rounded-md disabled:opacity-50`}>
                {creating ? 'Création…' : 'Créer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`fixed bottom-5 right-5 z-[70] px-4 py-3 rounded-lg shadow-lg text-[12px] font-semibold ${toast.type === 'ok' ? 'bg-[#1f6b43] text-white' : 'bg-[#a33a3a] text-white'}`}>
          {toast.msg}
        </div>
      )}
    </div>
  )
}

export default MessagesShell
