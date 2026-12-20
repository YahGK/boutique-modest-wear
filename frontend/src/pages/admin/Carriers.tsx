import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import api from '../../lib/api'
import { PageHeader } from '../../components/admin/PageHeader'
import { DataTable, type Column } from '../../components/admin/DataTable'
import { StatusPill } from '../../components/admin/StatusPill'
import { Modal } from '../../components/admin/Modal'

interface Carrier {
  id: number
  name: string
  code: string
  tracking_url_pattern: string
  is_active: boolean
}

export function AdminCarriers() {
  const qc = useQueryClient()
  const [form, setForm] = useState<Partial<Carrier> | null>(null)

  const { data, isLoading } = useQuery<Carrier[]>({
    queryKey: ['admin-carriers'],
    queryFn: async () => {
      const r = await api.get('/admin/shipping/carriers/')
      return Array.isArray(r.data) ? r.data : r.data?.value ?? []
    },
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin-carriers'] })
  const save = useMutation({
    mutationFn: async (f: Partial<Carrier>) => {
      const body = { name: f.name, code: f.code, tracking_url_pattern: f.tracking_url_pattern ?? '', is_active: f.is_active ?? true }
      if (f.id) await api.patch(`/admin/shipping/carriers/${f.id}/`, body)
      else await api.post('/admin/shipping/carriers/', body)
    },
    onSuccess: () => { invalidate(); setForm(null) },
  })
  const remove = useMutation({
    mutationFn: async (id: number) => { await api.delete(`/admin/shipping/carriers/${id}/`) },
    onSuccess: invalidate,
  })

  const columns: Column<Carrier>[] = [
    { key: 'name', label: 'Nom', render: (c) => <strong>{c.name}</strong> },
    { key: 'code', label: 'Code', render: (c) => c.code },
    { key: 'pattern', label: 'URL suivi', render: (c) => <span className="text-[10px]">{c.tracking_url_pattern || '—'}</span> },
    { key: 'active', label: 'Statut', render: (c) => <StatusPill status={c.is_active ? 'active' : 'suspended'} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (c) => (
        <div className="flex gap-1.5">
          <button onClick={() => setForm(c)} className="border border-[#ece6de] bg-white text-[#877968] rounded px-2 py-1 text-[10px] hover:bg-[#f5f0e8]">Modifier</button>
          <button onClick={() => { if (confirm(`Supprimer ${c.name} ?`)) remove.mutate(c.id) }} className="border border-[#f0dfdc] bg-[#f8efed] text-[#a46a62] rounded px-2 py-1 text-[10px] hover:opacity-80">Supprimer</button>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Transporteurs"
        subtitle="Gestion des transporteurs de livraison."
        actions={
          <button onClick={() => setForm({ name: '', code: '', tracking_url_pattern: '', is_active: true })} className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold">+ Nouveau</button>
        }
      />
      {isLoading ? <div className="text-sm text-[#92877c]">Chargement…</div> : (
        <DataTable columns={columns} rows={data ?? []} keyExtractor={(c) => c.id} emptyText="Aucun transporteur." />
      )}
      <Modal
        open={!!form}
        title={form?.id ? 'Modifier le transporteur' : 'Nouveau transporteur'}
        onClose={() => setForm(null)}
        footer={
          <>
            <button onClick={() => setForm(null)} className="border border-[#c9b8a3] bg-white rounded-lg px-4 py-2 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8]">Annuler</button>
            <button disabled={!form?.name?.trim() || !form?.code?.trim() || save.isPending} onClick={() => form && save.mutate(form)} className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50">
              {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </>
        }
      >
        {form && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="flex flex-col gap-1">Nom *<input value={form.name ?? ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2" /></label>
            <label className="flex flex-col gap-1">Code *<input value={form.code ?? ''} onChange={(e) => setForm({ ...form, code: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2" placeholder="colissimo" /></label>
            <label className="flex flex-col gap-1 col-span-2">URL de suivi<input value={form.tracking_url_pattern ?? ''} onChange={(e) => setForm({ ...form, tracking_url_pattern: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2" placeholder="https://suivi.poste.fr/{tracking}" /></label>
            <label className="flex items-center gap-2 col-span-2"><input type="checkbox" checked={form.is_active ?? true} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />Actif</label>
          </div>
        )}
      </Modal>
    </div>
  )
}