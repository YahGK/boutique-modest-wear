import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import api from '../../lib/api'
import { fmtDateTime } from '../../lib/adminHelpers'
import { PageHeader } from '../../components/admin/PageHeader'
import { DataTable, type Column } from '../../components/admin/DataTable'
import { StatusPill } from '../../components/admin/StatusPill'

interface Review {
  id: number
  product: number
  product_name: string | null
  user: number
  user_email: string
  rating: number
  comment: string
  is_approved: boolean
  created_at: string
}

export function AdminReviews() {
  const qc = useQueryClient()
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved'>('all')
  const [search, setSearch] = useState('')

  const { data, isLoading } = useQuery<Review[]>({
    queryKey: ['admin-reviews'],
    queryFn: async () => {
      const r = await api.get('/admin/reviews/')
      return Array.isArray(r.data) ? r.data : r.data?.value ?? []
    },
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin-reviews'] })
  const approve = useMutation({ mutationFn: async (id: number) => { await api.post(`/admin/reviews/${id}/approve/`) }, onSuccess: invalidate })
  const reject = useMutation({ mutationFn: async (id: number) => { await api.post(`/admin/reviews/${id}/reject/`) }, onSuccess: invalidate })
  const remove = useMutation({ mutationFn: async (id: number) => { await api.delete(`/admin/reviews/${id}/`) }, onSuccess: invalidate })

  const reviews = useMemo(() => {
    if (!data) return []
    let list = data
    if (filter === 'pending') list = list.filter((r) => !r.is_approved)
    if (filter === 'approved') list = list.filter((r) => r.is_approved)
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((r) => `${r.product_name ?? ''} ${r.user_email} ${r.comment}`.toLowerCase().includes(q))
    }
    return list
  }, [data, filter, search])

  const columns: Column<Review>[] = [
    { key: 'product', label: 'Produit', render: (r) => <strong>{r.product_name ?? '—'}</strong> },
    { key: 'user', label: 'Auteur', render: (r) => r.user_email },
    { key: 'rating', label: 'Note', render: (r) => <span className="text-[#a38a6c]">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span> },
    { key: 'comment', label: 'Commentaire', render: (r) => <span className="text-[10px]">{r.comment.slice(0, 80)}{r.comment.length > 80 ? '…' : ''}</span> },
    { key: 'approved', label: 'Statut', render: (r) => <StatusPill status={r.is_approved ? 'approved' : 'pending'} gender="m" /> },
    { key: 'date', label: 'Posté le', render: (r) => fmtDateTime(r.created_at) },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex gap-1.5">
          {!r.is_approved && (
            <button onClick={() => approve.mutate(r.id)} className="border border-[#e1e7d8] bg-[#f0f2eb] text-[#607052] rounded px-2 py-1 text-[10px] hover:opacity-80">Approuver</button>
          )}
          {r.is_approved && (
            <button onClick={() => reject.mutate(r.id)} className="border border-[#ece6de] bg-white text-[#877968] rounded px-2 py-1 text-[10px] hover:bg-[#f5f0e8]">Dépublier</button>
          )}
          <button onClick={() => { if (confirm('Supprimer cet avis ?')) remove.mutate(r.id) }} className="border border-[#f0dfdc] bg-[#f8efed] text-[#a46a62] rounded px-2 py-1 text-[10px] hover:opacity-80">Suppr.</button>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader title="Avis" subtitle="Modération des avis clients." />
      <div className="flex flex-wrap gap-3 mb-4">
        <input type="search" placeholder="Rechercher…" value={search} onChange={(e) => setSearch(e.target.value)} className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] w-full sm:w-auto sm:w-full sm:w-auto sm:min-w-[240px]" />
        <select value={filter} onChange={(e) => setFilter(e.target.value as 'all' | 'pending' | 'approved')} className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa]">
          <option value="all">Tous</option>
          <option value="pending">À modérer</option>
          <option value="approved">Publiés</option>
        </select>
        <span className="text-xs text-[#9a9085] self-center ml-auto">{reviews.length} avis</span>
      </div>
      {isLoading ? <div className="text-sm text-[#92877c]">Chargement…</div> : (
        <DataTable columns={columns} rows={reviews} keyExtractor={(r) => r.id} emptyText="Aucun avis." />
      )}
    </div>
  )
}