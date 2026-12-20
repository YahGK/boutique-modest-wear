import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import api from '../../lib/api'
import { fmtDate } from '../../lib/adminHelpers'
import { PageHeader } from '../../components/admin/PageHeader'
import { DataTable, type Column } from '../../components/admin/DataTable'
import { StatusPill } from '../../components/admin/StatusPill'

interface User {
  id: number
  email: string
  first_name?: string
  last_name?: string
  name?: string
  full_name?: string
  role: string
  is_active?: boolean
  active?: boolean
  date_joined?: string
  created_at?: string
}

export function AdminUsers() {
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')

  const { data, isLoading } = useQuery<User[]>({
    queryKey: ['admin-users'],
    queryFn: async () => {
      const res = await api.get('/admin/users/')
      const payload = res.data
      // supporte tableau direct ou {results: []} ou {value: []}
      if (Array.isArray(payload)) return payload
      if (Array.isArray(payload?.results)) return payload.results
      if (Array.isArray(payload?.value)) return payload.value
      return []
    },
  })

  const users = useMemo(() => {
    if (!data) return []
    let list = data
    if (roleFilter) list = list.filter((u) => u.role === roleFilter)
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((u) => {
        const full = `${u.email} ${u.first_name ?? ''} ${u.last_name ?? ''} ${u.name ?? ''} ${u.full_name ?? ''}`
        return full.toLowerCase().includes(q)
      })
    }
    return list
  }, [data, search, roleFilter])

  const displayName = (u: User) => {
    const fromParts = [u.first_name, u.last_name].filter(Boolean).join(' ').trim()
    return fromParts || u.full_name || u.name || '—'
  }

  const isActive = (u: User) => {
    if (typeof u.is_active === 'boolean') return u.is_active
    if (typeof u.active === 'boolean') return u.active
    return true // fallback : si non fourni, on suppose actif
  }

  const columns: Column<User>[] = [
    {
      key: 'email',
      label: 'Email',
      render: (u) => <strong className="text-[#433c35]">{u.email}</strong>,
    },
    {
      key: 'name',
      label: 'Nom',
      render: (u) => displayName(u),
    },
    {
      key: 'role',
      label: 'Rôle',
      render: (u) => <StatusPill status={u.role} />,
    },
    {
      key: 'active',
      label: 'Statut',
      render: (u) => <StatusPill status={isActive(u) ? 'active' : 'suspended'} />,
    },
    {
      key: 'date',
      label: 'Inscrit le',
      render: (u) => fmtDate(u.date_joined ?? u.created_at ?? null),
    },
  ]

  return (
    <div>
      <PageHeader title="Utilisateurs" subtitle="Tous les comptes de la plateforme." />

      <div className="flex flex-wrap gap-3 mb-4">
        <input
          type="search"
          placeholder="Rechercher par email ou nom…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] w-full sm:w-auto sm:min-w-[240px] focus:outline-none focus:border-[#a38a6c]"
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] focus:outline-none focus:border-[#a38a6c]"
        >
          <option value="">Tous les rôles</option>
          <option value="client">Client</option>
          <option value="vendeur">Vendeur</option>
          <option value="manager">Gestionnaire</option>
          <option value="admin">Administrateur</option>
        </select>
        <span className="text-xs text-[#9a9085] self-center ml-auto">
          {users.length} résultat{users.length > 1 ? 's' : ''}
        </span>
      </div>

      {isLoading ? (
        <div className="text-sm text-[#92877c]">Chargement…</div>
      ) : (
        <DataTable
          columns={columns}
          rows={users}
          keyExtractor={(u) => u.id}
          emptyText="Aucun utilisateur."
        />
      )}
    </div>
  )
}