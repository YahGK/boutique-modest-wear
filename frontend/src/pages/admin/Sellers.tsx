import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import api from '../../lib/api'
import { fmtDate } from '../../lib/adminHelpers'
import { PageHeader } from '../../components/admin/PageHeader'
import { DataTable, type Column } from '../../components/admin/DataTable'
import { StatusPill } from '../../components/admin/StatusPill'
import { Modal } from '../../components/admin/Modal'

interface Seller {
  id: number
  user: number
  user_email: string
  commercial_name: string
  manager_name: string
  email: string
  phone: string
  country: string
  city: string
  status: string
  store_slug?: string | null
  created_at: string
}

interface CreateForm {
  email: string
  commercial_name: string
  manager_name: string
  phone: string
  country: string
  city: string
  address: string
  description: string
}

const EMPTY_FORM: CreateForm = {
  email: '', commercial_name: '', manager_name: '',
  phone: '', country: '', city: '', address: '', description: '',
}

export function AdminSellers() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [suspendTarget, setSuspendTarget] = useState<Seller | null>(null)
  const [suspendReason, setSuspendReason] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState<CreateForm>(EMPTY_FORM)

  const { data, isLoading } = useQuery<Seller[]>({
    queryKey: ['admin-sellers'],
    queryFn: async () => {
      const r = await api.get('/admin/sellers/list/')
      return Array.isArray(r.data) ? r.data : r.data?.value ?? []
    },
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin-sellers'] })
    qc.invalidateQueries({ queryKey: ['admin-stores'] })
    qc.invalidateQueries({ queryKey: ['admin-dashboard'] })
  }

  const suspend = useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason: string }) => { await api.post(`/admin/sellers/list/${id}/suspend/`, { reason }) },
    onSuccess: () => { invalidate(); setSuspendTarget(null); setSuspendReason('') },
  })

  const reactivate = useMutation({
    mutationFn: async (id: number) => { await api.post(`/admin/sellers/list/${id}/reactivate/`) },
    onSuccess: invalidate,
  })

  const create = useMutation({
    mutationFn: async (f: CreateForm) => (await api.post('/admin/sellers/create/', f)).data,
    onSuccess: (data) => {
      invalidate()
      setCreateOpen(false)
      setForm(EMPTY_FORM)
      if (data?.password_used) {
        alert(`Vendeur cree !\n\nMot de passe temporaire : ${data.password_used}\n\nCommunique-le au vendeur.`)
      }
    },
    onError: (e: any) => alert(e?.response?.data?.detail || 'Erreur lors de la creation'),
  })

  const sellers = useMemo(() => {
    if (!data) return []
    let list = data
    if (statusFilter) list = list.filter((s) => s.status === statusFilter)
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((s) => `${s.commercial_name} ${s.manager_name} ${s.email}`.toLowerCase().includes(q))
    }
    return list
  }, [data, search, statusFilter])

  const columns: Column<Seller>[] = [
    {
      key: 'name', label: 'Boutique',
      render: (s) => (
        <div>
          <strong className="text-[#433c35]">{s.commercial_name}</strong>
          {s.store_slug && <div className="text-[10px] text-[#a69c91]">/{s.store_slug}</div>}
        </div>
      ),
    },
    { key: 'manager', label: 'Responsable', render: (s) => s.manager_name },
    { key: 'email', label: 'Email', render: (s) => s.email },
    { key: 'status', label: 'Statut', render: (s) => <StatusPill status={s.status} /> },
    { key: 'created', label: 'Inscrit le', render: (s) => fmtDate(s.created_at) },
    {
      key: 'actions', label: 'Actions',
      render: (s) => (
        <div className="flex gap-1.5">
          {s.status === 'active' ? (
            <button onClick={() => setSuspendTarget(s)} className="border border-[#f0dfdc] bg-[#f8efed] text-[#a46a62] rounded px-2 py-1 text-[10px] hover:opacity-80">Suspendre</button>
          ) : (
            <button onClick={() => reactivate.mutate(s.id)} className="border border-[#e1e7d8] bg-[#f0f2eb] text-[#607052] rounded px-2 py-1 text-[10px] hover:opacity-80">Reactiver</button>
          )}
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Vendeurs"
        subtitle="Pilotez les boutiques de la marketplace."
        actions={
          <button onClick={() => { setForm(EMPTY_FORM); setCreateOpen(true) }} className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold">
            + Nouveau vendeur
          </button>
        }
      />

      <div className="flex flex-wrap gap-3 mb-4">
        <input type="search" placeholder="Rechercher une boutique, un responsable..." value={search} onChange={(e) => setSearch(e.target.value)} className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] w-full sm:w-auto sm:min-w-[240px]" />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa]">
          <option value="">Tous les statuts</option>
          <option value="active">Actif</option>
          <option value="suspended">Suspendu</option>
        </select>
        <span className="text-xs text-[#9a9085] self-center ml-auto">{sellers.length} vendeur{sellers.length > 1 ? 's' : ''}</span>
      </div>

      {isLoading ? <div className="text-sm text-[#92877c]">Chargement...</div> : (
        <DataTable columns={columns} rows={sellers} keyExtractor={(s) => s.id} emptyText="Aucun vendeur." />
      )}

      <Modal
        open={!!suspendTarget}
        title={`Suspendre ${suspendTarget?.commercial_name ?? ''}`}
        onClose={() => { setSuspendTarget(null); setSuspendReason('') }}
        footer={
          <>
            <button onClick={() => { setSuspendTarget(null); setSuspendReason('') }} className="border border-[#c9b8a3] bg-white rounded-lg px-4 py-2 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8]">Annuler</button>
            <button disabled={!suspendReason.trim() || suspend.isPending} onClick={() => suspendTarget && suspend.mutate({ id: suspendTarget.id, reason: suspendReason })} className="bg-[#a46a62] text-white! rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50">
              {suspend.isPending ? 'Suspension...' : 'Confirmer'}
            </button>
          </>
        }
      >
        <label className="block text-xs text-[#776d63] font-semibold mb-1">Motif de suspension *</label>
        <textarea value={suspendReason} onChange={(e) => setSuspendReason(e.target.value)} rows={3} className="w-full border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs" />
      </Modal>

      <Modal
        open={createOpen}
        title="Nouveau vendeur"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <button onClick={() => setCreateOpen(false)} className="border border-[#c9b8a3] bg-white rounded-lg px-4 py-2 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8]">Annuler</button>
            <button disabled={!form.email.trim() || !form.commercial_name.trim() || create.isPending} onClick={() => create.mutate(form)} className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50">
              {create.isPending ? 'Creation...' : 'Creer le vendeur'}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="flex flex-col gap-1">Email *<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2" /></label>
          <label className="flex flex-col gap-1">Nom de la boutique *<input value={form.commercial_name} onChange={(e) => setForm({ ...form, commercial_name: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2" /></label>
          <label className="flex flex-col gap-1">Responsable<input value={form.manager_name} onChange={(e) => setForm({ ...form, manager_name: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2" /></label>
          <label className="flex flex-col gap-1">Telephone<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2" /></label>
          <label className="flex flex-col gap-1">Pays<input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2" /></label>
          <label className="flex flex-col gap-1">Ville<input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2" /></label>
          <label className="flex flex-col gap-1 col-span-2">Adresse<input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2" /></label>
          <label className="flex flex-col gap-1 col-span-2">Description<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} className="border border-[#e8e0d6] rounded-lg px-3 py-2" /></label>
        </div>
        <p className="text-[10px] text-[#a69c91] mt-3">Un mot de passe temporaire sera genere et affiche apres creation.</p>
      </Modal>
    </div>
  )
}