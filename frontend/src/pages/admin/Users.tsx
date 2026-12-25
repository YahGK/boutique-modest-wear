import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'

interface Client {
  id: number
  email: string
  full_name: string
  phone: string
  date_joined: string | null
  is_active: boolean
  orders_count: number
  total_spent: string
  last_order_at: string | null
}

function fmtFDJ(v: string | number | null | undefined): string {
  if (v === undefined || v === null || v === '') return '—'
  const n = typeof v === 'string' ? parseFloat(v) : v
  if (isNaN(n)) return '—'
  return `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} FDJ`
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })
}

function initials(name: string): string {
  const p = name.trim().split(/\s+/).filter(Boolean)
  if (p.length === 0) return '?'
  if (p.length === 1) return p[0].slice(0, 2).toUpperCase()
  return (p[0][0] + p[p.length - 1][0]).toUpperCase()
}

export function AdminUsers() {
  const [search, setSearch] = useState('')

  const { data, isLoading, isError, error } = useQuery<Client[]>({
    queryKey: ['admin-clients-with-orders', search],
    queryFn: async () => (await api.get('/admin/orders/clients-with-orders/', {
      params: { search: search.trim() || undefined },
    })).data,
  })

  const clients = data || []

  const totalClients = clients.length
  const totalOrders = useMemo(() => clients.reduce((s, c) => s + c.orders_count, 0), [clients])
  const totalRevenue = useMemo(
    () => clients.reduce((s, c) => s + parseFloat(c.total_spent || '0'), 0),
    [clients],
  )

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px] rounded-xl">
        <div className="font-bold mb-1">Impossible de charger les clients.</div>
        <div className="text-[11px] opacity-80">
          {(error as any)?.response?.status} — {(error as any)?.response?.data?.detail || (error as any)?.message || 'Erreur inconnue'}
        </div>
      </div>
    )
  }

  return (
    <div>
      <AdminPageHeader
        kicker="Clients"
        title="Clients acheteurs"
        subtitle="Uniquement les clients ayant passé au moins une commande"
      />

      {/* KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <div className="border border-line bg-surface rounded-xl p-4">
          <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Clients</div>
          <div className="font-display text-[26px] leading-none">{totalClients}</div>
        </div>
        <div className="border border-line bg-surface rounded-xl p-4">
          <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Commandes</div>
          <div className="font-display text-[26px] leading-none">{totalOrders}</div>
        </div>
        <div className="border border-accent bg-accent-soft rounded-xl p-4">
          <div className="text-[10px] font-bold tracking-[.18em] uppercase text-accent-dark mb-1">Chiffre d’affaires</div>
          <div className="font-display text-[22px] leading-none text-accent-dark">{fmtFDJ(totalRevenue)}</div>
        </div>
      </div>

      {/* Recherche */}
      <div className="mb-4 bg-surface border border-line rounded-xl p-4">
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
            placeholder="Rechercher par nom ou email..."
            className="w-full border border-line bg-paper rounded-lg pl-9 pr-3 py-2.5 text-[13px] focus:outline-none focus:border-ink"
          />
        </div>
      </div>

      {/* Tableau */}
      {isLoading ? (
        <div className="py-10 text-center text-muted text-[13px]">Chargement...</div>
      ) : clients.length === 0 ? (
        <div className="bg-surface border border-dashed border-line rounded-xl p-10 text-center">
          <div className="font-display text-[18px] mb-1">Aucun client</div>
          <div className="text-[13px] text-muted">Aucun client n’a encore passé de commande.</div>
        </div>
      ) : (
        <div className="bg-surface border border-line rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[12px]">
              <thead className="bg-surface-alt border-b border-line">
                <tr className="text-[10px] font-bold uppercase tracking-[.12em] text-muted">
                  <th className="text-left p-3">Client</th>
                  <th className="text-left p-3">Téléphone</th>
                  <th className="text-left p-3">Inscrit le</th>
                  <th className="text-right p-3">Commandes</th>
                  <th className="text-right p-3">Total dépensé</th>
                  <th className="text-left p-3">Dernière commande</th>
                  <th className="text-right p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((c) => (
                  <tr key={c.id} className="border-b border-line last:border-b-0 hover:bg-paper/60 transition-colors">
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-ink text-paper border border-accent grid place-items-center font-display text-[13px] flex-shrink-0">
                          {initials(c.full_name || c.email)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-ink truncate">{c.full_name}</div>
                          <div className="text-[11px] text-muted truncate">{c.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="p-3 text-muted">{c.phone || '—'}</td>
                    <td className="p-3 text-muted">{fmtDate(c.date_joined)}</td>
                    <td className="p-3 text-right font-bold">{c.orders_count}</td>
                    <td className="p-3 text-right font-bold whitespace-nowrap">{fmtFDJ(c.total_spent)}</td>
                    <td className="p-3 text-muted whitespace-nowrap">{fmtDate(c.last_order_at)}</td>
                    <td className="p-3 text-right">
                      <Link
                        to={`/admin/utilisateurs/${c.id}/historique`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-paper text-[11px] font-bold uppercase tracking-[.1em] hover:border-ink hover:bg-surface-alt transition-colors"
                      >
                        Ouvrir dossier →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
