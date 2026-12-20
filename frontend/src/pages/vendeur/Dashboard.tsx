import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'

interface Kpis {
  total_revenue: string
  revenue_30d: string
  orders_count: number
  orders_in_progress: number
  products_count: number
  products_active: number
  products_pending_moderation: number
  products_rejected: number
  balance_pending: string
  balance_available: string
  total_earned: string
  total_paid_out: string
  subscription_status: string
  subscription_plan: string | null
  subscription_expires_at: string | null
}

interface DashboardData {
  kpis: Kpis
  sales_by_day: Array<{ date: string; total: string; orders: number }>
  recent_orders: Array<{
    id: number
    number: string
    status: string
    total: string
    seller_payout_total: string
    customer_email: string | null
    created_at: string
  }>
  pending_products: Array<{
    id: number
    name: string
    moderation_status: string
    updated_at: string | null
  }>
}

interface ProductItem {
  id: number
  name: string
  base_price: string
  promo_price: string | null
  images: Array<{ id: number; image_url: string; is_main: boolean }>
}

export function SellerDashboard() {
  const [period, setPeriod] = useState<'day' | 'week' | 'month' | 'year'>('month')

  const { data, isLoading, error } = useQuery<DashboardData>({
    queryKey: ['seller-dashboard'],
    queryFn: async () => (await api.get('/seller/dashboard/')).data,
  })

  const { data: products = [] } = useQuery<ProductItem[]>({
    queryKey: ['seller-products-dash'],
    queryFn: async () => (await api.get('/seller/products/')).data,
  })

  if (isLoading) {
    return <div className="text-sm text-[#6B7F73] py-10 text-center">Chargement du tableau de bord...</div>
  }

  if (error || !data) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-800 rounded-2xl p-4 text-sm">
        Erreur de chargement du tableau de bord.
      </div>
    )
  }

  const k = data.kpis
  const maxSale = Math.max(...data.sales_by_day.map((x) => Number(x.total)), 1)

  // Top produits (4 premiers du catalogue vendeur)
  const topProducts = products.slice(0, 4)

  return (
    <div className="space-y-6">
      {/* Ligne 1 : 4 cartes KPI façon maquette */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          icon="🔒"
          trend={`${k.orders_count} cmd`}
          value={fmtEUR(k.total_revenue)}
          label="Ventes totales (net vendeur)"
          bg="bg-[#EDF5F0]"
        />
        <KpiCard
          icon="◐"
          trend={`30j: ${fmtEUR(k.revenue_30d)}`}
          value={fmtEUR(k.balance_available)}
          label="Solde disponible"
          bg="bg-[#E6F0EA]"
        />
        <KpiCard
          icon="👥"
          trend={`${k.products_count} total`}
          value={k.products_active}
          label="Produits actifs"
          bg="bg-[#F2F7F3]"
        />
        <KpiCard
          icon="🛒"
          trend={`${k.orders_in_progress} en cours`}
          value={k.orders_count}
          label="Total commandes"
          bg="bg-[#E9F3ED]"
        />
      </div>

      {/* Ligne 2 : Graphique (2/3) + Top produits (1/3) */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Chart */}
        <div className="xl:col-span-2 bg-[#FAFDFB] border border-[#E3EFE8] rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <h2 className="font-serif text-2xl text-[#1B2B22]">Earning Revenue</h2>
            <div className="flex items-center gap-2 text-xs">
              {(['day', 'week', 'month', 'year'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-3 py-1 rounded-lg capitalize transition ${
                    period === p
                      ? 'bg-[#1F4D3A] text-white font-semibold'
                      : 'text-[#5D7567] hover:bg-[#EAF2ED]'
                  }`}
                >
                  {p === 'day' ? 'Jour' : p === 'week' ? 'Semaine' : p === 'month' ? 'Mois' : 'Année'}
                </button>
              ))}
              <span className="bg-[#1F4D3A] text-white px-2.5 py-1 rounded-md font-semibold ml-1">
                2026
              </span>
            </div>
          </div>

          <div className="flex items-end gap-3 h-56 pt-6 pb-2 px-2 border-b border-[#E3EFE8]">
            {data.sales_by_day.map((d, idx) => {
              const val = Number(d.total)
              const pct = Math.max((val / maxSale) * 100, 8)
              const isPeak = val === maxSale && val > 0
              return (
                <div key={d.date} className="flex-1 flex flex-col items-center justify-end h-full gap-2 group">
                  {/* Tooltip */}
                  <div
                    className={`text-[9px] px-2 py-1 rounded-md whitespace-nowrap transition ${
                      isPeak
                        ? 'bg-[#1B2B22] text-white opacity-100'
                        : 'opacity-0 group-hover:opacity-100 bg-[#1F4D3A] text-white'
                    }`}
                  >
                    {d.date.slice(5)} · {fmtEUR(d.total)}
                  </div>
                  {/* Barre */}
                  <div
                    className={`w-full max-w-[42px] rounded-full transition-all ${
                      isPeak
                        ? 'bg-gradient-to-t from-[#1F4D3A] to-[#3B8263]'
                        : 'bg-gradient-to-t from-[#9BC9B1] to-[#D7ECE1] group-hover:from-[#3B8263] group-hover:to-[#8BC2A6]'
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                  <span className="text-[10px] text-[#6B7F73]">{d.date.slice(5)}</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Colonne droite : Produits vendeur */}
        <div className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-3xl p-5 flex flex-col gap-5">
          <div>
            <h3 className="text-sm font-bold text-[#1B2B22] mb-3">Produits en attente</h3>
            {data.pending_products.length === 0 ? (
              <p className="text-xs text-[#6B7F73] py-2">Aucun produit en modération.</p>
            ) : (
              <div className="space-y-3">
                {data.pending_products.slice(0, 3).map((p) => (
                  <div key={p.id} className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#EAF2ED] grid place-items-center text-[#1F4D3A] text-sm shrink-0">
                      ◇
                    </div>
                    <div className="min-w-0 flex-1">
                      <strong className="block text-xs text-[#1B2B22] truncate">{p.name}</strong>
                      <small className="text-[10px] text-[#6B7F73]">En attente admin</small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-[#E3EFE8] pt-4">
            <h3 className="text-sm font-bold text-[#1B2B22] mb-3">Top Selling Product</h3>
            {topProducts.length === 0 ? (
              <p className="text-xs text-[#6B7F73]">Aucun produit pour le moment.</p>
            ) : (
              <div className="space-y-3">
                {topProducts.map((prod) => {
                  const img = prod.images?.[0]?.image_url
                  return (
                    <div key={prod.id} className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl overflow-hidden bg-[#EAF2ED] shrink-0 grid place-items-center">
                        {img ? (
                          <img src={img} alt={prod.name} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-[#1F4D3A] text-lg">❖</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <strong className="block text-xs text-[#1B2B22] truncate">{prod.name}</strong>
                        <small className="text-[11px] text-[#3B8263] font-semibold">
                          {fmtEUR(prod.promo_price ?? prod.base_price)}
                        </small>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Ligne 3 : Recent Order */}
      <div className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-3xl p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-serif text-2xl text-[#1B2B22]">Recent Order</h2>
          <Link
            to="/vendeur/commandes"
            className="text-xs font-semibold text-[#1F4D3A] hover:underline"
          >
            Voir toutes les commandes →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-[#6B7F73] border-b border-[#E3EFE8]">
                <th className="pb-3 font-semibold">N° Commande</th>
                <th className="pb-3 font-semibold">Client</th>
                <th className="pb-3 font-semibold">Date</th>
                <th className="pb-3 font-semibold">Total</th>
                <th className="pb-3 font-semibold">Net vendeur</th>
                <th className="pb-3 font-semibold">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF5F0]">
              {data.recent_orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-[#6B7F73]">
                    Aucune commande récente.
                  </td>
                </tr>
              ) : (
                data.recent_orders.map((o) => (
                  <tr key={o.id} className="hover:bg-[#F3F8F5] transition-colors">
                    <td className="py-3.5 font-semibold text-[#1B2B22] text-xs">{o.number}</td>
                    <td className="py-3.5 text-xs text-[#3C5547]">{o.customer_email ?? '—'}</td>
                    <td className="py-3.5 text-xs text-[#6B7F73]">{fmtDate(o.created_at)}</td>
                    <td className="py-3.5 font-semibold text-xs text-[#1B2B22]">{fmtEUR(o.total)}</td>
                    <td className="py-3.5 font-semibold text-xs text-[#1F4D3A]">{fmtEUR(o.seller_payout_total)}</td>
                    <td className="py-3.5">
                      <StatusBadgeGreen status={o.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function KpiCard({
  icon,
  trend,
  value,
  label,
  bg,
}: {
  icon: string
  trend: string
  value: string | number
  label: string
  bg: string
}) {
  return (
    <div className={`${bg} rounded-3xl p-5 flex flex-col justify-between min-h-[128px] border border-[#E3EFE8]`}>
      <div className="flex items-center justify-between text-xs text-[#3C5547]">
        <span className="w-8 h-8 rounded-full bg-white/80 grid place-items-center text-sm text-[#1F4D3A]">
          {icon}
        </span>
        <span className="text-[10px] font-semibold text-[#1F4D3A] bg-white/70 px-2 py-0.5 rounded-full">
          {trend}
        </span>
      </div>
      <div className="mt-4">
        <div className="font-sans font-extrabold text-2xl text-[#1B2B22] tracking-tight truncate">
          {value}
        </div>
        <div className="text-xs text-[#5D7567] mt-1">{label}</div>
      </div>
    </div>
  )
}

function StatusBadgeGreen({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    livree: { label: 'Livrée', cls: 'bg-[#DCFCE7] text-[#166534]' },
    expediee: { label: 'Expédiée', cls: 'bg-[#E0F2FE] text-[#075985]' },
    en_preparation: { label: 'En préparation', cls: 'bg-[#FEF9C3] text-[#854D0E]' },
    confirmee: { label: 'Confirmée', cls: 'bg-[#DCFCE7] text-[#166534]' },
    annulee: { label: 'Annulée', cls: 'bg-[#FEE2E2] text-[#991B1B]' },
    remboursee: { label: 'Remboursée', cls: 'bg-[#F3E8FF] text-[#6B21A8]' },
  }
  const info = map[status] ?? { label: status, cls: 'bg-[#EAF2ED] text-[#1F4D3A]' }
  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold ${info.cls}`}>
      {info.label}
    </span>
  )
}