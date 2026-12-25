import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'

interface ArchivedProof {
  id: number
  order: number
  order_number: string | null
  user_email: string | null
  client_name: string | null
  expected_amount: string | null
  method_display: string | null
  status: 'en_attente' | 'accepte' | 'refuse'
  rejection_reason: string
  verified_at: string | null
  verified_by_email: string | null
  uploaded_at: string | null
  archived_at: string | null
  archive_expires_at: string | null
  file_url: string
  is_pdf: boolean
}

interface ArchiveResponse {
  count: number
  page: number
  page_size: number
  results: ArchivedProof[]
}

const PAGE_SIZE = 25

function fmtFDJ(v: string | null | undefined): string {
  if (!v) return '—'
  const n = parseFloat(v)
  if (isNaN(n)) return '—'
  return `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} FDJ`
}

function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function statusPill(status: string) {
  if (status === 'accepte') return { label: 'Accepté', cls: 'bg-green-50 text-green-800 border-green-300' }
  if (status === 'refuse') return { label: 'Refusé', cls: 'bg-red-50 text-red-700 border-red-300' }
  return { label: 'En attente', cls: 'bg-amber-50 text-amber-800 border-amber-300' }
}

export function AdminPaymentArchives() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'accepte' | 'refuse' | 'en_attente'>('all')
  const [page, setPage] = useState(1)
  const [working, setWorking] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const params = {
    page,
    page_size: PAGE_SIZE,
    search: search.trim() || undefined,
    status: statusFilter === 'all' ? undefined : statusFilter,
  }

  const { data, isLoading, isError, error, refetch } = useQuery<ArchiveResponse>({
    queryKey: ['admin-payments-archives', params],
    queryFn: async () => (await api.get('/admin/payments/proofs/archives/', { params })).data,
  })

  const rows = data?.results || []
  const total = data?.count || 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 3500)
  }

  const restore = async (id: number) => {
    if (!confirm('Restaurer ce paiement dans la liste active ?')) return
    setWorking(true)
    try {
      await api.post(`/admin/payments/proofs/${id}/restore/`)
      showToast('Paiement restauré dans la liste active.')
      qc.invalidateQueries({ queryKey: ['admin-payments-archives'] })
      qc.invalidateQueries({ queryKey: ['admin-payments-list'] })
      qc.invalidateQueries({ queryKey: ['admin-payments-stats'] })
    } catch (e: any) {
      showToast(e?.response?.data?.detail || 'Erreur lors de la restauration.')
    } finally {
      setWorking(false)
    }
  }

  const openProof = async (url: string) => {
    try {
      const res = await api.get(url, { responseType: 'blob' })
      const objUrl = URL.createObjectURL(res.data)
      window.open(objUrl, '_blank')
    } catch {
      showToast('Impossible de charger le fichier.')
    }
  }

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} —{' '}
        {(error as any)?.response?.data?.detail || 'Endpoint introuvable'}
      </div>
    )
  }

  return (
    <div>
      {toast && (
        <div className="fixed top-4 right-4 z-[200] px-4 py-3 text-[13px] bg-green-50 border border-green-300 text-green-800 shadow-lg max-w-[420px]">
          {toast}
        </div>
      )}

      <AdminPageHeader
        kicker="Paiements"
        title="Archives des paiements"
        subtitle="Preuves archivées — conservées 180 jours pour traçabilité. Restaurables à tout moment dans la liste active."
        action={
          <Link to="/admin/paiements" className="btn btn-outline btn-sm">
            ← Retour aux paiements actifs
          </Link>
        }
      />

      <div className="mb-5 border border-line bg-surface p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">
              Recherche
            </label>
            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              placeholder="Commande, client, email..."
              className="w-full border border-line bg-surface px-3 py-2 text-[12px]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">
              Statut
            </label>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value as any); setPage(1) }}
              className="w-full border border-line bg-surface px-3 py-2 text-[12px]"
            >
              <option value="all">Tous les statuts</option>
              <option value="accepte">Acceptés</option>
              <option value="refuse">Refusés</option>
              <option value="en_attente">En attente</option>
            </select>
          </div>
          <div className="flex items-end">
            <button onClick={() => refetch()} className="btn btn-outline btn-sm">
              Actualiser
            </button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="py-10 text-muted">Chargement...</div>
      ) : rows.length === 0 ? (
        <div className="store-empty">
          <h2>Aucun paiement archivé</h2>
          <p>Les paiements archivés depuis la liste active apparaîtront ici.</p>
        </div>
      ) : (
        <>
          <div className="border border-line overflow-x-auto bg-surface">
            <table className="w-full text-[12px]">
              <thead className="bg-surface-alt border-b border-line">
                <tr>
                  <th className="text-left p-3 font-bold">Commande</th>
                  <th className="text-left p-3 font-bold">Client</th>
                  <th className="text-right p-3 font-bold">Montant</th>
                  <th className="text-left p-3 font-bold">Statut</th>
                  <th className="text-left p-3 font-bold">Archivé le</th>
                  <th className="text-left p-3 font-bold">Expire le</th>
                  <th className="text-right p-3 font-bold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(p => {
                  const pill = statusPill(p.status)
                  return (
                    <tr key={p.id} className="border-b border-line hover:bg-surface-alt/60 last:border-b-0">
                      <td className="p-3 align-top font-mono text-[11px] font-bold">{p.order_number || '—'}</td>
                      <td className="p-3 align-top">
                        <div className="font-medium text-ink">{p.client_name || '—'}</div>
                        <div className="text-[11px] text-muted">{p.user_email || '—'}</div>
                      </td>
                      <td className="p-3 align-top text-right font-bold whitespace-nowrap">{fmtFDJ(p.expected_amount)}</td>
                      <td className="p-3 align-top">
                        <span className={`inline-block px-2 py-0.5 text-[10px] font-bold uppercase border ${pill.cls}`}>
                          {pill.label}
                        </span>
                        {p.status === 'refuse' && p.rejection_reason && (
                          <div className="text-[10px] text-red-700 mt-1 max-w-[220px]" title={p.rejection_reason}>
                            {p.rejection_reason}
                          </div>
                        )}
                      </td>
                      <td className="p-3 align-top text-muted text-[11px]">{fmtDateTime(p.archived_at)}</td>
                      <td className="p-3 align-top text-muted text-[11px]">{fmtDateTime(p.archive_expires_at)}</td>
                      <td className="p-3 align-top text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => openProof(p.file_url)}
                            className="btn btn-outline btn-sm"
                          >
                            Voir la preuve
                          </button>
                          <button
                            onClick={() => restore(p.id)}
                            disabled={working}
                            className="btn btn-gold btn-sm disabled:opacity-40"
                          >
                            Restaurer
                          </button>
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
                {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} sur {total}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="btn btn-outline btn-sm disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  ← Précédent
                </button>
                <span className="px-3 py-1.5 border border-line bg-surface">
                  {page} / {totalPages}
                </span>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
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
    </div>
  )
}
