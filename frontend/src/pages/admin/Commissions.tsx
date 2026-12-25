import { useState, useMemo, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { AdminModal } from '../../components/admin/AdminModal'

// ─── Types ─────────────────────────────────────────────
interface PeriodInfo { key: string; label: string; from: string | null; to: string | null; timezone: string }
interface Totals {
  revenue: string; commissions: string; seller_revenue: string
  orders_count: number; items_sold: number; avg_rate: string
}
interface Shop {
  seller_id: number | null; shop_name: string; seller_name: string; city: string
  orders_count: number; items_sold: number
  revenue: string; commission: string; seller_revenue: string; avg_rate: string
}
interface ProductSale {
  product_id: number; name: string; slug: string; sku: string; image: string
  seller_id: number | null; shop_name: string; quantity_sold: number
  revenue: string; commission: string; seller_revenue: string; avg_rate: string
}
interface SeriesPoint { date: string | null; revenue: string; commissions: string }
interface OverviewResponse {
  period: PeriodInfo; totals: Totals; previous_totals: Totals
  shops: Shop[]; products: ProductSale[]; series: SeriesPoint[]
}
interface SellerDetailResponse {
  seller: { id: number; commercial_name: string; manager_name: string; email: string; city: string; status: string }
  balance: { pending: string; available: string; total_earned: string; total_paid_out: string }
  period: PeriodInfo; totals: Totals; previous_totals: Totals
  products: ProductSale[]; series: SeriesPoint[]
  commissions: Array<{
    id: number; order_number: string | null; suborder_number: string | null
    base_amount: string; rate_applied: string; amount: string
    created_at: string | null; note: string
  }>
}

// ─── Constants ─────────────────────────────────────────
const PERIODS = [
  { key: 'today', label: "Aujourd'hui" },
  { key: 'yesterday', label: 'Hier' },
  { key: 'week', label: 'Semaine' },
  { key: 'month', label: 'Mois' },
  { key: 'last_month', label: 'Mois préc.' },
  { key: 'year', label: 'Année' },
  { key: 'all', label: 'Tout' },
  { key: 'custom', label: 'Personnalisé' },
]

const FOREST = '#1A3D2E'
const GOLD = '#C9A96E'

// ─── Helpers ───────────────────────────────────────────
function fmtFDJ(v: string | number | undefined | null, withSuffix = true): string {
  if (v === undefined || v === null || v === '') return '—'
  const n = typeof v === 'string' ? parseFloat(v) : v
  if (isNaN(n)) return '—'
  const f = n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return withSuffix ? `${f} FDJ` : f
}
function growthPct(current: string, previous: string): number | null {
  const c = parseFloat(current); const p = parseFloat(previous)
  if (isNaN(c) || isNaN(p)) return null
  if (p === 0) return c === 0 ? 0 : null
  return ((c - p) / p) * 100
}
function fmtPct(v: number): string {
  const sign = v > 0 ? '+' : ''
  return `${sign}${v.toFixed(1)}%`
}
function displayRate(rateApplied: string): string {
  // Two semantics in the DB: 0.10 (ratio) or 10.00 (percent points)
  const r = parseFloat(rateApplied) || 0
  const pct = r < 1 ? r * 100 : r
  return `${pct.toFixed(2)}%`
}

// ─── KPI Card ──────────────────────────────────────────
function KpiCard({ label, value, suffix, growth, accent }: {
  label: string; value: string; suffix?: string; growth: number | null; accent?: boolean
}) {
  return (
    <div className={`border p-5 ${accent ? 'border-accent bg-accent-soft' : 'border-line bg-surface'}`}>
      <div className={`text-[10px] font-bold tracking-[.18em] uppercase mb-2 ${accent ? 'text-accent-dark' : 'text-muted'}`}>
        {label}
      </div>
      <div className={`font-display text-[28px] leading-none ${accent ? 'text-accent-dark' : 'text-ink'}`}>
        {value}
        {suffix && <span className="text-[14px] ml-1 opacity-60">{suffix}</span>}
      </div>
      {growth !== null && (
        <div className={`text-[11px] mt-2 font-medium ${growth > 0 ? 'text-green-700' : growth < 0 ? 'text-red-700' : 'text-muted'}`}>
          {growth > 0 ? '↑' : growth < 0 ? '↓' : '→'} {fmtPct(growth)} vs préc.
        </div>
      )}
    </div>
  )
}

// ─── Line Chart (SVG pur) ──────────────────────────────
function LineChart({ series }: { series: SeriesPoint[] }) {
  if (series.length === 0) {
    return (
      <div className="border border-line bg-surface p-4">
        <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">Évolution quotidienne</div>
        <div className="text-muted text-[12px] py-10 text-center">Aucune donnée sur la période</div>
      </div>
    )
  }
  const W = 600, H = 220, PAD = 36
  const maxVal = Math.max(
    ...series.map(p => Math.max(parseFloat(p.revenue) || 0, parseFloat(p.commissions) || 0)),
    1
  )
  const xStep = series.length > 1 ? (W - PAD * 2) / (series.length - 1) : 0
  const yScale = (v: number) => H - PAD - (v / maxVal) * (H - PAD * 2)
  const revPts = series.map((p, i) => `${PAD + i * xStep},${yScale(parseFloat(p.revenue) || 0)}`).join(' ')
  const commPts = series.map((p, i) => `${PAD + i * xStep},${yScale(parseFloat(p.commissions) || 0)}`).join(' ')

  return (
    <div className="border border-line bg-surface p-4">
      <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">Évolution quotidienne</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
        <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} stroke="#e2ded6" strokeWidth="1" />
        <line x1={PAD} y1={PAD} x2={PAD} y2={H - PAD} stroke="#e2ded6" strokeWidth="1" />
        {series.length > 1 && (
          <>
            <polyline fill="none" stroke={FOREST} strokeWidth="2" points={revPts} />
            <polyline fill="none" stroke={GOLD} strokeWidth="2" points={commPts} />
          </>
        )}
        {series.map((p, i) => (
          <g key={i}>
            <circle cx={PAD + i * xStep} cy={yScale(parseFloat(p.revenue) || 0)} r="3" fill={FOREST} />
            <circle cx={PAD + i * xStep} cy={yScale(parseFloat(p.commissions) || 0)} r="3" fill={GOLD} />
          </g>
        ))}
      </svg>
      <div className="flex gap-6 text-[11px] text-muted mt-2">
        <div className="flex items-center gap-1.5"><span className="w-3 h-[2px]" style={{ background: FOREST }} /> CA</div>
        <div className="flex items-center gap-1.5"><span className="w-3 h-[2px]" style={{ background: GOLD }} /> Commissions</div>
      </div>
    </div>
  )
}

// ─── Distribution Bar ──────────────────────────────────
function DistributionBar({ totals }: { totals: Totals }) {
  const comm = parseFloat(totals.commissions) || 0
  const seller = parseFloat(totals.seller_revenue) || 0
  const total = comm + seller
  if (total === 0) return null
  const commPct = (comm / total) * 100
  const sellerPct = (seller / total) * 100

  return (
    <div className="border border-line bg-surface p-4">
      <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-3">Répartition CA</div>
      <div className="flex h-8 overflow-hidden border border-line">
        <div
          className="text-paper text-[10px] font-bold flex items-center justify-center"
          style={{ width: `${commPct}%`, background: FOREST }}
          title={`Commission Modest Wear: ${fmtFDJ(comm)}`}
        >
          {commPct > 15 && `${commPct.toFixed(0)}%`}
        </div>
        <div
          className="text-ink text-[10px] font-bold flex items-center justify-center"
          style={{ width: `${sellerPct}%`, background: GOLD }}
          title={`Revenu vendeur: ${fmtFDJ(seller)}`}
        >
          {sellerPct > 15 && `${sellerPct.toFixed(0)}%`}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 mt-3 text-[11px]">
        <div>
          <div className="text-muted mb-0.5">Commission Modest Wear</div>
          <div className="font-bold text-ink">{fmtFDJ(comm)}</div>
        </div>
        <div>
          <div className="text-muted mb-0.5">Revenu vendeur</div>
          <div className="font-bold text-ink">{fmtFDJ(seller)}</div>
        </div>
      </div>
    </div>
  )
}

// ─── Seller Detail Modal (avec navigation) ─────────────
function SellerDetailModal({
  sellerId, sellerIds, onSellerChange, onClose,
}: {
  sellerId: number | null
  sellerIds: number[]
  onSellerChange: (id: number) => void
  onClose: () => void
}) {
  // Period state is internal (default = all) so the admin can see full seller history
  const [localPeriod, setLocalPeriod] = useState('all')
  const [localDateFrom, setLocalDateFrom] = useState('')
  const [localDateTo, setLocalDateTo] = useState('')

  // Reset internal state when modal closes
  useEffect(() => {
    if (sellerId === null) {
      setLocalPeriod('all')
      setLocalDateFrom('')
      setLocalDateTo('')
    }
  }, [sellerId])

  const idx = sellerId !== null ? sellerIds.indexOf(sellerId) : -1
  const hasPrev = idx > 0
  const hasNext = idx >= 0 && idx < sellerIds.length - 1

  const params = useMemo(() => {
    const p: Record<string, string | undefined> = { period: localPeriod }
    if (localPeriod === 'custom') {
      p.date_from = localDateFrom || undefined
      p.date_to = localDateTo || undefined
    }
    return p
  }, [localPeriod, localDateFrom, localDateTo])

  const { data, isLoading, isError } = useQuery<SellerDetailResponse>({
    queryKey: ['admin-seller-detail', sellerId, localPeriod, localDateFrom, localDateTo],
    queryFn: async () => {
      const { data } = await api.get(`/admin/commissions/seller/${sellerId}/`, { params })
      return data
    },
    enabled: sellerId !== null,
  })

  // Totals for products table
  const productTotals = useMemo(() => {
    const products = data?.products || []
    const revenue = products.reduce((s, p) => s + (parseFloat(p.revenue) || 0), 0)
    const commission = products.reduce((s, p) => s + (parseFloat(p.commission) || 0), 0)
    const sellerRev = products.reduce((s, p) => s + (parseFloat(p.seller_revenue) || 0), 0)
    const qty = products.reduce((s, p) => s + p.quantity_sold, 0)
    return { revenue, commission, sellerRev, qty }
  }, [data])

  return (
    <AdminModal
      open={sellerId !== null}
      onClose={onClose}
      title={data?.seller?.commercial_name || 'Fiche vendeur'}
      kicker={
        idx >= 0 && sellerIds.length > 1
          ? `Vendeur ${idx + 1} / ${sellerIds.length}`
          : 'Détail vendeur'
      }
      maxWidth="max-w-5xl"
      footer={
        <>
          <button
            type="button"
            onClick={() => hasPrev && onSellerChange(sellerIds[idx - 1])}
            disabled={!hasPrev}
            className="btn btn-outline btn-sm disabled:opacity-30 disabled:cursor-not-allowed"
            title={hasPrev ? 'Vendeur précédent' : 'Aucun précédent'}
          >
            ← Précédent
          </button>
          <div className="flex-1" />
          <button type="button" onClick={onClose} className="btn btn-outline btn-sm">
            Fermer
          </button>
          <button
            type="button"
            onClick={() => hasNext && onSellerChange(sellerIds[idx + 1])}
            disabled={!hasNext}
            className="btn btn-outline btn-sm disabled:opacity-30 disabled:cursor-not-allowed"
            title={hasNext ? 'Vendeur suivant' : 'Aucun suivant'}
          >
            Suivant →
          </button>
        </>
      }
    >
      {isLoading ? (
        <div className="py-6 text-muted">Chargement...</div>
      ) : isError || !data ? (
        <div className="border border-red-300 bg-red-50 text-red-700 p-3 text-[12px]">
          Impossible de charger la fiche vendeur.
        </div>
      ) : (
        <div className="space-y-5">
          {/* Period selector (independent from parent page) */}
          <div className="border border-line bg-surface p-3">
            <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
              Période d'analyse (indépendante de la page)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PERIODS.map(p => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setLocalPeriod(p.key)}
                  className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.12em] border transition-colors ${
                    localPeriod === p.key
                      ? 'bg-ink text-paper border-ink'
                      : 'bg-surface text-ink border-line hover:border-accent'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {localPeriod === 'custom' && (
              <div className="flex flex-wrap gap-2 items-center mt-2">
                <input type="date" value={localDateFrom} onChange={e => setLocalDateFrom(e.target.value)}
                  className="border border-line bg-surface px-2 py-1 text-[11px]" />
                <span className="text-muted text-[11px]">→</span>
                <input type="date" value={localDateTo} onChange={e => setLocalDateTo(e.target.value)}
                  className="border border-line bg-surface px-2 py-1 text-[11px]" />
              </div>
            )}
            {data.period && (
              <div className="text-[10px] text-muted mt-2">
                {data.period.label}
                {data.period.from && data.period.to && (
                  <> · {new Date(data.period.from).toLocaleDateString('fr-FR')} → {new Date(data.period.to).toLocaleDateString('fr-FR')}</>
                )}
              </div>
            )}
          </div>

          {/* Seller info + balance */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="border border-line p-3">
              <div className="text-[10px] uppercase tracking-[.14em] text-muted mb-1">Statut</div>
              <div className="text-[13px] font-medium capitalize">{data.seller.status}</div>
            </div>
            <div className="border border-line p-3">
              <div className="text-[10px] uppercase tracking-[.14em] text-muted mb-1">Ville</div>
              <div className="text-[13px] font-medium">{data.seller.city || '—'}</div>
            </div>
            <div className="border border-accent bg-accent-soft p-3">
              <div className="text-[10px] uppercase tracking-[.14em] text-accent-dark mb-1">Disponible</div>
              <div className="text-[13px] font-bold text-accent-dark">{fmtFDJ(data.balance.available)}</div>
            </div>
            <div className="border border-line p-3">
              <div className="text-[10px] uppercase tracking-[.14em] text-muted mb-1">En attente</div>
              <div className="text-[13px] font-bold">{fmtFDJ(data.balance.pending)}</div>
            </div>
          </div>

          {/* Period KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="border border-line p-3">
              <div className="text-[10px] uppercase tracking-[.14em] text-muted mb-1">CA période</div>
              <div className="text-[15px] font-bold">{fmtFDJ(data.totals.revenue)}</div>
            </div>
            <div className="border border-accent bg-accent-soft p-3">
              <div className="text-[10px] uppercase tracking-[.14em] text-accent-dark mb-1">
                Commission Modest Wear
              </div>
              <div className="text-[15px] font-bold text-accent-dark">{fmtFDJ(data.totals.commissions)}</div>
            </div>
            <div className="border border-line p-3">
              <div className="text-[10px] uppercase tracking-[.14em] text-muted mb-1">Revenu vendeur</div>
              <div className="text-[15px] font-bold">{fmtFDJ(data.totals.seller_revenue)}</div>
            </div>
            <div className="border border-line p-3">
              <div className="text-[10px] uppercase tracking-[.14em] text-muted mb-1">Unités vendues</div>
              <div className="text-[15px] font-bold">{data.totals.items_sold}</div>
            </div>
          </div>

          {/* Products table with totals */}
          <div>
            <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
              Produits vendus ({data.products.length})
            </div>
            {data.products.length === 0 ? (
              <div className="border border-dashed border-line p-6 text-center text-[12px] text-muted">
                Aucun produit vendu sur cette période.
              </div>
            ) : (
              <div className="border border-line overflow-x-auto">
                <table className="w-full text-[12px]">
                  <thead className="bg-surface-alt border-b border-line">
                    <tr>
                      <th className="text-left p-2 font-bold">Produit</th>
                      <th className="text-right p-2 font-bold">Qté</th>
                      <th className="text-right p-2 font-bold">CA</th>
                      <th className="text-right p-2 font-bold">Taux moyen</th>
                      <th className="text-right p-2 font-bold text-accent-dark">
                        Commission Modest Wear
                      </th>
                      <th className="text-right p-2 font-bold">Revenu vendeur</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.products.map(p => (
                      <tr key={p.product_id} className="border-b border-line last:border-b-0">
                        <td className="p-2">
                          <div className="font-medium">{p.name}</div>
                          {p.sku && <div className="text-[10px] text-muted">{p.sku}</div>}
                        </td>
                        <td className="p-2 text-right font-bold">{p.quantity_sold}</td>
                        <td className="p-2 text-right">{fmtFDJ(p.revenue, false)}</td>
                        <td className="p-2 text-right text-muted">{p.avg_rate}%</td>
                        <td className="p-2 text-right font-bold text-accent-dark">
                          {fmtFDJ(p.commission, false)}
                        </td>
                        <td className="p-2 text-right font-bold">
                          {fmtFDJ(p.seller_revenue, false)}
                        </td>
                      </tr>
                    ))}
                    {/* Totals row */}
                    <tr className="border-t-2 border-ink bg-surface-alt font-bold">
                      <td className="p-2 text-right uppercase text-[10px] tracking-[.14em]">
                        Total ({data.products.length} produit{data.products.length > 1 ? 's' : ''})
                      </td>
                      <td className="p-2 text-right">{productTotals.qty}</td>
                      <td className="p-2 text-right">{fmtFDJ(productTotals.revenue, false)}</td>
                      <td className="p-2 text-right text-muted">—</td>
                      <td className="p-2 text-right text-accent-dark">
                        {fmtFDJ(productTotals.commission, false)}
                      </td>
                      <td className="p-2 text-right">
                        {fmtFDJ(productTotals.sellerRev, false)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Commissions history */}
          {data.commissions.length > 0 && (
            <div>
              <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
                Dernières commissions ({data.commissions.length})
              </div>
              <div className="border border-line overflow-x-auto max-h-[260px] overflow-y-auto">
                <table className="w-full text-[12px]">
                  <thead className="bg-surface-alt border-b border-line sticky top-0">
                    <tr>
                      <th className="text-left p-2 font-bold">Commande</th>
                      <th className="text-right p-2 font-bold">Base</th>
                      <th className="text-right p-2 font-bold">Taux</th>
                      <th className="text-right p-2 font-bold text-accent-dark">
                        Commission Modest Wear
                      </th>
                      <th className="text-right p-2 font-bold">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.commissions.map(c => (
                      <tr key={c.id} className="border-b border-line last:border-b-0">
                        <td className="p-2 font-medium">{c.order_number || '—'}</td>
                        <td className="p-2 text-right">{fmtFDJ(c.base_amount, false)}</td>
                        <td className="p-2 text-right text-muted">{displayRate(c.rate_applied)}</td>
                        <td className="p-2 text-right font-bold text-accent-dark">
                          {fmtFDJ(c.amount, false)}
                        </td>
                        <td className="p-2 text-right text-muted">
                          {c.created_at ? new Date(c.created_at).toLocaleDateString('fr-FR') : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </AdminModal>
  )
}

// ─── Main ──────────────────────────────────────────────
export function AdminCommissions() {
  const [periodKey, setPeriodKey] = useState('today')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [productSearch, setProductSearch] = useState('')
  const [productSort, setProductSort] = useState<'revenue' | 'quantity' | 'commission' | 'name'>('revenue')
  const [sellerModalId, setSellerModalId] = useState<number | null>(null)

  const params = useMemo(() => {
    const p: Record<string, string | undefined> = { period: periodKey }
    if (periodKey === 'custom') { p.date_from = dateFrom || undefined; p.date_to = dateTo || undefined }
    return p
  }, [periodKey, dateFrom, dateTo])

  const { data, isLoading, isError, error } = useQuery<OverviewResponse>({
    queryKey: ['admin-commissions-overview', periodKey, dateFrom, dateTo],
    queryFn: async () => {
      const { data } = await api.get('/admin/commissions/overview/', { params })
      return data
    },
  })

  const totals = data?.totals
  const prev = data?.previous_totals
  const shops = data?.shops || []
  const products = data?.products || []
  const series = data?.series || []

  // Seller IDs for navigation (in order of revenue = order of shops table)
  const sellerIds = useMemo(
    () => shops.map(s => s.seller_id).filter((id): id is number => id !== null),
    [shops],
  )

  const visibleProducts = useMemo(() => {
    let list = [...products]
    if (productSearch.trim()) {
      const q = productSearch.toLowerCase()
      list = list.filter(p => p.name.toLowerCase().includes(q) || p.shop_name.toLowerCase().includes(q))
    }
    list.sort((a, b) => {
      if (productSort === 'name') return a.name.localeCompare(b.name)
      if (productSort === 'quantity') return b.quantity_sold - a.quantity_sold
      if (productSort === 'commission') return (parseFloat(b.commission) || 0) - (parseFloat(a.commission) || 0)
      return (parseFloat(b.revenue) || 0) - (parseFloat(a.revenue) || 0)
    })
    return list
  }, [products, productSearch, productSort])

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} — {(error as any)?.response?.data?.detail || 'Endpoint introuvable ou accès refusé'}
      </div>
    )
  }

  return (
    <div>
      <AdminPageHeader
        kicker="Finance"
        title="Commissions"
        subtitle="Suivi financier des ventes, commissions et revenus vendeurs"
      />

      <div className="mb-6">
        <div className="flex flex-wrap gap-2 mb-2">
          {PERIODS.map(p => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPeriodKey(p.key)}
              className={`px-3 py-1.5 text-[11px] font-bold uppercase tracking-[.14em] border transition-colors ${
                periodKey === p.key
                  ? 'bg-ink text-paper border-ink'
                  : 'bg-surface text-ink border-line hover:border-accent'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        {periodKey === 'custom' && (
          <div className="flex flex-wrap gap-2 items-center mt-2">
            <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
              className="border border-line bg-surface px-3 py-1.5 text-[12px]" />
            <span className="text-muted text-[12px]">→</span>
            <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
              className="border border-line bg-surface px-3 py-1.5 text-[12px]" />
          </div>
        )}
        {data?.period && (
          <div className="text-[11px] text-muted mt-2">
            <strong>Période :</strong> {data.period.label}
            {data.period.from && data.period.to && (
              <> · {new Date(data.period.from).toLocaleDateString('fr-FR')} → {new Date(data.period.to).toLocaleDateString('fr-FR')}</>
            )}
            <> · fuseau {data.period.timezone}</>
          </div>
        )}
      </div>

      {isLoading || !totals || !prev ? (
        <div className="py-10 text-muted">Chargement...</div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            <KpiCard label="Chiffre d'affaires" value={fmtFDJ(totals.revenue, false)} suffix="FDJ"
              growth={growthPct(totals.revenue, prev.revenue)} />
            <KpiCard label="Commissions Modest Wear" value={fmtFDJ(totals.commissions, false)} suffix="FDJ"
              growth={growthPct(totals.commissions, prev.commissions)} accent />
            <KpiCard label="Revenus vendeurs" value={fmtFDJ(totals.seller_revenue, false)} suffix="FDJ"
              growth={growthPct(totals.seller_revenue, prev.seller_revenue)} />
            <KpiCard label="Commandes" value={String(totals.orders_count)}
              growth={growthPct(String(totals.orders_count), String(prev.orders_count))} />
            <KpiCard label="Produits vendus" value={String(totals.items_sold)}
              growth={growthPct(String(totals.items_sold), String(prev.items_sold))} />
            <KpiCard label="Taux moyen" value={totals.avg_rate} suffix="%"
              growth={growthPct(totals.avg_rate, prev.avg_rate)} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
            <div className="lg:col-span-2"><LineChart series={series} /></div>
            <DistributionBar totals={totals} />
          </div>

          <div className="mb-6">
            <h2 className="text-[14px] font-bold mb-3">Performance des boutiques et vendeurs</h2>
            {shops.length === 0 ? (
              <div className="store-empty"><h2>Aucune vente</h2><p>Aucune vente sur cette période.</p></div>
            ) : (
              <div className="border border-line overflow-x-auto bg-surface">
                <table className="w-full text-[12px]">
                  <thead className="bg-surface-alt border-b border-line">
                    <tr>
                      <th className="text-left p-3 font-bold">Boutique</th>
                      <th className="text-left p-3 font-bold">Vendeur</th>
                      <th className="text-right p-3 font-bold">Cmd</th>
                      <th className="text-right p-3 font-bold">Qté</th>
                      <th className="text-right p-3 font-bold">CA</th>
                      <th className="text-right p-3 font-bold">Taux</th>
                      <th className="text-right p-3 font-bold text-accent-dark">Commission Modest Wear</th>
                      <th className="text-right p-3 font-bold">Revenu vendeur</th>
                      <th className="text-right p-3 font-bold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shops.map(s => (
                      <tr key={s.seller_id ?? 'platform'} className="border-b border-line hover:bg-surface-alt/60 last:border-b-0">
                        <td className="p-3 font-medium">{s.shop_name}</td>
                        <td className="p-3 text-muted">{s.seller_name || '—'}</td>
                        <td className="p-3 text-right">{s.orders_count}</td>
                        <td className="p-3 text-right">{s.items_sold}</td>
                        <td className="p-3 text-right font-bold">{fmtFDJ(s.revenue, false)}</td>
                        <td className="p-3 text-right">{s.avg_rate}%</td>
                        <td className="p-3 text-right font-bold text-accent-dark">{fmtFDJ(s.commission, false)}</td>
                        <td className="p-3 text-right font-bold">{fmtFDJ(s.seller_revenue, false)}</td>
                        <td className="p-3 text-right">
                          {s.seller_id && (
                            <button type="button" onClick={() => setSellerModalId(s.seller_id!)}
                              className="text-[11px] underline hover:text-accent-dark">
                              Détails →
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div>
            <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
              <h2 className="text-[14px] font-bold">Ventes par produit</h2>
              <div className="flex flex-wrap gap-2 items-center">
                <input type="search" value={productSearch} onChange={e => setProductSearch(e.target.value)}
                  placeholder="Rechercher un produit..." className="border border-line bg-surface px-3 py-1.5 text-[12px] w-[200px]" />
                <select value={productSort} onChange={e => setProductSort(e.target.value as any)}
                  className="border border-line bg-surface px-3 py-1.5 text-[12px]">
                  <option value="revenue">Trier par CA</option>
                  <option value="quantity">Trier par quantité</option>
                  <option value="commission">Trier par commission</option>
                  <option value="name">Trier par nom</option>
                </select>
              </div>
            </div>
            {visibleProducts.length === 0 ? (
              <div className="store-empty"><h2>Aucun produit</h2><p>Aucun produit vendu sur cette période.</p></div>
            ) : (
              <div className="border border-line overflow-x-auto bg-surface">
                <table className="w-full text-[12px]">
                  <thead className="bg-surface-alt border-b border-line">
                    <tr>
                      <th className="text-left p-3 font-bold w-[60px]">Image</th>
                      <th className="text-left p-3 font-bold">Produit</th>
                      <th className="text-left p-3 font-bold">Boutique</th>
                      <th className="text-right p-3 font-bold">Qté</th>
                      <th className="text-right p-3 font-bold">CA</th>
                      <th className="text-right p-3 font-bold text-accent-dark">Commission Modest Wear</th>
                      <th className="text-right p-3 font-bold">Revenu vendeur</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleProducts.map(p => (
                      <tr key={p.product_id} className="border-b border-line hover:bg-surface-alt/60 last:border-b-0">
                        <td className="p-3">
                          {p.image ? (
                            <img src={p.image} alt="" className="w-10 h-12 object-cover border border-line" />
                          ) : (
                            <div className="w-10 h-12 border border-dashed border-line bg-surface-alt grid place-items-center text-[9px] text-muted">—</div>
                          )}
                        </td>
                        <td className="p-3">
                          <div className="font-medium">{p.name}</div>
                          {p.sku && <div className="text-[10px] text-muted">{p.sku}</div>}
                        </td>
                        <td className="p-3 text-muted">{p.shop_name}</td>
                        <td className="p-3 text-right font-bold">{p.quantity_sold}</td>
                        <td className="p-3 text-right font-bold">{fmtFDJ(p.revenue, false)}</td>
                        <td className="p-3 text-right font-bold text-accent-dark">{fmtFDJ(p.commission, false)}</td>
                        <td className="p-3 text-right font-bold">{fmtFDJ(p.seller_revenue, false)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <SellerDetailModal
        sellerId={sellerModalId}
        sellerIds={sellerIds}
        onSellerChange={(id) => setSellerModalId(id)}
        onClose={() => setSellerModalId(null)}
      />
    </div>
  )
}
