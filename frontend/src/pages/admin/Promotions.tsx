import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'
import { PageHeader } from '../../components/admin/PageHeader'
import { DataTable, type Column } from '../../components/admin/DataTable'
import { StatusPill } from '../../components/admin/StatusPill'
import { Modal } from '../../components/admin/Modal'

interface Coupon {
  id: number
  code: string
  discount_type: 'percent' | 'fixed'
  discount_value: string
  min_purchase: string
  max_uses: number | null
  used_count: number
  applicable_genres: string[]
  valid_from: string | null
  valid_until: string | null
  is_active: boolean
}

export function AdminPromotions() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [form, setForm] = useState<Partial<Coupon> | null>(null)
  const [deleting, setDeleting] = useState<Coupon | null>(null)

  const { data, isLoading } = useQuery<Coupon[]>({
    queryKey: ['admin-coupons'],
    queryFn: async () => {
      const r = await api.get('/admin/coupons/')
      return Array.isArray(r.data) ? r.data : r.data?.value ?? []
    },
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin-coupons'] })
  const save = useMutation({
    mutationFn: async (f: Partial<Coupon>) => {
      const body = {
        code: (f.code ?? '').toUpperCase(),
        discount_type: f.discount_type ?? 'percent',
        discount_value: f.discount_value ?? '0',
        min_purchase: f.min_purchase ?? '0',
        max_uses: f.max_uses ?? null,
        applicable_genres: f.applicable_genres ?? [],
        valid_from: f.valid_from || null,
        valid_until: f.valid_until || null,
        is_active: f.is_active ?? true,
      }
      if (f.id) await api.patch(`/admin/coupons/${f.id}/`, body)
      else await api.post('/admin/coupons/', body)
    },
    onSuccess: () => { invalidate(); setForm(null) },
  })
  const remove = useMutation({
    mutationFn: async (id: number) => { await api.delete(`/admin/coupons/${id}/`) },
    onSuccess: () => { invalidate(); setDeleting(null) },
  })

  const coupons = useMemo(() => {
    if (!data) return []
    if (!search) return data
    const q = search.toLowerCase()
    return data.filter((c) => c.code.toLowerCase().includes(q))
  }, [data, search])

  const columns: Column<Coupon>[] = [
    { key: 'code', label: 'Code', render: (c) => <strong className="font-mono">{c.code}</strong> },
    { key: 'value', label: 'Réduction', render: (c) => c.discount_type === 'percent' ? `${c.discount_value}%` : fmtEUR(c.discount_value) },
    { key: 'min', label: 'Min. achat', render: (c) => fmtEUR(c.min_purchase) },
    { key: 'uses', label: 'Utilisations', render: (c) => `${c.used_count}${c.max_uses ? ' / ' + c.max_uses : ''}` },
    { key: 'active', label: 'Statut', render: (c) => <StatusPill status={c.is_active ? 'active' : 'suspended'} /> },
    { key: 'until', label: 'Expire le', render: (c) => (c.valid_until ? fmtDate(c.valid_until) : '—') },
    {
      key: 'actions',
      label: 'Actions',
      render: (c) => (
        <div className="flex gap-1.5">
          <button onClick={() => setForm(c)} className="border border-[#ece6de] bg-white text-[#877968] rounded px-2 py-1 text-[10px] hover:bg-[#f5f0e8]">Modifier</button>
          <button onClick={() => setDeleting(c)} className="border border-[#f0dfdc] bg-[#f8efed] text-[#a46a62] rounded px-2 py-1 text-[10px] hover:opacity-80">Supprimer</button>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Promotions"
        subtitle="Codes promo et réductions."
        actions={
          <button onClick={() => setForm({ code: '', discount_type: 'percent', discount_value: '10', min_purchase: '0', max_uses: null, applicable_genres: [], valid_from: null, valid_until: null, is_active: true })} className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold">
            + Nouveau code
          </button>
        }
      />
      <div className="flex flex-wrap gap-3 mb-4">
        <input type="search" placeholder="Rechercher un code…" value={search} onChange={(e) => setSearch(e.target.value)} className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] w-full sm:w-auto sm:min-w-[240px]" />
        <span className="text-xs text-[#9a9085] self-center ml-auto">{coupons.length} code{coupons.length > 1 ? 's' : ''}</span>
      </div>
      {isLoading ? <div className="text-sm text-[#92877c]">Chargement…</div> : (
        <DataTable columns={columns} rows={coupons} keyExtractor={(c) => c.id} emptyText="Aucun code promo." />
      )}
      <Modal
        open={!!form}
        title={form?.id ? 'Modifier le code' : 'Nouveau code promo'}
        onClose={() => setForm(null)}
        footer={
          <>
            <button onClick={() => setForm(null)} className="border border-[#c9b8a3] bg-white rounded-lg px-4 py-2 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8]">Annuler</button>
            <button disabled={!form?.code?.trim() || save.isPending} onClick={() => form && save.mutate(form)} className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50">
              {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </>
        }
      >
        {form && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="flex flex-col gap-1">Code *<input value={form.code ?? ''} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="border border-[#e8e0d6] rounded-lg px-3 py-2 font-mono" placeholder="SOLDE10" /></label>
            <label className="flex flex-col gap-1">Type<select value={form.discount_type ?? 'percent'} onChange={(e) => setForm({ ...form, discount_type: e.target.value as 'percent' | 'fixed' })} className="border border-[#e8e0d6] rounded-lg px-3 py-2"><option value="percent">Pourcentage</option><option value="fixed">Montant fixe</option></select></label>
            <label className="flex flex-col gap-1">Valeur *<input type="number" step="0.01" value={form.discount_value ?? '0'} onChange={(e) => setForm({ ...form, discount_value: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2" /></label>
            <label className="flex flex-col gap-1">Achat minimum<input type="number" step="0.01" value={form.min_purchase ?? '0'} onChange={(e) => setForm({ ...form, min_purchase: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2" /></label>
            <label className="flex flex-col gap-1">Max utilisations<input type="number" value={form.max_uses ?? ''} onChange={(e) => setForm({ ...form, max_uses: e.target.value ? Number(e.target.value) : null })} className="border border-[#e8e0d6] rounded-lg px-3 py-2" /></label>
            <label className="flex items-center gap-2 col-span-2"><input type="checkbox" checked={form.is_active ?? true} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />Actif</label>
          </div>
        )}
      </Modal>
      <Modal
        open={!!deleting}
        title="Supprimer le code"
        onClose={() => setDeleting(null)}
        footer={
          <>
            <button onClick={() => setDeleting(null)} className="border border-[#c9b8a3] bg-white rounded-lg px-4 py-2 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8]">Annuler</button>
            <button disabled={remove.isPending} onClick={() => deleting && remove.mutate(deleting.id)} className="bg-[#a46a62] text-white! rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50">
              {remove.isPending ? 'Suppression…' : 'Supprimer'}
            </button>
          </>
        }
      >
        <p className="text-sm">Supprimer <strong className="font-mono">{deleting?.code}</strong> ?</p>
      </Modal>
    </div>
  )
}