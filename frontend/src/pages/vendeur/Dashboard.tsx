import { useState } from 'react'
import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'

const ICON_WALLET = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
    <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
    <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
    <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
  </svg>
)
const ICON_CHART = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
    <path d="M3 3v18h18" />
    <path d="M7 15l4-4 4 4 5-6" />
  </svg>
)
const ICON_PACKAGE = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
    <path d="M16.5 9.4 7.5 4.21" />
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
    <line x1="12" y1="22.08" x2="12" y2="12" />
  </svg>
)
const ICON_CART = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
    <circle cx="9" cy="21" r="1" />
    <circle cx="20" cy="21" r="1" />
    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
  </svg>
)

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
  const topProducts = products.slice(0, 4)

  return (
    <div className="space-y-6">
      {/* Ligne 1 : 4 cartes KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          icon={ICON_WALLET}
          trend={`${k.orders_count} cmd`}
          value={fmtEUR(k.total_revenue)}
          label="Ventes totales"
        />
        <KpiCard
          icon={ICON_CHART}
          trend={`30j : ${fmtEUR(k.revenue_30d)}`}
          value={fmtEUR(k.balance_available)}
          label="Solde disponible"
        />
        <KpiCard
          icon={ICON_PACKAGE}
          trend={`${k.products_count} total`}
          value={k.products_active}
          label="Produits actifs"
        />
        <KpiCard
          icon={ICON_CART}
          trend={`${k.orders_in_progress} en cours`}
          value={k.orders_count}
          label="Commandes"
        />
      </div>

      {/* Ligne 2 : Graphique + Top produits */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 relative bg-white border border-[#E5E0D3] rounded-2xl p-6 overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#C9A96E]/70" />
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <h2 className="font-serif text-2xl text-[#1A3D2E]">Chiffre d'affaires</h2>
            <div className="flex items-center gap-2 text-xs">
              {(['day', 'week', 'month', 'year'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-3 py-1 rounded-lg capitalize transition ${
                    period === p
                      ? 'bg-[#1A3D2E] text-white font-semibold'
                      : 'text-[#6B7F73] hover:bg-[#FAF9F5]'
                  }`}
                >
                  {p === 'day' ? 'Jour' : p === 'week' ? 'Semaine' : p === 'month' ? 'Mois' : 'Année'}
                </button>
              ))}
              <span className="bg-[#C9A96E] text-[#1A3D2E] px-2.5 py-1 rounded-md font-semibold ml-1">
                2026
              </span>
            </div>
          </div>

          <div className="flex items-end gap-3 h-56 pt-6 pb-2 px-2 border-b border-[#E5E0D3]">
            {data.sales_by_day.map((d) => {
              const val = Number(d.total)
              const pct = Math.max((val / maxSale) * 100, 8)
              const isPeak = val === maxSale && val > 0
              return (
                <div key={d.date} className="flex-1 flex flex-col items-center justify-end h-full gap-2 group">
                  <div
                    className={`text-[9px] px-2 py-1 rounded-md whitespace-nowrap transition ${
                      isPeak
                        ? 'bg-[#1A3D2E] text-white opacity-100'
                        : 'opacity-0 group-hover:opacity-100 bg-[#1A3D2E] text-white'
                    }`}
                  >
                    {d.date.slice(5)} · {fmtEUR(d.total)}
                  </div>
                  <div
                    className={`w-full max-w-[42px] rounded-full transition-all ${
                      isPeak
                        ? 'bg-gradient-to-t from-[#1A3D2E] to-[#2A5741]'
                        : 'bg-gradient-to-t from-[#C9A96E] to-[#E5D5A8] group-hover:from-[#1A3D2E] group-hover:to-[#2A5741]'
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                  <span className="text-[10px] text-[#6B7F73]">{d.date.slice(5)}</span>
                </div>
              )
            })}
          </div>
        </div>

        <div className="relative bg-white border border-[#E5E0D3] rounded-2xl p-5 flex flex-col gap-5 overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#C9A96E]/70" />
          <div>
            <h3 className="font-serif text-lg text-[#1A3D2E] mb-3">Produits en attente</h3>
            {data.pending_products.length === 0 ? (
              <p className="text-xs text-[#6B7F73] py-2">Aucun produit en modération.</p>
            ) : (
              <div className="space-y-3">
                {data.pending_products.slice(0, 3).map((p) => (
                  <div key={p.id} className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[#FAF9F5] grid place-items-center text-[#1A3D2E] shrink-0 border border-[#E5E0D3]">
                      {ICON_PACKAGE}
                    </div>
                    <div className="min-w-0 flex-1">
                      <strong className="block text-xs text-[#1A3D2E] truncate">{p.name}</strong>
                      <small className="text-[10px] text-[#6B7F73]">En attente admin</small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-[#E5E0D3] pt-4">
            <h3 className="font-serif text-lg text-[#1A3D2E] mb-3">Meilleures ventes</h3>
            {topProducts.length === 0 ? (
              <p className="text-xs text-[#6B7F73]">Aucun produit pour le moment.</p>
            ) : (
              <div className="space-y-3">
                {topProducts.map((prod) => {
                  const img = prod.images?.[0]?.image_url
                  return (
                    <div key={prod.id} className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#FAF9F5] border border-[#E5E0D3] shrink-0 grid place-items-center">
                        {img ? (
                          <img src={img} alt={prod.name} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-[#C9A96E]">{ICON_PACKAGE}</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <strong className="block text-xs text-[#1A3D2E] truncate">{prod.name}</strong>
                        <small className="text-[11px] text-[#C9A96E] font-semibold">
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

      {/* Ligne 3 : Commandes récentes */}
      <div className="relative bg-white border border-[#E5E0D3] rounded-2xl p-6 overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#C9A96E]/70" />
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-serif text-2xl text-[#1A3D2E]">Commandes récentes</h2>
          <Link
            to="/vendeur/commandes"
            className="text-xs font-semibold text-[#C9A96E] hover:text-[#1A3D2E] transition-colors"
          >
            Voir toutes les commandes →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-[0.15em] text-[#6B7F73] border-b border-[#E5E0D3]">
                <th className="pb-3 font-semibold">N° Commande</th>
                <th className="pb-3 font-semibold">Client</th>
                <th className="pb-3 font-semibold">Date</th>
                <th className="pb-3 font-semibold">Total</th>
                <th className="pb-3 font-semibold">Net vendeur</th>
                <th className="pb-3 font-semibold">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EDE4]">
              {data.recent_orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-[#6B7F73]">
                    Aucune commande récente.
                  </td>
                </tr>
              ) : (
                data.recent_orders.map((o) => (
                  <tr key={o.id} className="hover:bg-[#FAF9F5] transition-colors">
                    <td className="py-3.5 font-semibold text-[#1A3D2E] text-xs">{o.number}</td>
                    <td className="py-3.5 text-xs text-[#3C5547]">{o.customer_email ?? '—'}</td>
                    <td className="py-3.5 text-xs text-[#6B7F73]">{fmtDate(o.created_at)}</td>
                    <td className="py-3.5 font-semibold text-xs text-[#1A3D2E]">{fmtEUR(o.total)}</td>
                    <td className="py-3.5 font-semibold text-xs text-[#C9A96E]">{fmtEUR(o.seller_payout_total)}</td>
                    <td className="py-3.5">
                      <StatusBadge status={o.status} />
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
}: {
  icon: ReactNode
  trend: string
  value: string | number
  label: string
}) {
  return (
    <div className="relative bg-white border border-[#E5E0D3] rounded-2xl p-5 flex flex-col justify-between min-h-[132px] overflow-hidden hover:border-[#C9A96E]/50 transition-colors">
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#C9A96E]/70" />
      <div className="flex items-center justify-between gap-2">
        <span className="w-9 h-9 rounded-full bg-[#FAF9F5] grid place-items-center text-[#1A3D2E] shrink-0">
          {icon}
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#1A3D2E] bg-[#FAF9F5] px-2 py-1 rounded truncate max-w-[140px]">
          {trend}
        </span>
      </div>
      <div className="mt-4">
        <div className="font-serif text-[28px] leading-none text-[#1A3D2E] tracking-tight truncate">
          {value}
        </div>
        <div className="text-[11px] uppercase tracking-wider text-[#6B7F73] mt-2">
          {label}
        </div>
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    livree: { label: 'Livrée', cls: 'bg-[#DCFCE7] text-[#166534]' },
    expediee: { label: 'Expédiée', cls: 'bg-[#E0F2FE] text-[#075985]' },
    en_preparation: { label: 'En préparation', cls: 'bg-[#FEF9C3] text-[#854D0E]' },
    confirmee: { label: 'Confirmée', cls: 'bg-[#DCFCE7] text-[#166534]' },
    annulee: { label: 'Annulée', cls: 'bg-[#FEE2E2] text-[#991B1B]' },
    remboursee: { label: 'Remboursée', cls: 'bg-[#F3E8FF] text-[#6B21A8]' },
  }
  const info = map[status] ?? { label: status, cls: 'bg-[#FAF9F5] text-[#1A3D2E]' }
  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold ${info.cls}`}>
      {info.label}
    </span>
  )
}
