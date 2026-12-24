import { useState, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { AdminModal } from '../../components/admin/AdminModal'
import { AdminFormField, textareaCls } from '../../components/admin/AdminFormField'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface Application {
  id: number
  applicant: number | null
  manager_name: string
  commercial_name: string
  email: string
  phone: string
  country: string
  city: string
  address: string
  activity_description: string
  logo: string | null
  cover_image: string | null
  desired_categories: number[]
  desired_categories_detail: Array<{ id: number; name: string }>
  status: string
  rejection_reason: string
  internal_note: string
  reviewed_by: number | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
}

const STATUS_LABELS: Record<string, string> = {
  pending: 'En attente',
  in_review: 'En examen',
  approved: 'Approuvee',
  rejected: 'Rejetee',
  suspended: 'Suspendue',
}

const STATUS_BADGE: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  in_review: 'bg-blue-100 text-blue-800',
  approved: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
  suspended: 'bg-gray-100 text-gray-800',
}

const TABS = [
  { key: 'all', label: 'Toutes' },
  { key: 'pending', label: 'En attente' },
  { key: 'in_review', label: 'En examen' },
  { key: 'approved', label: 'Approuvees' },
  { key: 'rejected', label: 'Rejetees' },
]

function fmtDate(d?: string | null) {
  if (!d) return '-'
  return new Date(d).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function AdminApplications() {
  const qc = useQueryClient()
  const [tab, setTab] = useState('all')
  const [search, setSearch] = useState('')
  const [rejectId, setRejectId] = useState<number | null>(null)
  const [reason, setReason] = useState('')
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [viewTarget, setViewTarget] = useState<Application | null>(null)
  const [working, setWorking] = useState<number | null>(null)

  const { data, isLoading, isError, error } = useAdminList<Application>(
    '/admin/sellers/applications/'
  )
  const applications = unwrapList<Application>(data)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  const filtered = useMemo(() => {
    let list = applications
    if (tab !== 'all') {
      list = list.filter((a) => a.status === tab)
    }
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(
        (a) =>
          a.commercial_name.toLowerCase().includes(q) ||
          a.email.toLowerCase().includes(q) ||
          a.city.toLowerCase().includes(q) ||
          a.manager_name.toLowerCase().includes(q)
      )
    }
    return list
  }, [applications, tab, search])

  const counts = useMemo(() => {
    const map: Record<string, number> = {
      all: applications.length,
      pending: 0,
      in_review: 0,
      approved: 0,
      rejected: 0,
      suspended: 0,
    }
    applications.forEach((a) => {
      map[a.status] = (map[a.status] || 0) + 1
    })
    return map
  }, [applications])

  const approve = async (id: number) => {
    if (!confirm('Approuver cette candidature ? Le vendeur sera active.')) return
    setWorking(id)
    try {
      await api.post(`/admin/sellers/applications/${id}/approve/`)
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    } finally {
      setWorking(null)
    }
  }

  const markInReview = async (id: number) => {
    setWorking(id)
    try {
      await api.post(`/admin/sellers/applications/${id}/mark-in-review/`)
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    } finally {
      setWorking(null)
    }
  }

  const reject = async () => {
    if (!rejectId || reason.trim().length < 5) return
    setWorking(rejectId)
    try {
      await api.post(`/admin/sellers/applications/${rejectId}/reject/`, {
        reason: reason.trim(),
      })
      setRejectId(null)
      setReason('')
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    } finally {
      setWorking(null)
    }
  }

  const confirmDelete = async () => {
    if (!deleteId) return
    setWorking(deleteId)
    try {
      await api.delete(`/admin/sellers/applications/${deleteId}/`)
      setDeleteId(null)
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    } finally {
      setWorking(null)
    }
  }

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} -{' '}
        {(error as any)?.response?.data?.detail || 'Endpoint introuvable'}
      </div>
    )
  }

  return (
    <div>
      <AdminPageHeader
        kicker="Candidatures"
        title="Candidatures vendeurs"
        subtitle="Examinez, validez ou rejetez les demandes d'ouverture de boutique"
      />

      {/* Tabs */}
      <div className="flex flex-wrap border-b border-line mb-5">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-4 py-2.5 text-[11px] font-bold uppercase tracking-[.14em] transition-colors border-b-2 -mb-[1px] ${
              tab === t.key
                ? 'border-accent text-ink'
                : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {t.label}
            {counts[t.key] > 0 && (
              <span
                className={`ml-1.5 text-[10px] ${
                  tab === t.key ? 'text-accent-dark' : 'text-muted'
                }`}
              >
                {counts[t.key]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="mb-5 max-w-[360px]">
        <div className="relative">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher (nom, email, ville...)"
            className="w-full border border-line bg-surface px-3 py-2.5 pl-9 text-[13px] outline-none focus:border-accent transition-colors"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="py-10 text-muted">Chargement...</div>
      ) : filtered.length === 0 ? (
        <div className="store-empty">
          <h2>Aucune candidature {tab !== 'all' ? 'dans cette categorie' : ''}</h2>
          <p>
            {search
              ? 'Essayez une autre recherche.'
              : 'Toutes les candidatures ont ete traitees.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filtered.map((a) => {
            const isWorking = working === a.id
            const canApprove = a.status === 'pending' || a.status === 'in_review'
            const canMarkReview = a.status === 'pending'
            const canDelete = a.status !== 'approved'
            return (
              <div
                key={a.id}
                className="border border-line bg-surface p-5 hover:border-line-dark transition-colors"
              >
                <div className="flex flex-col sm:flex-row gap-5 items-start">
                  {/* Logo */}
                  {a.logo ? (
                    <img
                      src={a.logo}
                      alt=""
                      className="w-16 h-16 object-cover border border-line shrink-0 bg-surface-alt"
                    />
                  ) : (
                    <div className="w-16 h-16 border border-dashed border-line bg-surface-alt grid place-items-center text-[10px] text-muted shrink-0">
                      Logo
                    </div>
                  )}

                  {/* Infos */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <button
                        type="button"
                        onClick={() => setViewTarget(a)}
                        className="font-display text-[22px] font-medium leading-tight hover:text-accent-dark transition-colors text-left truncate"
                      >
                        {a.commercial_name}
                      </button>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap ${
                          STATUS_BADGE[a.status] || 'bg-surface-alt text-muted'
                        }`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                        {STATUS_LABELS[a.status] || a.status}
                      </span>
                    </div>

                    <div className="text-[12px] text-muted flex flex-wrap items-center gap-x-3 gap-y-1 mb-2">
                      <span className="flex items-center gap-1">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                          <circle cx="12" cy="7" r="4" />
                        </svg>
                        {a.manager_name}
                      </span>
                      <span className="flex items-center gap-1">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M4 4h16v16H4z" />
                          <path d="M4 4l8 8 8-8" />
                        </svg>
                        {a.email}
                      </span>
                      <span className="flex items-center gap-1">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                          <circle cx="12" cy="10" r="3" />
                        </svg>
                        {a.city}, {a.country}
                      </span>
                      <span className="flex items-center gap-1">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="3" y="4" width="18" height="18" rx="2" />
                          <path d="M16 2v4M8 2v4M3 10h18" />
                        </svg>
                        {fmtDate(a.created_at)}
                      </span>
                    </div>

                    {a.activity_description && (
                      <p className="text-[12px] text-ink leading-relaxed max-w-[600px] overflow-hidden" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                        {a.activity_description}
                      </p>
                    )}

                    {a.status === 'rejected' && a.rejection_reason && (
                      <div className="mt-2 text-[11px] text-red-700 bg-red-50 border border-red-200 px-2 py-1 inline-block">
                        Motif : {a.rejection_reason}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap sm:flex-nowrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setViewTarget(a)}
                      className="btn btn-outline btn-sm"
                    >
                      Voir
                    </button>
                    {canMarkReview && (
                      <button
                        type="button"
                        onClick={() => markInReview(a.id)}
                        disabled={isWorking}
                        className="btn btn-outline btn-sm"
                      >
                        {isWorking ? '...' : 'En examen'}
                      </button>
                    )}
                    {canApprove && (
                      <>
                        <button
                          type="button"
                          onClick={() => approve(a.id)}
                          disabled={isWorking}
                          className="btn btn-gold btn-sm"
                        >
                          {isWorking ? '...' : 'Approuver'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectId(a.id)}
                          disabled={isWorking}
                          className="btn btn-outline btn-sm"
                        >
                          Rejeter
                        </button>
                      </>
                    )}
                    {(a.status === 'rejected' || a.status === 'suspended') && (
                      <button
                        type="button"
                        onClick={() => approve(a.id)}
                        disabled={isWorking}
                        className="btn btn-gold btn-sm"
                        title="Approuver cette candidature (seconde chance)"
                      >
                        {isWorking ? '...' : 'Re-approuver'}
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeleteId(a.id)}
                        disabled={isWorking}
                        className="btn btn-outline btn-sm text-red-600 border-red-200 hover:bg-red-50 hover:border-red-600"
                      >
                        Supprimer
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* REJECT MODAL */}
      <AdminModal
        open={!!rejectId}
        onClose={() => {
          setRejectId(null)
          setReason('')
        }}
        title="Motif du rejet"
        kicker="Candidature"
        maxWidth="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setRejectId(null)
                setReason('')
              }}
              className="btn btn-outline btn-sm"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={reject}
              disabled={reason.trim().length < 5}
              className="btn btn-gold btn-sm"
            >
              Confirmer le rejet
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-[13px] text-muted leading-relaxed">
            La candidature sera refusee. Le motif sera envoye par notification a
            l'utilisateur (si un compte existe avec cet email).
          </p>
          <AdminFormField
            label="Motif du rejet"
            required
            hint="Minimum 5 caracteres - visible par le candidat"
          >
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              placeholder="Ex. Documents manquants, activite non conforme..."
              className={textareaCls}
            />
          </AdminFormField>
        </div>
      </AdminModal>

      {/* DELETE MODAL */}
      <AdminModal
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        title="Supprimer la candidature"
        kicker="Attention"
        maxWidth="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeleteId(null)}
              className="btn btn-outline btn-sm"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              className="btn btn-gold btn-sm"
            >
              Supprimer definitivement
            </button>
          </>
        }
      >
        <p className="text-[13px] text-muted leading-relaxed">
          Cette action est <strong className="text-ink">irreversible</strong>. La
          candidature et ses donnees seront supprimees. Les documents eventuels
          (Kbis, piece d'identite) resteront orphelins mais non lies.
        </p>
      </AdminModal>

      {/* VIEW MODAL */}
      <AdminModal
        open={!!viewTarget}
        onClose={() => setViewTarget(null)}
        title={viewTarget?.commercial_name || ''}
        kicker="Detail candidature"
        maxWidth="max-w-2xl"
        footer={
          <button
            type="button"
            onClick={() => setViewTarget(null)}
            className="btn btn-outline btn-sm"
          >
            Fermer
          </button>
        }
      >
        {viewTarget && (
          <div className="space-y-5">
            {viewTarget.logo && (
              <div>
                <img
                  src={viewTarget.logo}
                  alt=""
                  className="w-32 h-32 object-cover border border-line"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-[13px]">
              <div>
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">
                  Statut
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-semibold ${
                    STATUS_BADGE[viewTarget.status] || ''
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                  {STATUS_LABELS[viewTarget.status] || viewTarget.status}
                </span>
              </div>
              <div>
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">
                  Date
                </div>
                <div className="text-ink">{fmtDate(viewTarget.created_at)}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">
                  Responsable
                </div>
                <div className="text-ink">{viewTarget.manager_name}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">
                  Email
                </div>
                <div className="text-ink break-all">{viewTarget.email}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">
                  Telephone
                </div>
                <div className="text-ink">{viewTarget.phone}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">
                  Localisation
                </div>
                <div className="text-ink">
                  {viewTarget.city}, {viewTarget.country}
                </div>
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">
                Adresse
              </div>
              <div className="text-ink text-[13px]">{viewTarget.address}</div>
            </div>

            {viewTarget.activity_description && (
              <div className="pt-3 border-t border-line">
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
                  Description de l'activite
                </div>
                <p className="text-[13px] text-ink leading-relaxed whitespace-pre-wrap">
                  {viewTarget.activity_description}
                </p>
              </div>
            )}

            {viewTarget.desired_categories_detail &&
              viewTarget.desired_categories_detail.length > 0 && (
                <div className="pt-3 border-t border-line">
                  <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
                    Categories souhaitees ({viewTarget.desired_categories_detail.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {viewTarget.desired_categories_detail.map((c) => (
                      <span
                        key={c.id}
                        className="px-2 py-1 text-[11px] bg-accent-soft text-accent-dark border border-accent-light"
                      >
                        {c.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

            {viewTarget.status === 'rejected' && viewTarget.rejection_reason && (
              <div className="pt-3 border-t border-line">
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
                  Motif du rejet
                </div>
                <div className="bg-red-50 border border-red-200 text-red-800 px-3 py-2 text-[13px]">
                  {viewTarget.rejection_reason}
                </div>
              </div>
            )}

            {viewTarget.internal_note && (
              <div className="pt-3 border-t border-line">
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
                  Note interne
                </div>
                <div className="bg-surface-alt border border-line px-3 py-2 text-[13px]">
                  {viewTarget.internal_note}
                </div>
              </div>
            )}

            {viewTarget.reviewed_at && (
              <div className="pt-3 border-t border-line text-[11px] text-muted">
                Examinee le {fmtDate(viewTarget.reviewed_at)}
              </div>
            )}
          </div>
        )}
      </AdminModal>
    </div>
  )
}
