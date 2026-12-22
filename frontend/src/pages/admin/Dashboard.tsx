<<<<<<< Updated upstream
﻿import { useQuery } from '@tanstack/react-query'
=======
>>>>>>> Stashed changes
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
<<<<<<< Updated upstream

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
=======
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
>>>>>>> Stashed changes

interface DashboardData {
  total_orders?: number
  total_revenue?: number
  pending_applications?: number
  pending_proofs?: number
  payouts_pending_count?: number
  payouts_pending_amount?: number
  disputes_open?: number
  users_count?: number
  products_count?: number
}

function Kpi({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: 'gold' | 'danger' | 'normal' }) {
  const toneCls =
    tone === 'gold' ? 'border-accent bg-accent-soft' :
    tone === 'danger' ? 'border-red-300 bg-red-50' :
    'border-line bg-surface'
  return (
    <div className={`border ${toneCls} p-5`}>
      <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">{label}</div>
      <div className="font-display text-[30px] leading-none mb-1">{value}</div>
      {note && <div className="text-[11px] text-muted">{note}</div>}
    </div>
  )
}

function AttentionRow({ to, label, sub }: { to: string; label: string; sub: string }) {
  return (
    <Link to={to} className="flex items-center justify-between py-3 border-b border-line hover:bg-surface-alt transition-colors px-2">
      <div>
        <div className="text-[13px] font-medium text-ink">{label}</div>
        <div className="text-[11px] text-muted">{sub}</div>
      </div>
      <span className="text-accent text-[18px]">→</span>
    </Link>
  )
}

function fmtFDJ(v: number | undefined) {
  return (v ?? 0).toLocaleString('fr-FR') + ' FDJ'
}

export function AdminDashboard() {
  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: ['admin-dashboard'],
    queryFn: async () => (await api.get('/admin/dashboard/')).data,
  })

  if (isLoading) return <div className="py-10 text-muted">Chargement…</div>
  const k = data ?? {}

  return (
    <div>
      <AdminPageHeader kicker="Tableau de bord" title="Vue générale" subtitle="Vue d'ensemble de l'activité" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Kpi label="Commandes" value={String(k.total_orders ?? 0)} />
        <Kpi label="Chiffre d'affaires" value={fmtFDJ(k.total_revenue)} tone="gold" />
        <Kpi label="Utilisateurs" value={String(k.users_count ?? 0)} />
        <Kpi label="Produits" value={String(k.products_count ?? 0)} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="store-panel">
          <div className="text-[10px] font-bold tracking-[.2em] uppercase text-accent-dark mb-3">À SURVEILLER</div>
          <h2 className="font-display text-[24px] mb-4">Points d'attention</h2>
          <AttentionRow to="/admin/candidatures" label={`${k.pending_applications ?? 0} candidatures`} sub="Demandes à examiner" />
          <AttentionRow to="/admin/paiements" label={`${k.pending_proofs ?? 0} paiements`} sub="Justificatifs à vérifier" />
          <AttentionRow to="/admin/versements" label={`${k.payouts_pending_count ?? 0} versements`} sub={fmtFDJ(k.payouts_pending_amount) + ' en attente'} />
          <AttentionRow to="/admin/litiges" label={`${k.disputes_open ?? 0} litiges`} sub="Litiges ouverts" />
        </div>

        <div className="store-panel">
          <div className="text-[10px] font-bold tracking-[.2em] uppercase text-accent-dark mb-3">RACCOURCIS</div>
          <h2 className="font-display text-[24px] mb-4">Actions rapides</h2>
          <div className="grid grid-cols-2 gap-3">
            <Link to="/admin/moderation" className="btn btn-outline btn-sm">Modération</Link>
            <Link to="/admin/paiements" className="btn btn-outline btn-sm">Paiements</Link>
            <Link to="/admin/commandes" className="btn btn-outline btn-sm">Commandes</Link>
            <Link to="/admin/vendeurs" className="btn btn-outline btn-sm">Vendeurs</Link>
          </div>
        </div>
      </div>
    </div>
  )
}