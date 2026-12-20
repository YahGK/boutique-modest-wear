import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'
import { PageHeader } from '../../components/admin/PageHeader'
import { DataTable, type Column } from '../../components/admin/DataTable'
import { StatusPill } from '../../components/admin/StatusPill'
import { Modal } from '../../components/admin/Modal'

interface Product {
  id: number
  name: string
  slug: string
  base_price: string
  promo_price: string | null
  moderation_status: string
  rejection_reason: string
  seller_name: string | null
  created_at: string
}

type ActionKind = 'reject' | 'request-changes' | 'suspend'

export function AdminModeration() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [scope, setScope] = useState<'queue' | 'all'>('queue')
  const [action, setAction] = useState<{ kind: ActionKind; product: Product } | null>(null)
  const [reason, setReason] = useState('')

  const { data, isLoading } = useQuery<Product[]>({
    queryKey: ['admin-moderation'],
    queryFn: async () => {
      const res = await api.get('/admin/product-moderation/')
      return Array.isArray(res.data) ? res.data : res.data?.value ?? []
    },
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin-moderation'] })
    qc.invalidateQueries({ queryKey: ['admin-products'] })
    qc.invalidateQueries({ queryKey: ['admin-dashboard'] })
  }

  const approve = useMutation({
    mutationFn: async (id: number) => {
      await api.post(`/admin/product-moderation/${id}/approve/`)
    },
    onSuccess: invalidate,
  })

  const submitAction = useMutation({
    mutationFn: async ({ kind, id, reason }: { kind: ActionKind; id: number; reason: string }) => {
      if (kind === 'reject') {
        await api.post(`/admin/product-moderation/${id}/reject/`, { reason })
      } else if (kind === 'request-changes') {
        await api.post(`/admin/product-moderation/${id}/request-changes/`, { note: reason })
      } else if (kind === 'suspend') {
        await api.post(`/admin/product-moderation/${id}/suspend/`, { reason })
      }
    },
    onSuccess: () => {
      invalidate()
      setAction(null)
      setReason('')
    },
  })

  const products = useMemo(() => {
    if (!data) return []
    let list = data
    if (scope === 'queue') {
      list = list.filter((p) => ['pending', 'in_review'].includes(p.moderation_status))
    }
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((p) =>
        `${p.name} ${p.seller_name ?? ''}`.toLowerCase().includes(q)
      )
    }
    return list
  }, [data, scope, search])

  const columns: Column<Product>[] = [
    {
      key: 'name',
      label: 'Produit',
      render: (p) => (
        <div>
          <strong className="text-[#433c35]">{p.name}</strong>
          <div className="text-[10px] text-[#a69c91]">/{p.slug}</div>
        </div>
      ),
    },
    { key: 'seller', label: 'Boutique', render: (p) => p.seller_name ?? '—' },
    { key: 'price', label: 'Prix', render: (p) => fmtEUR(p.base_price) },
    { key: 'status', label: 'Statut', render: (p) => <StatusPill status={p.moderation_status} /> },
    { key: 'created', label: 'Soumis le', render: (p) => fmtDate(p.created_at) },
    {
      key: 'actions',
      label: 'Actions',
      render: (p) => (
        <div className="flex gap-1.5 flex-wrap">
          {['pending', 'in_review'].includes(p.moderation_status) && (
            <>
              <button
                onClick={() => approve.mutate(p.id)}
                disabled={approve.isPending}
                className="border border-[#e1e7d8] bg-[#f0f2eb] text-[#607052] rounded px-2 py-1 text-[10px] hover:opacity-80 disabled:opacity-50"
              >
                Approuver
              </button>
              <button
                onClick={() => setAction({ kind: 'reject', product: p })}
                className="border border-[#f0dfdc] bg-[#f8efed] text-[#a46a62] rounded px-2 py-1 text-[10px] hover:opacity-80"
              >
                Refuser
              </button>
              <button
                onClick={() => setAction({ kind: 'request-changes', product: p })}
                className="border border-[#ece6de] bg-white text-[#877968] rounded px-2 py-1 text-[10px] hover:bg-[#f5f0e8]"
              >
                Modifs
              </button>
            </>
          )}
          {p.moderation_status === 'approved' && (
            <button
              onClick={() => setAction({ kind: 'suspend', product: p })}
              className="border border-[#f0dfdc] bg-[#f8efed] text-[#a46a62] rounded px-2 py-1 text-[10px] hover:opacity-80"
            >
              Suspendre
            </button>
          )}
        </div>
      ),
    },
  ]

  const modalTitle =
    action?.kind === 'reject'
      ? `Refuser « ${action.product.name} »`
      : action?.kind === 'request-changes'
      ? `Demander des modifications`
      : action?.kind === 'suspend'
      ? `Suspendre « ${action.product.name} »`
      : ''

  const modalLabel =
    action?.kind === 'request-changes' ? 'Note pour le vendeur *' : 'Motif *'

  return (
    <div>
      <PageHeader
        title="Modération produits"
        subtitle="Validez ou refusez les produits soumis par les vendeurs."
      />

      <div className="flex flex-wrap gap-3 mb-4">
        <input
          type="search"
          placeholder="Rechercher un produit, une boutique…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] w-full sm:w-auto sm:min-w-[240px] focus:outline-none focus:border-[#a38a6c]"
        />
        <select
          value={scope}
          onChange={(e) => setScope(e.target.value as 'queue' | 'all')}
          className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] focus:outline-none focus:border-[#a38a6c]"
        >
          <option value="queue">File d'attente (pending / in_review)</option>
          <option value="all">Tous les produits</option>
        </select>
        <span className="text-xs text-[#9a9085] self-center ml-auto">
          {products.length} produit{products.length > 1 ? 's' : ''}
        </span>
      </div>

      {isLoading ? (
        <div className="text-sm text-[#92877c]">Chargement…</div>
      ) : (
        <DataTable
          columns={columns}
          rows={products}
          keyExtractor={(p) => p.id}
          emptyText="Aucun produit dans la file d'attente. Change le filtre pour voir tous les produits."
        />
      )}

      <Modal
        open={!!action}
        title={modalTitle}
        onClose={() => {
          setAction(null)
          setReason('')
        }}
        footer={
          <>
            <button
              onClick={() => {
                setAction(null)
                setReason('')
              }}
              className="border border-[#c9b8a3] bg-white rounded-lg px-4 py-2 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8]"
            >
              Annuler
            </button>
            <button
              disabled={!reason.trim() || submitAction.isPending}
              onClick={() =>
                action &&
                submitAction.mutate({ kind: action.kind, id: action.product.id, reason })
              }
              className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold font-semibold disabled:opacity-50"
            >
              {submitAction.isPending ? 'Envoi…' : 'Confirmer'}
            </button>
          </>
        }
      >
        <label className="block text-xs text-[#776d63] font-semibold mb-1">
          {modalLabel}
        </label>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          className="w-full border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#a38a6c]"
          placeholder="Expliquez la décision (sera visible par le vendeur)…"
        />
      </Modal>
    </div>
  )
}