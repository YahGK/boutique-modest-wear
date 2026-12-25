import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../../lib/api'
import { fmtDate } from '../../lib/adminHelpers'

interface Notification {
  id: number
  kind: string
  kind_display: string
  title: string
  message: string
  link: string
  is_read: boolean
  created_at: string
}

interface NotificationsData {
  unread: number
  results: Notification[]
}

const KIND_META: Record<string, { bg: string; text: string; icon: string }> = {
  order_status: { bg: 'bg-[#FEF3C7]', text: 'text-[#854D0E]', icon: '⊟' },
  payment: { bg: 'bg-[#DCFCE7]', text: 'text-[#166534]', icon: 'FDJ' },
  system: { bg: 'bg-[#F3F4F6]', text: 'text-[#374151]', icon: 'ℹ' },
}

export function SellerNotifications() {
  const qc = useQueryClient()
  const [filter, setFilter] = useState<'all' | 'unread'>('all')

  const { data, isLoading } = useQuery<NotificationsData>({
    queryKey: ['seller-notifications'],
    queryFn: async () => (await api.get('/notifications/')).data,
  })

  const markRead = useMutation({
    mutationFn: (id: number) => api.post(`/notifications/${id}/read/`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seller-notifications'] })
      qc.invalidateQueries({ queryKey: ['seller-notifs-count'] })
    },
  })

  const markAllRead = useMutation({
    mutationFn: () => api.post('/notifications/read-all/'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seller-notifications'] })
      qc.invalidateQueries({ queryKey: ['seller-notifs-count'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/notifications/${id}/`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seller-notifications'] })
      qc.invalidateQueries({ queryKey: ['seller-notifs-count'] })
    },
  })

  if (isLoading) {
    return <div className="py-10 text-sm text-[#6B7F73] text-center">Chargement…</div>
  }
  if (!data) return null

  const items = filter === 'unread' ? data.results.filter((n) => !n.is_read) : data.results

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-serif text-4xl text-[#1F2420] tracking-[-0.02em]">Notifications</h1>
          <p className="text-sm text-[#6B7F73] mt-1">
            {data.unread > 0
              ? `Vous avez ${data.unread} notification${data.unread > 1 ? 's' : ''} non lue${data.unread > 1 ? 's' : ''}.`
              : 'Tout est à jour.'}
          </p>
        </div>
        {data.unread > 0 && (
          <button
            onClick={() => markAllRead.mutate()}
            disabled={markAllRead.isPending}
            className="border border-[#1A3D2E]/15 bg-white hover:border-[#C9A96E] text-[#1A3D2E] text-xs font-semibold px-4 py-2 rounded-lg transition-colors disabled:opacity-50"
          >
            {markAllRead.isPending ? 'Marquage…' : 'Tout marquer comme lu'}
          </button>
        )}
      </div>

      {/* Filtres */}
      <div className="flex gap-2">
        {(['all', 'unread'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`text-xs px-4 py-1.5 rounded-lg font-medium transition-colors ${
              filter === f
                ? 'bg-[#1A3D2E] text-white'
                : 'bg-white border border-[#1A3D2E]/10 text-[#3C5547] hover:border-[#C9A96E]'
            }`}
          >
            {f === 'all' ? `Toutes (${data.results.length})` : `Non lues (${data.unread})`}
          </button>
        ))}
      </div>

      {/* Liste */}
      <div className="bg-white border border-[#1A3D2E]/[0.08] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(26,61,46,0.04)]">
        {items.length === 0 ? (
          <div className="p-16 text-center">
            <div className="text-[#C9A96E] text-3xl mb-3">✉</div>
            <p className="text-sm text-[#6B7F73]">
              {filter === 'unread'
                ? 'Aucune notification non lue.'
                : 'Aucune notification pour le moment.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#1A3D2E]/[0.06]">
            {items.map((n) => {
              const meta = KIND_META[n.kind] ?? KIND_META.system
              return (
                <li
                  key={n.id}
                  className={`group flex items-start gap-4 px-5 py-4 transition-colors ${
                    !n.is_read ? 'bg-[#FAF9F5]' : 'hover:bg-[#FAF9F5]/50'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-lg grid place-items-center text-sm shrink-0 ${meta.bg} ${meta.text}`}
                  >
                    {meta.icon}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3 mb-0.5">
                      <h3
                        className={`text-[13px] truncate ${
                          !n.is_read ? 'font-semibold text-[#1F2420]' : 'font-medium text-[#3C5547]'
                        }`}
                      >
                        {n.title}
                      </h3>
                      {!n.is_read && (
                        <span className="w-2 h-2 bg-[#C9A96E] rounded-full shrink-0 mt-1.5" title="Non lue" />
                      )}
                    </div>
                    {n.message && (
                      <p className="text-xs text-[#6B7F73] line-clamp-2 leading-relaxed">
                        {n.message}
                      </p>
                    )}
                    <div className="flex items-center gap-3 mt-2 text-[10px] text-[#A8A8A0]">
                      <span>{fmtDate(n.created_at)}</span>
                      {n.link && (
                        <Link
                          to={n.link}
                          className="text-[#C9A96E] font-semibold hover:underline"
                          onClick={() => !n.is_read && markRead.mutate(n.id)}
                        >
                          Voir →
                        </Link>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    {!n.is_read && (
                      <button
                        onClick={() => markRead.mutate(n.id)}
                        className="text-[10px] text-[#6B7F73] hover:text-[#1A3D2E] whitespace-nowrap"
                        title="Marquer comme lue"
                      >
                        Lu
                      </button>
                    )}
                    <button
                      onClick={() => deleteMutation.mutate(n.id)}
                      className="text-[10px] text-[#6B7F73] hover:text-red-600"
                      title="Supprimer"
                    >
                      ✕
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}