import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../../lib/api'
import { fmtDateTime } from '../../lib/adminHelpers'

interface Notif {
  id: number
  title: string
  message: string
  link?: string
  is_read: boolean
  created_at: string
}

export function ClientNotifications() {
  const qc = useQueryClient()

  const { data: list = [], isLoading } = useQuery<Notif[]>({
    queryKey: ['client-notifs'],
    queryFn: async () => {
      const r = await api.get('/notifications/')
      return Array.isArray(r.data) ? r.data : r.data?.results ?? r.data?.value ?? []
    },
  })

  const markRead = useMutation({
    mutationFn: async (id: number) => { await api.post(`/notifications/${id}/read/`) },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['client-notifs'] }),
  })

  const markAll = useMutation({
    mutationFn: async () => { await api.post('/notifications/read-all/') },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['client-notifs'] }),
  })

  const unread = list.filter((n) => !n.is_read).length

  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="font-serif text-2xl text-[#1B2B22]">Notifications</h1>
          <p className="text-sm text-[#6B7F73] mt-1">
            {unread > 0 ? `${unread} non lue${unread > 1 ? 's' : ''}` : 'Tout est à jour.'}
          </p>
        </div>
        {unread > 0 && (
          <button
            onClick={() => markAll.mutate()}
            disabled={markAll.isPending}
            className="border border-[#1F4D3A] text-[#1F4D3A] px-4 py-2 rounded-xl text-xs font-semibold hover:bg-[#1F4D3A] hover:text-white transition disabled:opacity-50"
          >
            Tout marquer comme lu
          </button>
        )}
      </div>

      {isLoading ? (
        <p className="text-sm text-[#6B7F73]">Chargement...</p>
      ) : list.length === 0 ? (
        <div className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-8 text-center text-sm text-[#6B7F73]">
          Aucune notification.
        </div>
      ) : (
        <div className="space-y-2">
          {list.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border p-4 transition ${
                n.is_read ? 'bg-[#FAFDFB] border-[#E3EFE8]' : 'bg-[#EAF2ED] border-[#3B8263]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {!n.is_read && <span className="w-2 h-2 rounded-full bg-[#1F4D3A]" />}
                    <strong className="text-sm text-[#1B2B22]">{n.title}</strong>
                  </div>
                  <p className="text-xs text-[#3C5547] mb-2">{n.message}</p>
                  <div className="flex items-center gap-3 text-[10px] text-[#6B7F73]">
                    <span>{fmtDateTime(n.created_at)}</span>
                    {n.link && (
                      <Link to={n.link} className="text-[#1F4D3A] hover:underline">
                        Voir
                      </Link>
                    )}
                  </div>
                </div>
                {!n.is_read && (
                  <button
                    onClick={() => markRead.mutate(n.id)}
                    className="text-[10px] text-[#6B7F73] hover:text-[#1B2B22] underline"
                  >
                    Marquer lu
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}