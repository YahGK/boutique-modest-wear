import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import api from '../../lib/api'
import { PageHeader } from '../../components/admin/PageHeader'
import { DataTable, type Column } from '../../components/admin/DataTable'
import { StatusPill } from '../../components/admin/StatusPill'

interface Store {
  id: number
  seller: number
  seller_name: string
  slug: string
  name: string
  description: string
  is_active: boolean
}

export function AdminStores() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')

  const { data, isLoading } = useQuery<Store[]>({
    queryKey: ['admin-stores'],
    queryFn: async () => (await api.get('/admin/stores/')).data,
  })

  const toggle = useMutation({
    mutationFn: async (id: number) => {
      await api.post(`/admin/stores/${id}/toggle-active/`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-stores'] }),
  })

  const stores = useMemo(() => {
    if (!data) return []
    if (!search) return data
    const q = search.toLowerCase()
    return data.filter((s) =>
      `${s.name} ${s.seller_name} ${s.slug}`.toLowerCase().includes(q)
    )
  }, [data, search])

  const columns: Column<Store>[] = [
    {
      key: 'name',
      label: 'Boutique',
      render: (s) => (
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#eee7dc] text-[#7d674e] font-serif grid place-items-center text-sm">
            {s.name[0]?.toUpperCase()}
          </span>
          <div>
            <strong className="text-[#433c35]">{s.name}</strong>
            <div className="text-[10px] text-[#a69c91]">/{s.slug}</div>
          </div>
        </div>
      ),
    },
    { key: 'seller', label: 'Vendeur', render: (s) => s.seller_name },
    { key: 'active', label: 'Statut', render: (s) => <StatusPill status={s.is_active ? 'active' : 'suspended'} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (s) => (
        <button
          onClick={() => toggle.mutate(s.id)}
          disabled={toggle.isPending}
          className={`rounded px-2 py-1 text-[10px] border ${
            s.is_active
              ? 'border-[#f0dfdc] bg-[#f8efed] text-[#a46a62]'
              : 'border-[#e1e7d8] bg-[#f0f2eb] text-[#607052]'
          } hover:opacity-80 disabled:opacity-50`}
        >
          {s.is_active ? 'Désactiver' : 'Activer'}
        </button>
      ),
    },
  ]

  return (
    <div>
      <PageHeader title="Boutiques" subtitle="Toutes les boutiques de la marketplace." />

      <div className="flex flex-wrap gap-3 mb-4">
        <input
          type="search"
          placeholder="Rechercher une boutique…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] w-full sm:w-auto sm:w-full sm:w-auto sm:min-w-[240px] focus:outline-none focus:border-[#a38a6c]"
        />
        <span className="text-xs text-[#9a9085] self-center ml-auto">
          {stores.length} boutique{stores.length > 1 ? 's' : ''}
        </span>
      </div>

      {isLoading ? (
        <div className="text-sm text-[#92877c]">Chargement…</div>
      ) : (
        <DataTable
          columns={columns}
          rows={stores}
          keyExtractor={(s) => s.id}
          emptyText="Aucune boutique."
        />
      )}
    </div>
  )
}