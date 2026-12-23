import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface User {
  id: number
  email: string
  first_name?: string
  last_name?: string
  role: string
  is_active: boolean
  date_joined?: string
}

const ROLES = ['client', 'vendeur', 'manager', 'admin']

export function AdminUsers() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const { data, isLoading, isError, error } = useAdminList<User>('/admin/users/', search ? { search } : undefined)
  const users = unwrapList<User>(data)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  const changeRole = async (id: number, role: string) => {
    try {
      await api.patch(`/admin/users/${id}/`, { role })
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    }
  }

  const toggleActive = async (id: number, active: boolean) => {
    try {
      await api.patch(`/admin/users/${id}/`, { is_active: !active })
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    }
  }

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} — {(error as any)?.response?.data?.detail || 'Endpoint introuvable'}
      </div>
    )
  }

  return (
    <div>
      <AdminPageHeader kicker="Utilisateurs" title="Comptes de la plateforme" subtitle="Clients, vendeurs, managers et administrateurs" />

      <div className="mb-4 max-w-[320px]">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher par email ou nom…"
          className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent"
        />
      </div>

      {isLoading ? (
        <div className="py-10 text-muted">Chargement…</div>
      ) : users.length === 0 ? (
        <div className="store-empty">
          <h2>Aucun utilisateur</h2>
          <p>Aucun compte ne correspond à votre recherche.</p>
        </div>
      ) : (
        <div className="border border-line overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-alt border-b border-line">
              <tr>
                <th className="text-left p-3 font-bold">Email</th>
                <th className="text-left p-3 font-bold">Nom</th>
                <th className="text-left p-3 font-bold">Rôle</th>
                <th className="text-left p-3 font-bold">Inscrit le</th>
                <th className="text-left p-3 font-bold">Statut</th>
                <th className="text-right p-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-line hover:bg-surface-alt">
                  <td className="p-3 font-medium">{u.email}</td>
                  <td className="p-3 text-muted">{[u.first_name, u.last_name].filter(Boolean).join(' ') || '—'}</td>
                  <td className="p-3">
                    <select
                      value={u.role}
                      onChange={(e) => changeRole(u.id, e.target.value)}
                      className="border border-line bg-surface px-2 py-1 text-[11px] outline-none focus:border-accent"
                    >
                      {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </td>
                  <td className="p-3 text-muted">
                    {u.date_joined ? new Date(u.date_joined).toLocaleDateString('fr-FR') : '—'}
                  </td>
                  <td className="p-3">
                    <span className={`inline-block px-2 py-1 text-[10px] font-bold uppercase ${
                      u.is_active ? 'bg-accent-soft text-accent-dark' : 'bg-red-100 text-red-700'
                    }`}>
                      {u.is_active ? 'Actif' : 'Désactivé'}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <button onClick={() => toggleActive(u.id, u.is_active)} className="btn btn-outline btn-sm">
                      {u.is_active ? 'Désactiver' : 'Réactiver'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}