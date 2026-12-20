import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../../lib/api'
import { StatusPill } from '../../components/admin/StatusPill'

interface Kpis {
  total_clients: number
  total_orders: number
  revenue: string
  revenue_30d: string
  pending_orders: number
  pending_proofs: number
  to_ship: number
  in_progress: number
  available_products: number
  out_of_stock: number
  commission_total: string
  commission_30d: string
  subscriptions_active: number
  subscription_revenue_total: string
  sellers_active: number
  sellers_suspended: number
  pending_applications: number
  products_pending_moderation: number
  products_suspended: number
  payouts_pending_count: number
  payouts_pending_amount: string
  shipments_in_transit: number
  shipments_late: number
  disputes_open: number
}

interface DashboardData {
  kpis: Kpis
  sales_by_day: Array<{ date: string; total: string; orders: number }>
  sales_by_seller: Array<{
    seller: string
    total: string
    payout_total: string
    commission_total: string
    suborders: number
  }>
  recent_orders: Array<{
    id: number
    number: string
    status: string
    total: string
    created_at: string
    user_email: string
  }>
  recent_disputes: Array<{
    id: number
    subject: string
    type: string
    status: string
    user_email: string
    order_number: string
    created_at: string
  }>
}

const fmtEUR = (v: string | number) => {
  const n = Number(v ?? 0)
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n || 0)
}

const fmtDate = (s: string) => new Date(s).toLocaleDateString('fr-FR')

export function AdminDashboard() {
  const { data, isLoading, error } = useQuery<DashboardData>({
    queryKey: ['admin-dashboard'],
    queryFn: async () => (await api.get('/admin/dashboard/')).data,
  })

  if (isLoading) {
    return (
      <div className="text-sm text-[#92877c] py-10">Chargement du tableau de bord…</div>
    )
  }

  if (error || !data) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-4 text-sm">
        Erreur de chargement du tableau de bord.
      </div>
    )
  }

  const k = data.kpis

  return (
    <div>
      {/* Titre */}
      <div className="mb-6">
        <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl text-[#2c2723]">Vue générale</h1>
        <p className="text-sm text-[#92877c] mt-1">
          Voici ce qui se passe sur la plateforme aujourd'hui.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <MetricCard
          label="Chiffre d'affaires"
          value={fmtEUR(k.revenue)}
          note={`30 jours : ${fmtEUR(k.revenue_30d)}`}
          tone="lavender"
        />
        <MetricCard
          label="Commandes"
          value={k.total_orders}
          note={`${k.pending_orders} en attente`}
          tone="sand"
        />
        <MetricCard
          label="Vendeurs actifs"
          value={k.sellers_active}
          note={`${k.sellers_suspended} suspendus`}
          tone="rose"
        />
        <MetricCard
          label="À modérer"
          value={k.products_pending_moderation}
          note="Produits en attente"
          tone="olive"
        />
      </div>

      {/* Grille 2 colonnes */}
      <div className="grid lg:grid-cols-[1.7fr_1fr] gap-4 mb-5">
        {/* Chart ventes 7 jours */}
        <div className="bg-[#fffdfa] border border-[#eee8e0] rounded-xl p-5">
          <div className="mb-4">
            <span className="text-[10px] tracking-widest text-[#a38a6c] font-bold">
              VENTES 7 JOURS
            </span>
            <h2 className="font-serif text-xl mt-1">Évolution</h2>
          </div>
          <div className="h-44 flex items-end gap-2 border-b border-[#eee7df] pb-2">
            {data.sales_by_day.map((d) => {
              const max = Math.max(...data.sales_by_day.map((x) => Number(x.total)), 1)
              const pct = (Number(d.total) / max) * 100
              return (
                <div key={d.date} className="flex-1 flex flex-col items-center justify-end gap-1">
                  <div
                    className="w-full max-w-[28px] bg-gradient-to-t from-[#78644f] to-[#b9a58b] rounded-t"
                    style={{ height: `${Math.max(pct, 2)}%` }}
                    title={`${fmtEUR(d.total)} — ${d.orders} cmd`}
                  />
                  <small className="text-[9px] text-[#a69b90]">{d.date.slice(5)}</small>
                </div>
              )
            })}
          </div>
          <div className="flex justify-between text-[10px] text-[#aaa096] mt-3">
            <span>
              <i className="inline-block w-1.5 h-1.5 bg-[#a68f70] rounded-full mr-1.5" />
              Volume des ventes
            </span>
            <span>7 derniers jours</span>
          </div>
        </div>

        {/* Attention */}
        <div className="bg-[#fffdfa] border border-[#eee8e0] rounded-xl p-5">
          <div className="mb-4">
            <span className="text-[10px] tracking-widest text-[#a38a6c] font-bold">
              À SURVEILLER
            </span>
            <h2 className="font-serif text-xl mt-1">Votre attention</h2>
          </div>
          <div>
            <AttentionRow to="/admin/candidatures" icon="♧" label={`${k.pending_applications} candidatures`} sub="Demandes à examiner" />
            <AttentionRow to="/admin/paiements" icon="◈" label={`${k.pending_proofs} paiements`} sub="Justificatifs à vérifier" />
            <AttentionRow to="/admin/versements" icon="⇧" label={`${k.payouts_pending_count} versements`} sub={`${fmtEUR(k.payouts_pending_amount)} en attente`} />
            <AttentionRow to="/admin/litiges" icon="⚑" label={`${k.disputes_open} litiges`} sub="Litiges ouverts" />
          </div>
        </div>
      </div>

      {/* Table commandes récentes */}
      <div className="bg-[#fffdfa] border border-[#eee8e0] rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <span className="text-[10px] tracking-widest text-[#a38a6c] font-bold">RÉCENT</span>
            <h2 className="font-serif text-xl mt-1">Dernières commandes</h2>
          </div>
          <Link
            to="/admin/commandes"
            className="text-xs text-[#87735c] border-b border-[#cbbba6] pb-1 hover:text-[#5a493b]"
          >
            Toutes les commandes ↗
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-[10px] uppercase tracking-wider text-[#9a9085] border-b border-[#f0ebe5]">
              <tr>
                <th className="text-left py-3 px-3 font-bold">Référence</th>
                <th className="text-left py-3 px-3 font-bold">Client</th>
                <th className="text-left py-3 px-3 font-bold">Date</th>
                <th className="text-left py-3 px-3 font-bold">Total</th>
                <th className="text-left py-3 px-3 font-bold">Statut</th>
              </tr>
            </thead>
            <tbody>
              {data.recent_orders.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center py-10 text-[#a79e94] text-sm">
                    Aucune commande.
                  </td>
                </tr>
              )}
              {data.recent_orders.map((o) => (
                <tr key={o.id} className="border-b border-[#f2eee9] hover:bg-[#fdfbf8]">
                  <td className="py-3 px-3 font-semibold text-[#433c35]">{o.number}</td>
                  <td className="py-3 px-3 text-[#71675e]">{o.user_email}</td>
                  <td className="py-3 px-3 text-[#71675e]">{fmtDate(o.created_at)}</td>
                  <td className="py-3 px-3 font-semibold text-[#453d35]">{fmtEUR(o.total)}</td>
                  <td className="py-3 px-3">
                    <StatusPill status={o.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function MetricCard({
  label,
  value,
  note,
  tone,
}: {
  label: string
  value: string | number
  note: string
  tone: 'lavender' | 'sand' | 'rose' | 'olive'
}) {
  const bg = {
    lavender: 'bg-[#efebe5]',
    sand: 'bg-[#f2eee7]',
    rose: 'bg-[#f2eae7]',
    olive: 'bg-[#edf0e8]',
  }[tone]

  return (
    <div className={`${bg} border border-[#eee6dc] rounded-xl p-5 min-h-[140px] relative overflow-hidden`}>
      <div className="text-xs text-[#887e73]">{label}</div>
      <div className="font-serif text-3xl mt-4 tracking-tight text-[#2c2723]">{value}</div>
      <div className="text-[10px] text-[#a49a90] mt-1">{note}</div>
    </div>
  )
}

function AttentionRow({
  to,
  icon,
  label,
  sub,
}: {
  to: string
  icon: string
  label: string
  sub: string
}) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 py-3 border-b border-[#f0ebe5] last:border-0 hover:bg-[#fdfbf8] -mx-2 px-2 rounded"
    >
      <span className="w-8 h-8 rounded-lg bg-[#f3eee7] grid place-items-center text-[#8b7559] text-base shrink-0">
        {icon}
      </span>
      <span className="flex-1 min-w-0">
        <strong className="block text-xs font-semibold text-[#433c35]">{label}</strong>
        <small className="block text-[10px] text-[#a69c91] mt-0.5">{sub}</small>
      </span>
      <b className="text-[#998a78]">→</b>
    </Link>
  )
}

function StatusPill({ status }: { status: string }) {
  const s = String(status ?? '').toLowerCase()
  let cls = 'bg-[#f0eeeb] text-[#77716b]'
  if (/pay|livr|valid|confirm|expedi|en_preparation/.test(s)) {
    cls = 'bg-[#edf1e9] text-[#64745c]'
  } else if (/attente|verif|preuve|pending/.test(s)) {
    cls = 'bg-[#f6f0e4] text-[#997448]'
  } else if (/refus|annul|suspend|reject|fail/.test(s)) {
    cls = 'bg-[#f7ece9] text-[#a26862]'
  }
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-semibold ${cls}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {status}
    </span>
  )
}