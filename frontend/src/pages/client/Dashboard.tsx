import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'

interface OrderRow {
  number: string
  status: string
  total: string
  created_at: string
}

interface Notif {
  id: number
  title: string
  message: string
  link: string
  is_read: boolean
  created_at: string
}

export function ClientDashboard() {
  const { data: orders = [] } = useQuery<OrderRow[]>({
    queryKey: ['client-orders'],
    queryFn: async () => {
      const r = await api.get('/orders/')
      return Array.isArray(r.data) ? r.data : r.data?.results ?? r.data?.value ?? []
    },
  })

  const { data: notifs = [] } = useQuery<Notif[]>({
    queryKey: ['client-notifs'],
    queryFn: async () => {
      const r = await api.get('/notifications/')
      return Array.isArray(r.data) ? r.data : r.data?.results ?? r.data?.value ?? []
    },
  })

  const unread = notifs.filter((n) => !n.is_read).length
  const recent = orders.slice(0, 5)

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl text-[#1B2B22]">Bonjour</h1>
        <p className="text-sm text-[#6B7F73] mt-1">Voici un aperçu de votre activité.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card label="Commandes" value={orders.length} link="/compte/commandes" />
        <Card label="Notifications non lues" value={unread} link="/compte/notifications" />
        <Card label="Total dépensé" value={fmtEUR(orders.reduce((s, o) => s + Number(o.total || 0), 0))} />
      </div>

      <div className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-serif text-lg text-[#1B2B22]">Commandes récentes</h2>
          <Link to="/compte/commandes" className="text-xs text-[#1F4D3A] hover:underline">
            Tout voir
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="text-sm text-[#6B7F73]">Aucune commande pour le moment.</p>
        ) : (
          <div className="space-y-2">
            {recent.map((o) => (
              <Link
                key={o.number}
                to={`/compte/commandes/${o.number}`}
                className="flex items-center justify-between py-3 px-2 rounded-lg hover:bg-[#EAF2ED]"
              >
                <div>
                  <strong className="text-sm text-[#1B2B22]">{o.number}</strong>
                  <div className="text-[11px] text-[#6B7F73]">{fmtDate(o.created_at)}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold text-[#1B2B22]">{fmtEUR(o.total)}</div>
                  <div className="text-[10px] uppercase tracking-wider text-[#6B7F73]">{o.status}</div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function Card({ label, value, link }: { label: string; value: string | number; link?: string }) {
  const inner = (
    <div className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-5 hover:border-[#3B8263] transition">
      <div className="text-xs text-[#6B7F73]">{label}</div>
      <div className="font-sans font-extrabold text-2xl text-[#1B2B22] mt-2 truncate">{value}</div>
    </div>
  )
  return link ? <Link to={link}>{inner}</Link> : inner
}