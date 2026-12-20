import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import api from '../../lib/api'
import { fmtDate } from '../../lib/adminHelpers'
import { PageHeader } from '../../components/admin/PageHeader'
import { DataTable, type Column } from '../../components/admin/DataTable'
import { StatusPill } from '../../components/admin/StatusPill'
import { Modal } from '../../components/admin/Modal'

interface Application {
  id: number
  commercial_name: string
  manager_name: string
  email: string
  phone: string
  country: string
  city: string
  activity_description: string
  status: string
  rejection_reason?: string
  created_at: string
  desired_categories_detail?: Array<{ id: number; name: string }>
}

export function AdminApplications() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [rejectTarget, setRejectTarget] = useState<Application | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  const { data, isLoading } = useQuery<Application[]>({
    queryKey: ['admin-applications'],
    queryFn: async () => (await api.get('/admin/sellers/applications/')).data,
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin-applications'] })
    qc.invalidateQueries({ queryKey: ['admin-sellers'] })
    qc.invalidateQueries({ queryKey: ['admin-dashboard'] })
  }

  const approve = useMutation({
    mutationFn: async (id: number) => {
      await api.post(`/admin/sellers/applications/${id}/approve/`)
    },
    onSuccess: invalidate,
  })

  const markInReview = useMutation({
    mutationFn: async (id: number) => {
      await api.post(`/admin/sellers/applications/${id}/mark-in-review/`)
    },
    onSuccess: invalidate,
  })

  const reject = useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason: string }) => {
      await api.post(`/admin/sellers/applications/${id}/reject/`, { reason })
    },
    onSuccess: () => {
      invalidate()
      setRejectTarget(null)
      setRejectReason('')
    },
  })

  const apps = useMemo(() => {
    if (!data) return []
    let list = data
    if (statusFilter) list = list.filter((a) => a.status === statusFilter)
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((a) =>
        `${a.commercial_name} ${a.manager_name} ${a.email}`.toLowerCase().includes(q)
      )
    }
    return list
  }, [data, search, statusFilter])

  const columns: Column<Application>[] = [
    {
      key: 'name',
      label: 'Boutique',
      render: (a) => (
        <div>
          <strong className="text-[#433c35]">{a.commercial_name}</strong>
          <div className="text-[10px] text-[#a69c91]">{a.city}, {a.country}</div>
        </div>
      ),
    },
    { key: 'manager', label: 'Responsable', render: (a) => a.manager_name },
    { key: 'email', label: 'Email', render: (a) => a.email },
    {
      key: 'categories',
      label: 'Catégories',
      render: (a) =>
        a.desired_categories_detail?.length
          ? a.desired_categories_detail.map((c) => c.name).join(', ')
          : '—',
    },
    { key: 'status', label: 'Statut', render: (a) => <StatusPill status={a.status} gender="f" /> },
    { key: 'submitted', label: 'Soumise le', render: (a) => fmtDate(a.created_at) },
    {
      key: 'actions',
      label: 'Actions',
      render: (a) => (
        <div className="flex gap-1.5">
          {a.status === 'pending' && (
            <button
              onClick={() => markInReview.mutate(a.id)}
              className="border border-[#ece6de] bg-white text-[#877968] rounded px-2 py-1 text-[10px] hover:bg-[#f5f0e8]"
            >
              Examiner
            </button>
          )}
          {(a.status === 'pending' || a.status === 'in_review') && (
            <>
              <button
                onClick={() => approve.mutate(a.id)}
                disabled={approve.isPending}
                className="border border-[#e1e7d8] bg-[#f0f2eb] text-[#607052] rounded px-2 py-1 text-[10px] hover:opacity-80 disabled:opacity-50"
              >
                Approuver
              </button>
              <button
                onClick={() => setRejectTarget(a)}
                className="border border-[#f0dfdc] bg-[#f8efed] text-[#a46a62] rounded px-2 py-1 text-[10px] hover:opacity-80"
              >
                Refuser
              </button>
            </>
          )}
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Candidatures vendeurs"
        subtitle="Examinez les demandes avant d'autoriser l'ouverture d'une boutique."
      />

      <div className="flex flex-wrap gap-3 mb-4">
        <input
          type="search"
          placeholder="Rechercher…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] w-full sm:w-auto sm:w-full sm:w-auto sm:min-w-[240px] focus:outline-none focus:border-[#a38a6c]"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] focus:outline-none focus:border-[#a38a6c]"
        >
          <option value="">Tous les statuts</option>
          <option value="pending">En attente</option>
          <option value="in_review">En examen</option>
          <option value="approved">Approuvée</option>
          <option value="rejected">Refusée</option>
        </select>
        <span className="text-xs text-[#9a9085] self-center ml-auto">
          {apps.length} candidature{apps.length > 1 ? 's' : ''}
        </span>
      </div>

      {isLoading ? (
        <div className="text-sm text-[#92877c]">Chargement…</div>
      ) : (
        <DataTable
          columns={columns}
          rows={apps}
          keyExtractor={(a) => a.id}
          emptyText="Aucune candidature."
        />
      )}

      <Modal
        open={!!rejectTarget}
        title={`Refuser ${rejectTarget?.commercial_name ?? ''}`}
        onClose={() => {
          setRejectTarget(null)
          setRejectReason('')
        }}
        footer={
          <>
            <button
              onClick={() => {
                setRejectTarget(null)
                setRejectReason('')
              }}
              className="border border-[#c9b8a3] bg-white rounded-lg px-4 py-2 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8]"
            >
              Annuler
            </button>
            <button
              disabled={!rejectReason.trim() || reject.isPending}
              onClick={() =>
                rejectTarget &&
                reject.mutate({ id: rejectTarget.id, reason: rejectReason })
              }
              className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold font-semibold disabled:opacity-50"
            >
              {reject.isPending ? 'Refus…' : 'Confirmer le refus'}
            </button>
          </>
        }
      >
        <label className="block text-xs text-[#776d63] font-semibold mb-1">
          Motif du refus *
        </label>
        <textarea
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          rows={3}
          className="w-full border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#a38a6c]"
          placeholder="Ex: Documents incomplets…"
        />
      </Modal>
    </div>
  )
}

