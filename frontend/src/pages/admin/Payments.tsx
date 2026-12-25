import { Link } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { AdminModal } from '../../components/admin/AdminModal'

interface ShopInfo { seller_id: number | null; name: string }

interface Proof {
  id: number
  order: number
  order_number: string | null
  order_status: string | null
  order_status_display: string | null
  order_total: string | null
  expected_amount: string | null
  user_email: string | null
  client_name: string | null
  method: string | null
  method_display: string | null
  shops: ShopInfo[]
  file_url: string
  file_name: string | null
  is_pdf: boolean
  note: string
  status: 'en_attente' | 'accepte' | 'refuse'
  rejection_reason: string
  verified_by_email: string | null
  verified_at: string | null
  uploaded_at: string | null
  archived_at?: string | null
  archive_expires_at?: string | null
  is_archived?: boolean
}

interface PendingStats {
  count: number
  pending: number
  total: number
  by_status: { en_attente: number; accepte: number; refuse: number }
}

interface PaginatedProofs {
  count: number
  page: number
  page_size: number
  results: Proof[]
}

const PAGE_SIZE = 20

const METHODS = [
  { key: 'virement', label: 'Virement bancaire' },
  { key: 'mobile_money', label: 'Mobile Money' },
  { key: 'autre', label: 'Autre' },
]

const REFUSE_PRESETS = [
  'Preuve illisible ou floue',
  'Montant incorrect',
  'Référence de paiement introuvable',
  'Justificatif non conforme',
]

function fmtFDJ(v: string | number | null | undefined): string {
  if (v === undefined || v === null || v === '') return '—'
  const n = typeof v === 'string' ? parseFloat(v) : v
  if (isNaN(n)) return '—'
  return `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} FDJ`
}

function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function statusPill(status: Proof['status']) {
  if (status === 'en_attente') {
    return { label: 'En attente', cls: 'bg-amber-50 text-amber-800 border-amber-300' }
  }
  if (status === 'accepte') {
    return { label: 'Accepté', cls: 'bg-green-50 text-green-800 border-green-300' }
  }
  return { label: 'Refusé', cls: 'bg-red-50 text-red-700 border-red-300' }
}

// ─── Modale de consultation de preuve ──────────────────
function ProofViewerModal({
  proof, onClose, onAccept, onRefuse,
}: {
  proof: Proof | null
  onClose: () => void
  onAccept: (p: Proof) => void
  onRefuse: (p: Proof) => void
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null)
  const [loadingFile, setLoadingFile] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const [zoomed, setZoomed] = useState(false)

  useEffect(() => {
    if (!proof) {
      setBlobUrl(null)
      setFileError(null)
      setZoomed(false)
      return
    }
    let cancelled = false
    let objUrl: string | null = null
    setLoadingFile(true)
    setFileError(null)
    setZoomed(false)
    api.get(proof.file_url, { responseType: 'blob' })
      .then((res) => {
        if (cancelled) return
        objUrl = URL.createObjectURL(res.data)
        setBlobUrl(objUrl)
      })
      .catch(() => {
        if (!cancelled) setFileError('Impossible de charger le justificatif.')
      })
      .finally(() => {
        if (!cancelled) setLoadingFile(false)
      })
    return () => {
      cancelled = true
      if (objUrl) URL.revokeObjectURL(objUrl)
    }
  }, [proof])

  if (!proof) return null
  const pill = statusPill(proof.status)

  return (
    <AdminModal
      open={!!proof}
      onClose={onClose}
      title={`Preuve #${proof.id}`}
      kicker="Vérification du paiement"
      maxWidth="max-w-5xl"
      footer={
        <>
          {proof.status === 'en_attente' && (
            <>
              <button
                type="button"
                onClick={() => onRefuse(proof)}
                className="btn btn-outline btn-sm"
              >
                Refuser
              </button>
              <button
                type="button"
                onClick={() => onAccept(proof)}
                className="btn btn-gold btn-sm"
              >
                Accepter le paiement
              </button>
            </>
          )}
          {blobUrl && (
            <a
              href={blobUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-outline btn-sm"
            >
              Ouvrir dans un onglet
            </a>
          )}
          <button type="button" onClick={onClose} className="btn btn-outline btn-sm">
            Fermer
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Visualiseur */}
        <div className="lg:col-span-3">
          <div className="border border-line bg-surface-alt/40 min-h-[360px] flex items-center justify-center p-3">
            {loadingFile ? (
              <div className="text-muted text-[12px]">Chargement du fichier...</div>
            ) : fileError ? (
              <div className="border border-red-300 bg-red-50 text-red-700 px-3 py-2 text-[12px]">
                {fileError}
              </div>
            ) : blobUrl ? (
              proof.is_pdf ? (
                <iframe
                  src={blobUrl}
                  title={`Preuve ${proof.id}`}
                  className="w-full h-[60vh] border border-line bg-white"
                />
              ) : (
                <img
                  src={blobUrl}
                  alt={`Preuve ${proof.id}`}
                  onClick={() => setZoomed((z) => !z)}
                  className={`border border-line bg-white cursor-zoom-in transition-all ${
                    zoomed ? 'w-full h-auto max-h-none' : 'max-h-[60vh] w-auto'
                  }`}
                />
              )
            ) : (
              <div className="text-muted text-[12px]">Aucun aperçu disponible.</div>
            )}
          </div>
          {blobUrl && !proof.is_pdf && (
            <div className="text-[11px] text-muted mt-2">
              Cliquez sur l’image pour {zoomed ? 'réduire' : 'agrandir'}.
            </div>
          )}
        </div>

        {/* Infos */}
        <div className="lg:col-span-2 space-y-3">
          <div className="border border-line p-3">
            <div className="text-[10px] font-bold tracking-[.16em] uppercase text-muted mb-1">Statut de la preuve</div>
            <span className={`inline-block px-2 py-1 text-[10px] font-bold uppercase border ${pill.cls}`}>
              {pill.label}
            </span>
            {proof.verified_at && (
              <div className="text-[11px] text-muted mt-2">
                Traité le {fmtDateTime(proof.verified_at)}
                {proof.verified_by_email && <> par {proof.verified_by_email}</>}
              </div>
            )}
            {proof.status === 'refuse' && proof.rejection_reason && (
              <div className="mt-2 text-[11px] text-red-700 border border-red-200 bg-red-50 p-2">
                <strong>Motif :</strong> {proof.rejection_reason}
              </div>
            )}
          </div>

          <div className="border border-line p-3 space-y-2 text-[12px]">
            <div><span className="text-muted">Client :</span> <strong>{proof.client_name || '—'}</strong></div>
            <div><span className="text-muted">Email :</span> {proof.user_email || '—'}</div>
            <div><span className="text-muted">Commande :</span> <strong>{proof.order_number || '—'}</strong></div>
            {proof.order_status_display && (
              <div><span className="text-muted">Statut commande :</span> {proof.order_status_display}</div>
            )}
            <div><span className="text-muted">Montant attendu :</span> <strong>{fmtFDJ(proof.expected_amount || proof.order_total)}</strong></div>
            <div><span className="text-muted">Moyen :</span> {proof.method_display || proof.method || '—'}</div>
            <div><span className="text-muted">Date d’envoi :</span> {fmtDateTime(proof.uploaded_at)}</div>
            <div>
              <span className="text-muted">Boutiques :</span>{' '}
              {proof.shops.length > 0 ? proof.shops.map((s) => s.name).join(' · ') : '—'}
            </div>
            {proof.note && (
              <div className="pt-2 border-t border-line">
                <div className="text-muted mb-1">Note du client :</div>
                <div className="text-ink whitespace-pre-wrap">{proof.note}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminModal>
  )
}

// ─── Page principale ───────────────────────────────────
export function AdminPayments() {
  const qc = useQueryClient()

  const [statusTab, setStatusTab] = useState<'en_attente' | 'accepte' | 'refuse' | 'all'>('en_attente')
  const [search, setSearch] = useState('')
  const [methodFilter, setMethodFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [amountMin, setAmountMin] = useState('')
  const [amountMax, setAmountMax] = useState('')
  const [page, setPage] = useState(1)

  const [viewProof, setViewProof] = useState<Proof | null>(null)
  const [acceptTarget, setAcceptTarget] = useState<Proof | null>(null)
  const [refuseTarget, setRefuseTarget] = useState<Proof | null>(null)
  const [refuseReason, setRefuseReason] = useState('')
  const [working, setWorking] = useState(false)
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [archiving, setArchiving] = useState(false)

  useEffect(() => {
    setPage(1)
  }, [statusTab, search, methodFilter, dateFrom, dateTo, amountMin, amountMax])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(t)
  }, [toast])

  const { data: stats } = useQuery<PendingStats>({
    queryKey: ['admin-payments-stats'],
    queryFn: async () => {
      const { data } = await api.get('/admin/payments/proofs/pending-count/')
      return data as PendingStats
    },
    refetchInterval: 60000,
  })

  const listParams = useMemo(() => {
    const params: Record<string, string | number | undefined> = {
      paginated: 1,
      page,
      page_size: PAGE_SIZE,
    }
    if (statusTab !== 'all') params.status = statusTab
    if (search.trim()) params.search = search.trim()
    if (methodFilter) params.method = methodFilter
    if (dateFrom) params.date_from = dateFrom
    if (dateTo) params.date_to = dateTo
    if (amountMin) params.amount_min = amountMin
    if (amountMax) params.amount_max = amountMax
    return params
  }, [statusTab, search, methodFilter, dateFrom, dateTo, amountMin, amountMax, page])

  const { data: listData, isLoading, isError, error } = useQuery<PaginatedProofs>({
    queryKey: ['admin-payments-list', listParams],
    queryFn: async () => {
      const { data } = await api.get('/admin/payments/proofs/', { params: listParams })
      return data as PaginatedProofs
    },
  })

  const proofs = listData?.results || []
  const totalCount = listData?.count || 0
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin-payments-list'] })
    qc.invalidateQueries({ queryKey: ['admin-payments-stats'] })
    qc.invalidateQueries({ queryKey: ['admin-list'] })
  }

  const archiveOne = async (p: Proof) => {
    if (!confirm(`Archiver le paiement de la commande ${p.order_number} ?\n\nIl disparaîtra de la liste active mais restera consultable dans les archives.`)) return
    setArchiving(true)
    try {
      await api.post(`/admin/payments/proofs/${p.id}/archive/`)
      setToast({ type: 'success', message: 'Paiement archivé.' })
      refresh()
    } catch (e: any) {
      setToast({ type: 'error', message: e?.response?.data?.detail || 'Erreur lors de l\'archivage.' })
    } finally {
      setArchiving(false)
    }
  }

  const archiveBulk = async () => {
    if (selectedIds.size === 0) return
    if (!confirm(`Archiver ${selectedIds.size} paiement${selectedIds.size > 1 ? 's' : ''} ?`)) return
    setArchiving(true)
    try {
      const res = await api.post('/admin/payments/proofs/bulk-archive/', {
        ids: Array.from(selectedIds),
      })
      setToast({ type: 'success', message: res.data?.detail || `${selectedIds.size} paiement(s) archivé(s).` })
      setSelectedIds(new Set())
      refresh()
    } catch (e: any) {
      setToast({ type: 'error', message: e?.response?.data?.detail || 'Erreur.' })
    } finally {
      setArchiving(false)
    }
  }

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelectAll = () => {
    if (selectedIds.size === proofs.length && proofs.every(p => selectedIds.has(p.id))) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(proofs.map(p => p.id)))
    }
  }

  const resetFilters = () => {
    setSearch('')
    setMethodFilter('')
    setDateFrom('')
    setDateTo('')
    setAmountMin('')
    setAmountMax('')
  }

  const openRefuse = (p: Proof) => {
    setViewProof(null)
    setAcceptTarget(null)
    setRefuseTarget(p)
    setRefuseReason('')
  }

  const openAccept = (p: Proof) => {
    setViewProof(null)
    setRefuseTarget(null)
    setAcceptTarget(p)
  }

  const doAccept = async () => {
    if (!acceptTarget) return
    setWorking(true)
    try {
      await api.post(`/admin/payments/proofs/${acceptTarget.id}/accept/`)
      setAcceptTarget(null)
      setToast({ type: 'success', message: 'Paiement accepté. Commissions générées.' })
      refresh()
    } catch (e: any) {
      setToast({ type: 'error', message: e?.response?.data?.detail || 'Erreur lors de l’acceptation.' })
    } finally {
      setWorking(false)
    }
  }

  const doRefuse = async () => {
    if (!refuseTarget || refuseReason.trim().length < 5) return
    setWorking(true)
    try {
      await api.post(`/admin/payments/proofs/${refuseTarget.id}/refuse/`, {
        reason: refuseReason.trim(),
      })
      setRefuseTarget(null)
      setRefuseReason('')
      setToast({ type: 'success', message: 'Preuve refusée. Le client peut envoyer une nouvelle preuve.' })
      refresh()
    } catch (e: any) {
      setToast({ type: 'error', message: e?.response?.data?.detail || 'Erreur lors du refus.' })
    } finally {
      setWorking(false)
    }
  }

  const pendingCount = stats?.count ?? 0
  const byStatus = stats?.by_status
  const totalAll = stats?.total ?? 0

  const filtersActive = !!(search || methodFilter || dateFrom || dateTo || amountMin || amountMax)

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} — {(error as any)?.response?.data?.detail || 'Endpoint introuvable ou accès refusé'}
      </div>
    )
  }

  return (
    <div>
      {toast && (
        <div
          className={`fixed top-4 right-4 z-[200] px-4 py-3 text-[13px] shadow-lg border max-w-[420px] ${
            toast.type === 'success'
              ? 'bg-green-50 border-green-300 text-green-800'
              : 'bg-red-50 border-red-300 text-red-800'
          }`}
        >
          {toast.message}
        </div>
      )}

      <AdminPageHeader
        kicker="Paiements"
        title="Paiements & preuves"
        subtitle="Consultez les justificatifs envoyés par les clients et validez ou refusez chaque paiement manuellement"
        action={
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/paiements/archives" className="btn btn-outline btn-sm">
              Voir les archives
            </Link>
          </div>
        }
      />

      {pendingCount > 0 && statusTab !== 'en_attente' && (
        <div className="mb-4 border border-accent bg-accent-soft px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-[12px] text-ink">
            <strong>{pendingCount}</strong> nouvelle{pendingCount > 1 ? 's' : ''} preuve{pendingCount > 1 ? 's' : ''} en attente de vérification.
          </div>
          <button
            type="button"
            onClick={() => setStatusTab('en_attente')}
            className="btn btn-gold btn-sm"
          >
            Voir les preuves à vérifier
          </button>
        </div>
      )}

      {/* Onglets de statut */}
      <div className="flex flex-wrap gap-2 mb-4">
        {[
          { key: 'en_attente' as const, label: 'À vérifier', count: byStatus?.en_attente ?? pendingCount },
          { key: 'accepte' as const, label: 'Acceptés', count: byStatus?.accepte ?? 0 },
          { key: 'refuse' as const, label: 'Refusés', count: byStatus?.refuse ?? 0 },
          { key: 'all' as const, label: 'Tous', count: totalAll },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setStatusTab(t.key)}
            className={`px-4 py-2 text-[11px] font-bold uppercase tracking-[.14em] border transition-colors ${
              statusTab === t.key
                ? 'bg-ink text-paper border-ink'
                : 'bg-surface text-ink border-line hover:border-accent'
            }`}
          >
            {t.label}
            {t.count > 0 && (
              <span className={`ml-1.5 text-[10px] ${statusTab === t.key ? 'text-accent' : 'text-muted'}`}>
                ({t.count})
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Filtres */}
      <div className="mb-5 border border-line bg-surface p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">
              Recherche
            </label>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Commande, client, email..."
              className="w-full border border-line bg-surface px-3 py-2 text-[12px]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">
              Moyen de paiement
            </label>
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="w-full border border-line bg-surface px-3 py-2 text-[12px]"
            >
              <option value="">Tous</option>
              {METHODS.map((m) => (
                <option key={m.key} value={m.key}>{m.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">
              Envoyé depuis
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full border border-line bg-surface px-3 py-2 text-[12px]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">
              Envoyé jusqu’au
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full border border-line bg-surface px-3 py-2 text-[12px]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">
              Montant min (FDJ)
            </label>
            <input
              type="number"
              step="0.01"
              value={amountMin}
              onChange={(e) => setAmountMin(e.target.value)}
              placeholder="0.00"
              className="w-full border border-line bg-surface px-3 py-2 text-[12px]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">
              Montant max (FDJ)
            </label>
            <input
              type="number"
              step="0.01"
              value={amountMax}
              onChange={(e) => setAmountMax(e.target.value)}
              placeholder="100000.00"
              className="w-full border border-line bg-surface px-3 py-2 text-[12px]"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-4 flex items-end">
            <button
              type="button"
              onClick={resetFilters}
              disabled={!filtersActive}
              className="btn btn-outline btn-sm disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Réinitialiser les filtres
            </button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="py-10 text-muted">Chargement...</div>
      ) : proofs.length === 0 ? (
        <div className="store-empty">
          <h2>
            {statusTab === 'en_attente'
              ? 'Aucune preuve en attente'
              : 'Aucun paiement trouvé'}
          </h2>
          <p>
            {filtersActive
              ? 'Essayez d’élargir les filtres.'
              : statusTab === 'en_attente'
                ? 'Toutes les preuves ont été traitées.'
                : 'Aucun paiement ne correspond à cette vue.'}
          </p>
        </div>
      ) : (
        <>
          {selectedIds.size > 0 && (
            <div className="mb-3 p-3 bg-accent-soft border border-accent flex flex-wrap items-center justify-between gap-2">
              <div className="text-[12px] text-ink">
                <strong>{selectedIds.size}</strong> paiement{selectedIds.size > 1 ? 's' : ''} sélectionné{selectedIds.size > 1 ? 's' : ''}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="btn btn-outline btn-sm"
                >
                  Désélectionner
                </button>
                <button
                  type="button"
                  onClick={archiveBulk}
                  disabled={archiving}
                  className="btn btn-gold btn-sm disabled:opacity-40"
                >
                  {archiving ? '...' : 'Archiver la sélection'}
                </button>
              </div>
            </div>
          )}
          <div className="border border-line overflow-x-auto bg-surface">
            <table className="w-full text-[12px]">
              <thead className="bg-surface-alt border-b border-line">
                <tr>
                  <th className="p-3 w-[36px]">
                    <input
                      type="checkbox"
                      checked={proofs.length > 0 && proofs.every((p) => selectedIds.has(p.id))}
                      onChange={toggleSelectAll}
                      className="w-4 h-4 accent-accent cursor-pointer"
                      title="Tout sélectionner"
                    />
                  </th>
                  <th className="text-left p-3 font-bold">Commande</th>
                  <th className="text-left p-3 font-bold">Client</th>
                  <th className="text-left p-3 font-bold">Boutiques</th>
                  <th className="text-right p-3 font-bold">Montant</th>
                  <th className="text-left p-3 font-bold">Preuve</th>
                  <th className="text-left p-3 font-bold">Statut</th>
                  <th className="text-right p-3 font-bold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {proofs.map((p) => {
                  const pill = statusPill(p.status)
                  const isPending = p.status === 'en_attente'
                  return (
                    <tr key={p.id} className={`border-b border-line last:border-b-0 ${selectedIds.has(p.id) ? 'bg-accent-soft/40' : 'hover:bg-surface-alt/60'}`}>
                      <td className="p-3 align-top">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(p.id)}
                          onChange={() => toggleSelect(p.id)}
                          className="w-4 h-4 accent-accent cursor-pointer"
                        />
                      </td>
                      <td className="p-3 align-top">
                        <div className="font-medium">{p.order_number || '—'}</div>
                        {p.order_status_display && (
                          <div className="text-[10px] text-muted">{p.order_status_display}</div>
                        )}
                      </td>
                      <td className="p-3 align-top">
                        <div className="font-medium">{p.client_name || '—'}</div>
                        <div className="text-[11px] text-muted">{p.user_email || '—'}</div>
                      </td>
                      <td className="p-3 align-top text-muted">
                        {p.shops.length > 0 ? p.shops.map((s) => s.name).join(' · ') : '—'}
                      </td>
                      <td className="p-3 align-top text-right">
                        <div className="font-bold">{fmtFDJ(p.expected_amount || p.order_total)}</div>
                        <div className="text-[10px] text-muted">{p.method_display || p.method || '—'}</div>
                      </td>
                      <td className="p-3 align-top">
                        <div>{fmtDateTime(p.uploaded_at)}</div>
                        {p.note && (
                          <div className="text-[10px] text-muted truncate max-w-[220px]" title={p.note}>
                            « {p.note} »
                          </div>
                        )}
                      </td>
                      <td className="p-3 align-top">
                        <span className={`inline-block px-2 py-1 text-[10px] font-bold uppercase border ${pill.cls}`}>
                          {pill.label}
                        </span>
                        {p.verified_at && (
                          <div className="text-[10px] text-muted mt-1">
                            {fmtDateTime(p.verified_at)}
                            {p.verified_by_email && <> · {p.verified_by_email}</>}
                          </div>
                        )}
                        {p.status === 'refuse' && p.rejection_reason && (
                          <div className="text-[10px] text-red-700 mt-1 max-w-[220px]" title={p.rejection_reason}>
                            Motif : {p.rejection_reason}
                          </div>
                        )}
                      </td>
                      <td className="p-3 align-top text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => archiveOne(p)}
                            disabled={archiving}
                            className="btn btn-outline btn-sm disabled:opacity-40"
                            title="Archiver ce paiement (masqué de la liste active)"
                          >
                            Archiver
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewProof(p)}
                            className="btn btn-outline btn-sm"
                          >
                            Voir la preuve
                          </button>
                          {isPending && (
                            <>
                              <button
                                type="button"
                                onClick={() => openAccept(p)}
                                className="btn btn-gold btn-sm"
                              >
                                Accepter
                              </button>
                              <button
                                type="button"
                                onClick={() => openRefuse(p)}
                                className="btn btn-outline btn-sm"
                              >
                                Refuser
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 mt-4 text-[12px] text-muted">
              <div>
                {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, totalCount)} sur {totalCount}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPage((x) => Math.max(1, x - 1))}
                  disabled={page <= 1}
                  className="btn btn-outline btn-sm disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  ← Précédent
                </button>
                <span className="px-3 py-1.5 border border-line bg-surface">
                  Page {page} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((x) => Math.min(totalPages, x + 1))}
                  disabled={page >= totalPages}
                  className="btn btn-outline btn-sm disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  Suivant →
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modale consultation preuve */}
      <ProofViewerModal
        proof={viewProof}
        onClose={() => setViewProof(null)}
        onAccept={(p) => openAccept(p)}
        onRefuse={(p) => openRefuse(p)}
      />

      {/* Modale confirmation Accepter */}
      <AdminModal
        open={!!acceptTarget}
        onClose={() => { if (!working) setAcceptTarget(null) }}
        title="Accepter le paiement"
        kicker="Confirmation"
        maxWidth="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setAcceptTarget(null)}
              disabled={working}
              className="btn btn-outline btn-sm"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={doAccept}
              disabled={working}
              className="btn btn-gold btn-sm"
            >
              {working ? 'Validation...' : 'Confirmer l’acceptation'}
            </button>
          </>
        }
      >
        {acceptTarget && (
          <div className="space-y-3 text-[13px]">
            <p className="text-ink leading-relaxed">
              Vous allez valider le paiement de la commande{' '}
              <strong>{acceptTarget.order_number}</strong> pour{' '}
              <strong>{fmtFDJ(acceptTarget.expected_amount || acceptTarget.order_total)}</strong>.
            </p>
            <div className="border border-accent bg-accent-soft p-3 text-[12px] text-ink leading-relaxed">
              Cette action va :
              <ul className="list-disc pl-5 mt-1 space-y-0.5">
                <li>marquer la preuve comme <strong>acceptée</strong> ;</li>
                <li>passer la commande au statut <strong>Paiement vérifié</strong> ;</li>
                <li>générer les <strong>commissions</strong> selon les règles existantes ;</li>
                <li>notifier le client.</li>
              </ul>
            </div>
          </div>
        )}
      </AdminModal>

      {/* Modale Refuser avec motif obligatoire */}
      <AdminModal
        open={!!refuseTarget}
        onClose={() => { if (!working) { setRefuseTarget(null); setRefuseReason('') } }}
        title="Refuser la preuve de paiement"
        kicker="Motif obligatoire"
        maxWidth="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => { setRefuseTarget(null); setRefuseReason('') }}
              disabled={working}
              className="btn btn-outline btn-sm"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={doRefuse}
              disabled={working || refuseReason.trim().length < 5}
              className="btn btn-gold btn-sm disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {working ? 'Refus...' : 'Confirmer le refus'}
            </button>
          </>
        }
      >
        {refuseTarget && (
          <div className="space-y-4">
            <p className="text-[13px] text-muted leading-relaxed">
              Commande <strong className="text-ink">{refuseTarget.order_number}</strong> —{' '}
              {refuseTarget.client_name || refuseTarget.user_email}. La commande sera replacée en{' '}
              <strong>attente de paiement</strong> et le client pourra envoyer une nouvelle preuve.
            </p>

            <div>
              <div className="text-[10px] font-bold tracking-[.16em] uppercase text-muted mb-2">
                Motifs rapides
              </div>
              <div className="flex flex-wrap gap-2">
                {REFUSE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRefuseReason(preset)}
                    className={`px-2.5 py-1 text-[11px] border transition-colors ${
                      refuseReason === preset
                        ? 'bg-ink text-paper border-ink'
                        : 'bg-surface text-ink border-line hover:border-accent'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold tracking-[.16em] uppercase text-muted mb-1.5">
                Motif du refus <span className="text-red-600">*</span>
              </label>
              <textarea
                value={refuseReason}
                onChange={(e) => setRefuseReason(e.target.value)}
                rows={3}
                placeholder="Expliquez pourquoi la preuve est refusée (visible par le client)..."
                className="w-full border border-line bg-surface px-3 py-2 text-[12px]"
              />
              <div className="text-[10px] text-muted mt-1">
                Minimum 5 caractères. Ce motif sera envoyé au client dans la notification.
              </div>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  )
}
