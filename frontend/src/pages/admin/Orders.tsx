import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface Order {
  id: number
  number: string
  user_email?: string
  user?: { email: string }
  status: string
  total: string
  created_at?: string
}

const STATUSES = [
  'en_attente_paiement',
  'preuve_envoyee',
  'paiement_verifie',
  'en_preparation',
  'expediee',
  'livree',
  'annulee',
  'remboursee',
]

const STATUS_LABELS: Record<string, string> = {
  en_attente_paiement: 'En attente paiement',
  preuve_envoyee: 'Preuve envoyée',
  paiement_verifie: 'Paiement vérifié',
  en_preparation: 'En préparation',
  expediee: 'Expédiée',
  livree: 'Livrée',
  annulee: 'Annulée',
  remboursee: 'Remboursée',
}

export function AdminOrders() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const { data, isLoading } = useAdminList<Order>('/admin/orders/', search ? { search } : undefined)
  const orders = unwrapList<Order>(data)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  const changeStatus = async (id: number, status: string) => {
    try {
      await api.patch(`/admin/orders/${id}/status/`, { status })
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur lors du changement de statut')
    }
  }

  return (
    <div>
      <AdminPageHeader kicker="Commandes" title="Toutes les commandes" subtitle="Suivez et modifiez le statut des commandes" />

      <div className="mb-4 max-w-[320px]">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher par n° ou email…"
          className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent"
        />
      </div>

      {isLoading ? (
        <div className="py-10 text-muted">Chargement…</div>
      ) : orders.length === 0 ? (
        <div className="store-empty">
          <h2>Aucune commande</h2>
          <p>Aucune commande ne correspond à votre recherche.</p>
        </div>
      ) : (
        <div className="border border-line overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-alt border-b border-line">
              <tr>
                <th className="text-left p-3 font-bold">N°</th>
                <th className="text-left p-3 font-bold">Client</th>
                <th className="text-left p-3 font-bold">Date</th>
                <th className="text-left p-3 font-bold">Total</th>
                <th className="text-left p-3 font-bold">Statut</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-b border-line hover:bg-surface-alt">
                  <td className="p-3 font-medium">{o.number}</td>
                  <td className="p-3 text-muted">{o.user?.email || o.user_email || '—'}</td>
                  <td className="p-3 text-muted">
                    {o.created_at ? new Date(o.created_at).toLocaleDateString('fr-FR') : '—'}
                  </td>
                  <td className="p-3 font-bold">{o.total} FDJ</td>
                  <td className="p-3">
                    <select
                      value={o.status}
                      onChange={(e) => changeStatus(o.id, e.target.value)}
                      className="border border-line bg-surface px-2 py-1 text-[11px] outline-none focus:border-accent"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>{STATUS_LABELS[s] || s}</option>
                      ))}
                    </select>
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