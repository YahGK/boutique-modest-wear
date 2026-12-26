import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import api from '../../lib/api'

type Allocation = {
  id: number
  order_item_id: number | null
  sub_order_id: number | null
  order_number: string
  product_name: string
  allocated_amount: number
}

type Proof = {
  id: number
  seller_id: number | null
  store_id: number | null
  commercial_name: string
  manager_name: string
  logo: string
  amount_declared: number
  payment_method: string
  transaction_reference: string
  note: string
  status: string
  status_label: string
  rejection_reason: string
  reviewed_by: string
  reviewed_at: string | null
  created_at: string | null
  has_file: boolean
  file_url: string
  allocations: Allocation[]
}

type Row = {
  id: string
  order_item_id: number
  sub_order_id: number | null
  date_sale: string
  date_sale_display: string
  commercial_name: string
  store_slug: string
  logo: string
  product_name: string
  product_image: string
  order_number: string
  quantity: number
  unit_price: number
  line_total: number
  commission_rate: number
  commission_amount: number
  paid_amount: number
  remaining_amount: number
  proof_sent: boolean
  proof_sent_at: string
  proof_sent_at_display: string
  proof: Proof | null
  status: string
}

type SellerSummary = {
  seller_id: number | null
  store_id: number | null
  store_slug: string
  commercial_name: string
  manager_name: string
  email: string
  phone: string
  city: string
  country: string
  logo: string
  sales_count: number
  revenue_total: number
  commission_total: number
  paid_total: number
  remaining_total: number
  pending_proofs_count: number
  average_rate: number
}

const fmtFDJ = (v: number | string | null | undefined) => {
  const n = Number(v ?? 0)
  return `${n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} FDJ`
}

const STATUS_META: Record<string, { label: string; badge: string; dot: string }> = {
  non_envoyee: { label: 'Non envoyée', badge: 'bg-[#F3F1EC] text-[#6E675F] border-[#E2DDD3]', dot: 'bg-[#9B9388]' },
  preuve_recue: { label: 'Preuve reçue', badge: 'bg-[#FBF4E4] text-[#8C6A2E] border-[#EAD7AE]', dot: 'bg-[#C9A96E]' },
  payee: { label: 'Payée', badge: 'bg-[#EAF4EE] text-[#1F6B43] border-[#C5E1D0]', dot: 'bg-[#2E8B57]' },
  partiellement_payee: { label: 'Partiellement payée', badge: 'bg-[#EBF2FA] text-[#255587] border-[#C5D9EE]', dot: 'bg-[#3B82C4]' },
  refusee: { label: 'Refusée', badge: 'bg-[#FCEEEE] text-[#A33A3A] border-[#EFC7C7]', dot: 'bg-[#C55252]' },
}

function StatusBadge({ status }: { status: string }) {
  const m = STATUS_META[status] || STATUS_META.non_envoyee
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold whitespace-nowrap ${m.badge}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  )
}

export function AdminCommissionsLedger() {
  const [sellers, setSellers] = useState<SellerSummary[]>([])
  const [selectedSellerId, setSelectedSellerId] = useState('')
  const [summary, setSummary] = useState<SellerSummary | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [history, setHistory] = useState<Proof[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [productFilter, setProductFilter] = useState('')
  const [orderFilter, setOrderFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [unpaidOnly, setUnpaidOnly] = useState(false)
  const [page, setPage] = useState(1)
  const perPage = 12

  const [proofModal, setProofModal] = useState<Proof | null>(null)
  const [proofBlobUrl, setProofBlobUrl] = useState('')
  const [proofLoading, setProofLoading] = useState(false)
  const [refuseMode, setRefuseMode] = useState(false)
  const [refuseReason, setRefuseReason] = useState('')
  const [actionLoading, setActionLoading] = useState(false)
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null)

  const [createOpen, setCreateOpen] = useState(false)
  const [payMode, setPayMode] = useState<'single' | 'batch'>('single')
  const [singleItemId, setSingleItemId] = useState<string>('')
  const [cAmount, setCAmount] = useState('')
  const [cMethod, setCMethod] = useState('Mobile Money / Virement')
  const [cRef, setCRef] = useState('')
  const [cNote, setCNote] = useState('')
  const [cItems, setCItems] = useState<number[]>([])
  const fileRef = useRef<File | null>(null)

  const showToast = (type: 'ok' | 'err', msg: string) => {
    setToast({ type, msg })
    setTimeout(() => setToast(null), 3500)
  }

  const loadLedger = async (sellerId: string) => {
    setLoading(true)
    setError(null)
    try {
      const params: Record<string, string | number | boolean> = {}
      if (sellerId) params.seller_id = sellerId
      if (productFilter.trim()) params.product = productFilter.trim()
      if (orderFilter.trim()) params.order = orderFilter.trim()
      if (dateFrom) params.date_from = dateFrom
      if (dateTo) params.date_to = dateTo
      if (statusFilter) params.status = statusFilter
      if (unpaidOnly) params.unpaid_only = '1'
      const res = await api.get('/admin/commissions/ledger/', { params })
      const data = res.data || {}
      setSellers(data.sellers || [])
      setSummary(data.seller_summary || null)
      setRows(data.rows || [])
      setHistory(data.history || [])
      if (!sellerId && data.seller_summary?.seller_id) {
        setSelectedSellerId(String(data.seller_summary.seller_id))
      }
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } }
      setError(err?.response?.data?.detail || 'Impossible de charger le registre des commissions.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadLedger(selectedSellerId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSellerId, statusFilter, unpaidOnly, dateFrom, dateTo])

  const filteredRows = useMemo(() => {
    const pq = productFilter.trim().toLowerCase()
    const oq = orderFilter.trim().toLowerCase()
    return rows.filter((r) => {
      if (pq && !(r.product_name || '').toLowerCase().includes(pq)) return false
      if (oq && !(r.order_number || '').toLowerCase().includes(oq)) return false
      if (dateFrom && r.date_sale.slice(0, 10) < dateFrom) return false
      if (dateTo && r.date_sale.slice(0, 10) > dateTo) return false
      if (statusFilter && r.status !== statusFilter) return false
      if (unpaidOnly && r.remaining_amount <= 0.01) return false
      return true
    })
  }, [rows, productFilter, orderFilter, dateFrom, dateTo, statusFilter, unpaidOnly])

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / perPage))
  const currentPage = Math.min(page, totalPages)
  const pagedRows = filteredRows.slice((currentPage - 1) * perPage, currentPage * perPage)

  useEffect(() => {
    setPage(1)
  }, [productFilter, orderFilter, dateFrom, dateTo, statusFilter, unpaidOnly, selectedSellerId])

  const openProof = async (proof: Proof) => {
    setProofModal(proof)
    setRefuseMode(false)
    setRefuseReason('')
    setProofBlobUrl('')
    if (proof.has_file) {
      setProofLoading(true)
      try {
        const res = await api.get(`/admin/commissions/proofs/${proof.id}/file/`, { responseType: 'blob' })
        setProofBlobUrl(URL.createObjectURL(res.data))
      } catch {
        showToast('err', 'Impossible de charger le justificatif.')
      } finally {
        setProofLoading(false)
      }
    }
  }

  const closeProof = () => {
    if (proofBlobUrl) URL.revokeObjectURL(proofBlobUrl)
    setProofBlobUrl('')
    setProofModal(null)
  }

  const acceptProof = async () => {
    if (!proofModal) return
    setActionLoading(true)
    try {
      await api.post(`/admin/commissions/proofs/${proofModal.id}/accept/`)
      showToast('ok', 'Paiement accepté et validé.')
      closeProof()
      await loadLedger(selectedSellerId)
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } }
      showToast('err', err?.response?.data?.detail || 'Erreur lors de l’acceptation.')
    } finally {
      setActionLoading(false)
    }
  }

  const refuseProof = async () => {
    if (!proofModal) return
    if (!refuseReason.trim()) {
      showToast('err', 'Le motif de refus est obligatoire.')
      return
    }
    setActionLoading(true)
    try {
      await api.post(`/admin/commissions/proofs/${proofModal.id}/refuse/`, { reason: refuseReason.trim() })
      showToast('ok', 'Preuve refusée. La commission reste due.')
      closeProof()
      await loadLedger(selectedSellerId)
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } }
      showToast('err', err?.response?.data?.detail || 'Erreur lors du refus.')
    } finally {
      setActionLoading(false)
    }
  }

  const unpaidRows = useMemo(() => rows.filter((r) => r.remaining_amount > 0.01), [rows])

  const openCreateProof = (mode: 'single' | 'batch' = 'single') => {
    setPayMode(mode)
    setCMethod('Mobile Money / Virement')
    setCRef('')
    setCNote('')
    fileRef.current = null
    if (mode === 'single' && unpaidRows.length > 0) {
      const first = unpaidRows[0]
      setSingleItemId(String(first.order_item_id))
      setCItems([first.order_item_id])
      setCAmount(String(first.remaining_amount))
    } else {
      setSingleItemId(unpaidRows[0] ? String(unpaidRows[0].order_item_id) : '')
      setCItems(unpaidRows.map((r) => r.order_item_id))
      setCAmount(String(unpaidRows.reduce((acc, r) => acc + r.remaining_amount, 0)))
    }
    setCreateOpen(true)
  }

  const handleSingleSelect = (idStr: string) => {
    setSingleItemId(idStr)
    const row = unpaidRows.find((r) => String(r.order_item_id) === idStr)
    if (row) {
      setCItems([row.order_item_id])
      setCAmount(String(row.remaining_amount))
    }
  }

  const toggleItem = (id: number) => {
    setCItems((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      const total = unpaidRows.filter((r) => next.includes(r.order_item_id)).reduce((acc, r) => acc + r.remaining_amount, 0)
      setCAmount(String(total))
      return next
    })
  }

  const selectPeriod = (period: 'today' | 'week' | 'month' | 'all') => {
    const now = new Date()
    const today = now.toISOString().slice(0, 10)
    const weekAgo = new Date(now.getTime() - 6 * 86400000).toISOString().slice(0, 10)
    const monthPrefix = today.slice(0, 7)
    const filtered = unpaidRows.filter((r) => {
      const d = (r.date_sale || '').slice(0, 10)
      if (!d) return false
      if (period === 'today') return d === today
      if (period === 'week') return d >= weekAgo
      if (period === 'month') return d.slice(0, 7) === monthPrefix
      return true
    })
    setCItems(filtered.map((r) => r.order_item_id))
    setCAmount(String(filtered.reduce((acc, r) => acc + r.remaining_amount, 0)))
  }

  const submitCreateProof = async () => {
    if (!selectedSellerId) {
      showToast('err', 'Sélectionnez d’abord une boutique.')
      return
    }
    if (payMode === 'batch' && cItems.length === 0) {
      showToast('err', 'Sélectionnez au moins une vente à régler.')
      return
    }
    setActionLoading(true)
    try {
      const fd = new FormData()
      fd.append('seller_id', selectedSellerId)
      fd.append('amount_declared', cAmount || '0')
      fd.append('payment_method', cMethod)
      fd.append('transaction_reference', cRef)
      fd.append('note', cNote)
      fd.append('payment_scope', payMode)
      if (payMode === 'single') {
        fd.append('order_item_id', singleItemId)
        fd.append('order_item_ids', JSON.stringify(singleItemId ? [Number(singleItemId)] : []))
      } else {
        fd.append('order_item_ids', JSON.stringify(cItems))
      }
      if (fileRef.current) fd.append('proof_file', fileRef.current)
      await api.post('/admin/commissions/proofs/create/', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      showToast('ok', 'Preuve enregistrée. Elle est en attente de votre validation.')
      setCreateOpen(false)
      await loadLedger(selectedSellerId)
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } }
      showToast('err', err?.response?.data?.detail || 'Erreur lors de l’enregistrement.')
    } finally {
      setActionLoading(false)
    }
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    fileRef.current = e.target.files?.[0] || null
  }

  return (
    <div className="min-h-screen bg-[#FAF9F5] pb-16">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <div className="text-[10px] font-bold tracking-[.24em] uppercase text-[#B08D57] mb-2">
              Finance · Registre & Vérification
            </div>
            <h1 className="text-[28px] sm:text-[34px] font-semibold text-[#1B2B22] tracking-tight">
              Commissions par vente
            </h1>
            <p className="text-[13px] text-[#6F6A61] mt-1 max-w-2xl">
              Suivi des commissions que chaque vendeur doit à la plateforme : preuves envoyées par le vendeur (par produit ou regroupées), vérification et validation par l’admin.
            </p>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={() => void loadLedger(selectedSellerId)}
              className="px-4 py-2.5 rounded-xl border border-[#E5DFD3] bg-white text-[13px] font-semibold text-[#3A342C] hover:border-[#C9A96E] transition"
            >
              Actualiser
            </button>
            <button
              onClick={() => openCreateProof('single')}
              className="px-4 py-2.5 rounded-xl border border-[#D9C59A] bg-[#FFFBF2] text-[13px] font-semibold text-[#8C6A2E] hover:bg-[#FBF4E4] transition"
            >
              + Saisir une preuve reçue (hors ligne)
            </button>
            <button
              onClick={() => openCreateProof('batch')}
              className="px-4 py-2.5 rounded-xl bg-[#1B2B22] text-white text-[13px] font-semibold hover:bg-[#243B2F] transition shadow-sm"
            >
              + Saisir un règlement groupé (hors ligne)
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#E8E2D6] rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(27,43,34,0.04)] mb-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              {summary?.logo ? (
                <img src={summary.logo} alt={summary.commercial_name} className="w-14 h-14 rounded-xl object-cover border border-[#E8E2D6] bg-[#F7F4EE]" />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-[#1B2B22] text-[#C9A96E] flex items-center justify-center font-serif text-xl font-bold border border-[#C9A96E]/30">
                  {(summary?.commercial_name || 'B').slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-[11px] uppercase tracking-[.16em] font-bold text-[#B08D57]">Boutique sélectionnée</div>
                <div className="text-[18px] font-semibold text-[#1B2B22] truncate">
                  {summary?.commercial_name || 'Choisir une boutique'}
                </div>
                <div className="text-[12px] text-[#77716B] truncate">
                  {summary?.manager_name || '—'} {summary?.email ? `· ${summary.email}` : ''}
                </div>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <label className="text-[11px] font-bold uppercase tracking-[.14em] text-[#77716B] sm:text-right">
                Boutique / Vendeur
              </label>
              <select
                value={selectedSellerId}
                onChange={(e) => setSelectedSellerId(e.target.value)}
                className="min-w-[260px] h-11 px-3.5 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px] font-medium text-[#1B2B22] outline-none focus:border-[#C9A96E]"
              >
                <option value="">— Sélectionner une boutique —</option>
                {sellers.map((s) => (
                  <option key={s.seller_id ?? s.commercial_name} value={String(s.seller_id ?? '')}>
                    {s.commercial_name} {s.manager_name ? `· ${s.manager_name}` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {summary && (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5 mb-6">
            <div className="bg-white border border-[#E8E2D6] rounded-2xl p-4">
              <div className="text-[10px] uppercase tracking-[.14em] font-bold text-[#8A8175] mb-1.5">Ventes</div>
              <div className="text-[22px] font-bold text-[#1B2B22] tabular-nums">{summary.sales_count}</div>
              <div className="text-[11px] text-[#8A8175] mt-0.5">produits vendus éligibles</div>
            </div>
            <div className="bg-white border border-[#E8E2D6] rounded-2xl p-4">
              <div className="text-[10px] uppercase tracking-[.14em] font-bold text-[#8A8175] mb-1.5">Chiffre d’affaires</div>
              <div className="text-[18px] font-bold text-[#1B2B22] tabular-nums">{fmtFDJ(summary.revenue_total)}</div>
              <div className="text-[11px] text-[#8A8175] mt-0.5">total des ventes</div>
            </div>
            <div className="bg-white border border-[#E8E2D6] rounded-2xl p-4">
              <div className="text-[10px] uppercase tracking-[.14em] font-bold text-[#8A8175] mb-1.5">Commission due par le vendeur</div>
              <div className="text-[18px] font-bold text-[#B08D57] tabular-nums">{fmtFDJ(summary.commission_total)}</div>
              <div className="text-[11px] text-[#8A8175] mt-0.5">taux moyen {summary.average_rate}%</div>
            </div>
            <div className="bg-white border border-[#E8E2D6] rounded-2xl p-4">
              <div className="text-[10px] uppercase tracking-[.14em] font-bold text-[#8A8175] mb-1.5">Payée par le vendeur</div>
              <div className="text-[18px] font-bold text-[#1F6B43] tabular-nums">{fmtFDJ(summary.paid_total)}</div>
              <div className="text-[11px] text-[#8A8175] mt-0.5">commissions encaissées</div>
            </div>
            <div className={`rounded-2xl p-4 border ${summary.remaining_total > 0.01 ? 'bg-[#FFFBF2] border-[#EAD7AE]' : 'bg-white border-[#E8E2D6]'}`}>
              <div className="text-[10px] uppercase tracking-[.14em] font-bold text-[#8A8175] mb-1.5">Reste dû par le vendeur</div>
              <div className={`text-[18px] font-bold tabular-nums ${summary.remaining_total > 0.01 ? 'text-[#9A5B13]' : 'text-[#1F6B43]'}`}>
                {fmtFDJ(summary.remaining_total)}
              </div>
              <div className="text-[11px] text-[#8A8175] mt-0.5">somme que le vendeur doit</div>
            </div>
            <div className="bg-white border border-[#E8E2D6] rounded-2xl p-4">
              <div className="text-[10px] uppercase tracking-[.14em] font-bold text-[#8A8175] mb-1.5">Preuves en attente</div>
              <div className="text-[22px] font-bold text-[#8C6A2E] tabular-nums">{summary.pending_proofs_count}</div>
              <div className="text-[11px] text-[#8A8175] mt-0.5">à vérifier</div>
            </div>
          </div>
        )}

        <div className="bg-white border border-[#E8E2D6] rounded-2xl p-4 mb-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#8A8175] mb-1.5">Produit</label>
              <input
                value={productFilter}
                onChange={(e) => setProductFilter(e.target.value)}
                placeholder="Rechercher un produit…"
                className="w-full h-10 px-3 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px] outline-none focus:border-[#C9A96E]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#8A8175] mb-1.5">Commande</label>
              <input
                value={orderFilter}
                onChange={(e) => setOrderFilter(e.target.value)}
                placeholder="N° commande…"
                className="w-full h-10 px-3 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px] outline-none focus:border-[#C9A96E]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#8A8175] mb-1.5">Du</label>
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px] outline-none focus:border-[#C9A96E]" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#8A8175] mb-1.5">Au</label>
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px] outline-none focus:border-[#C9A96E]" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#8A8175] mb-1.5">Vérification</label>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px] outline-none focus:border-[#C9A96E]">
                <option value="">Tous les statuts</option>
                <option value="non_envoyee">Non envoyée</option>
                <option value="preuve_recue">Preuve reçue</option>
                <option value="payee">Payée</option>
                <option value="partiellement_payee">Partiellement payée</option>
                <option value="refusee">Refusée</option>
              </select>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-3 pt-3 border-t border-[#F0ECE3]">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={unpaidOnly} onChange={(e) => setUnpaidOnly(e.target.checked)} className="w-4 h-4 accent-[#B08D57]" />
              <span className="text-[12px] font-semibold text-[#3A342C]">Commissions non payées uniquement</span>
            </label>
            <button
              onClick={() => {
                setProductFilter('')
                setOrderFilter('')
                setDateFrom('')
                setDateTo('')
                setStatusFilter('')
                setUnpaidOnly(false)
                void loadLedger(selectedSellerId)
              }}
              className="text-[12px] font-semibold text-[#8A8175] hover:text-[#1B2B22]"
            >
              Réinitialiser les filtres
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#E8E2D6] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(27,43,34,0.04)] mb-8">
          <div className="px-5 py-4 border-b border-[#F0ECE3] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-[#1B2B22]">Registre des ventes & commissions</h2>
              <p className="text-[12px] text-[#8A8175]">Une ligne par produit vendu avec sa commission individuelle.</p>
            </div>
            <div className="text-[12px] font-semibold text-[#6F6A61]">{filteredRows.length} ligne{filteredRows.length !== 1 ? 's' : ''}</div>
          </div>

          {error && (
            <div className="m-5 p-4 rounded-xl border border-[#EFC7C7] bg-[#FCEEEE] text-[#A33A3A] text-[13px] font-medium">{error}</div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1180px] text-left border-collapse">
              <thead>
                <tr className="bg-[#FAF8F3] border-b border-[#EDE8DD] text-[10px] uppercase tracking-[.12em] text-[#7C7468]">
                  <th className="py-3.5 px-4 font-bold">Date vente</th>
                  <th className="py-3.5 px-4 font-bold">Boutique & Produit</th>
                  <th className="py-3.5 px-4 font-bold">Référence</th>
                  <th className="py-3.5 px-3 font-bold text-right">Qté</th>
                  <th className="py-3.5 px-4 font-bold text-right">Prix unitaire</th>
                  <th className="py-3.5 px-4 font-bold text-right">Total vente</th>
                  <th className="py-3.5 px-3 font-bold text-right">Taux</th>
                  <th className="py-3.5 px-4 font-bold text-right">Commission due</th>
                  <th className="py-3.5 px-4 font-bold">Preuve envoyée par le vendeur</th>
                  <th className="py-3.5 px-4 font-bold">Justificatif</th>
                  <th className="py-3.5 px-4 font-bold">Vérification</th>
                  <th className="py-3.5 px-4 font-bold text-right">Reste à payer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EEE6]">
                {loading ? (
                  <tr><td colSpan={12} className="py-14 text-center text-[13px] text-[#8A8175]">Chargement du registre…</td></tr>
                ) : pagedRows.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-14 text-center">
                      <div className="text-[15px] font-semibold text-[#1B2B22] mb-1">Aucune vente trouvée</div>
                      <div className="text-[12px] text-[#8A8175]">Sélectionnez une autre boutique ou modifiez les filtres.</div>
                    </td>
                  </tr>
                ) : (
                  pagedRows.map((r) => (
                    <tr key={`${r.order_item_id}-${r.id}`} className="hover:bg-[#FCFBF7] transition-colors">
                      <td className="py-3.5 px-4 text-[12px] text-[#3A342C] whitespace-nowrap">{r.date_sale_display || '—'}</td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3 min-w-[260px]">
                          {r.product_image ? (
                            <img src={r.product_image} alt={r.product_name} className="w-11 h-11 rounded-lg object-cover border border-[#E8E2D6] bg-[#F7F4EE] shrink-0" />
                          ) : (
                            <div className="w-11 h-11 rounded-lg bg-[#F3F0E8] border border-[#E8E2D6] flex items-center justify-center text-[10px] text-[#8A8175] shrink-0">IMG</div>
                          )}
                          <div className="min-w-0">
                            <div className="text-[12px] text-[#8A8175] truncate">{r.commercial_name}</div>
                            <div className="text-[13px] font-semibold text-[#1B2B22] leading-snug line-clamp-2">{r.product_name}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex px-2 py-1 rounded-md bg-[#F6F2E8] border border-[#E8DFCC] text-[11px] font-mono font-semibold text-[#6E5626]">{r.order_number}</span>
                      </td>
                      <td className="py-3.5 px-3 text-right text-[13px] font-semibold text-[#1B2B22] tabular-nums">{r.quantity}</td>
                      <td className="py-3.5 px-4 text-right text-[12px] text-[#4B463E] tabular-nums whitespace-nowrap">{fmtFDJ(r.unit_price)}</td>
                      <td className="py-3.5 px-4 text-right text-[13px] font-semibold text-[#1B2B22] tabular-nums whitespace-nowrap">{fmtFDJ(r.line_total)}</td>
                      <td className="py-3.5 px-3 text-right text-[12px] text-[#6F6A61] tabular-nums whitespace-nowrap">{r.commission_rate}%</td>
                      <td className="py-3.5 px-4 text-right text-[13px] font-bold text-[#9A752F] tabular-nums whitespace-nowrap">{fmtFDJ(r.commission_amount)}</td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {r.proof_sent ? (
                          <div>
                            <span className="inline-flex px-2 py-0.5 rounded-full bg-[#FBF4E4] text-[#8C6A2E] border border-[#EAD7AE] text-[11px] font-bold">Oui</span>
                            <div className="text-[10px] text-[#8A8175] mt-1">{r.proof_sent_at_display || '—'}</div>
                          </div>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 rounded-full bg-[#F3F1EC] text-[#6E675F] border border-[#E2DDD3] text-[11px] font-semibold">Non</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {r.proof ? (
                          <button onClick={() => void openProof(r.proof as Proof)} className="px-3 py-1.5 rounded-lg border border-[#D9C59A] bg-[#FFFBF2] text-[11px] font-bold text-[#8C6A2E] hover:bg-[#FBF4E4] transition">
                            Voir la preuve
                          </button>
                        ) : (
                          <span className="text-[12px] text-[#B5AEA4]">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap"><StatusBadge status={r.status} /></td>
                      <td className="py-3.5 px-4 text-right text-[13px] font-bold tabular-nums whitespace-nowrap">
                        <span className={r.remaining_amount > 0.01 ? 'text-[#A33A3A]' : 'text-[#1F6B43]'}>{fmtFDJ(r.remaining_amount)}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {filteredRows.length > perPage && (
            <div className="px-5 py-3.5 border-t border-[#F0ECE3] flex items-center justify-between gap-3">
              <div className="text-[12px] text-[#8A8175]">Page {currentPage} sur {totalPages}</div>
              <div className="flex items-center gap-2">
                <button disabled={currentPage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-3 py-1.5 rounded-lg border border-[#DDD6C8] text-[12px] font-semibold text-[#3A342C] disabled:opacity-40">Précédent</button>
                <button disabled={currentPage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="px-3 py-1.5 rounded-lg border border-[#DDD6C8] text-[12px] font-semibold text-[#3A342C] disabled:opacity-40">Suivant</button>
              </div>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E8E2D6] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(27,43,34,0.04)]">
          <div className="px-5 py-4 border-b border-[#F0ECE3]">
            <h2 className="text-[15px] font-semibold text-[#1B2B22]">Historique des preuves & paiements</h2>
            <p className="text-[12px] text-[#8A8175]">Toutes les preuves restent archivées, même après validation ou refus.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left border-collapse">
              <thead>
                <tr className="bg-[#FAF8F3] border-b border-[#EDE8DD] text-[10px] uppercase tracking-[.12em] text-[#7C7468]">
                  <th className="py-3 px-4 font-bold">Date d’envoi</th>
                  <th className="py-3 px-4 font-bold">Boutique</th>
                  <th className="py-3 px-4 font-bold text-right">Montant déclaré</th>
                  <th className="py-3 px-4 font-bold">Ventes couvertes</th>
                  <th className="py-3 px-4 font-bold">Justificatif</th>
                  <th className="py-3 px-4 font-bold">Décision</th>
                  <th className="py-3 px-4 font-bold">Date décision</th>
                  <th className="py-3 px-4 font-bold">Motif refus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EEE6]">
                {history.length === 0 ? (
                  <tr><td colSpan={8} className="py-10 text-center text-[13px] text-[#8A8175]">Aucune preuve enregistrée pour cette boutique.</td></tr>
                ) : (
                  history.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FCFBF7]">
                      <td className="py-3 px-4 text-[12px] text-[#3A342C] whitespace-nowrap">{p.created_at ? new Date(p.created_at).toLocaleDateString('fr-FR') : '—'}</td>
                      <td className="py-3 px-4 text-[12px] font-semibold text-[#1B2B22]">{p.commercial_name}</td>
                      <td className="py-3 px-4 text-right text-[13px] font-bold text-[#9A752F] tabular-nums whitespace-nowrap">{fmtFDJ(p.amount_declared)}</td>
                      <td className="py-3 px-4 text-[11px] text-[#5F5A52]">
                        {p.allocations.length === 0 ? '—' : p.allocations.slice(0, 3).map((a) => `${a.order_number || 'CMD'} · ${a.product_name || 'Produit'}`).join(', ') + (p.allocations.length > 3 ? ` +${p.allocations.length - 3}` : '')}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {p.has_file ? (
                          <button onClick={() => void openProof(p)} className="px-2.5 py-1 rounded-md border border-[#D9C59A] bg-[#FFFBF2] text-[11px] font-bold text-[#8C6A2E]">Voir</button>
                        ) : (
                          <span className="text-[12px] text-[#B5AEA4]">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap"><StatusBadge status={p.status} /></td>
                      <td className="py-3 px-4 text-[12px] text-[#5F5A52] whitespace-nowrap">{p.reviewed_at ? new Date(p.reviewed_at).toLocaleDateString('fr-FR') : '—'}</td>
                      <td className="py-3 px-4 text-[12px] text-[#A33A3A] max-w-[220px]">{p.rejection_reason || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {proofModal && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8E2D6] shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto">
            <div className="px-6 py-5 border-b border-[#F0ECE3] flex items-start justify-between gap-4">
              <div>
                <div className="text-[10px] uppercase tracking-[.18em] font-bold text-[#B08D57] mb-1">Vérification de preuve #{proofModal.id}</div>
                <h3 className="text-[20px] font-semibold text-[#1B2B22]">{proofModal.commercial_name}</h3>
                <div className="text-[12px] text-[#77716B]">{proofModal.manager_name} · {proofModal.created_at ? new Date(proofModal.created_at).toLocaleString('fr-FR') : '—'}</div>
              </div>
              <button onClick={closeProof} className="w-9 h-9 rounded-xl border border-[#E8E2D6] text-[#6F6A61] hover:bg-[#FAF8F3] text-lg leading-none">×</button>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[.14em] text-[#8A8175] mb-2">Justificatif</div>
                <div className="rounded-xl border border-[#E8E2D6] bg-[#FAF8F3] min-h-[260px] flex items-center justify-center overflow-hidden">
                  {proofLoading ? (
                    <div className="text-[13px] text-[#8A8175]">Chargement…</div>
                  ) : proofBlobUrl ? (
                    proofBlobUrl.match(/image/i) ? (
                      <img src={proofBlobUrl} alt="Preuve" className="max-h-[420px] w-full object-contain" />
                    ) : (
                      <div className="p-6 text-center">
                        <div className="text-[13px] font-semibold text-[#1B2B22] mb-3">Document joint</div>
                        <a href={proofBlobUrl} target="_blank" rel="noreferrer" className="px-4 py-2 rounded-xl bg-[#1B2B22] text-white text-[12px] font-semibold">Ouvrir le document</a>
                      </div>
                    )
                  ) : (
                    <div className="text-[13px] text-[#8A8175]">Aucun aperçu disponible</div>
                  )}
                </div>
              </div>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#FAF8F3] border border-[#EDE8DD] p-3.5">
                    <div className="text-[10px] uppercase tracking-[.12em] font-bold text-[#8A8175] mb-1">Montant déclaré</div>
                    <div className="text-[18px] font-bold text-[#9A752F] tabular-nums">{fmtFDJ(proofModal.amount_declared)}</div>
                  </div>
                  <div className="rounded-xl bg-[#FAF8F3] border border-[#EDE8DD] p-3.5">
                    <div className="text-[10px] uppercase tracking-[.12em] font-bold text-[#8A8175] mb-1">Statut</div>
                    <StatusBadge status={proofModal.status} />
                  </div>
                </div>
                <div className="rounded-xl border border-[#EDE8DD] p-4 space-y-2.5 text-[13px]">
                  <div className="flex justify-between gap-3"><span className="text-[#8A8175]">Méthode</span><span className="font-semibold text-[#1B2B22] text-right">{proofModal.payment_method || '—'}</span></div>
                  <div className="flex justify-between gap-3"><span className="text-[#8A8175]">Référence</span><span className="font-mono text-[12px] text-[#1B2B22] text-right">{proofModal.transaction_reference || '—'}</span></div>
                  {proofModal.note && (
                    <div className="pt-2 border-t border-[#F2EEE6] text-[12px] text-[#5F5A52]">
                      <span className="font-semibold text-[#3A342C]">Note : </span>{proofModal.note}
                    </div>
                  )}
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-[.14em] font-bold text-[#8A8175] mb-2">Ventes couvertes</div>
                  <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                    {proofModal.allocations.length === 0 ? (
                      <div className="text-[12px] text-[#8A8175]">Aucune allocation détaillée.</div>
                    ) : (
                      proofModal.allocations.map((a) => (
                        <div key={a.id} className="flex items-center justify-between gap-2 text-[12px] bg-[#FAF8F3] border border-[#EDE8DD] rounded-lg px-3 py-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-[#1B2B22] truncate">{a.product_name || 'Produit'}</div>
                            <div className="text-[10px] text-[#8A8175] font-mono">{a.order_number}</div>
                          </div>
                          <div className="font-bold text-[#9A752F] whitespace-nowrap tabular-nums">{fmtFDJ(a.allocated_amount)}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
                {proofModal.status === 'refusee' && proofModal.rejection_reason && (
                  <div className="rounded-xl border border-[#EFC7C7] bg-[#FCEEEE] p-3.5 text-[12px] text-[#A33A3A]">
                    <div className="font-bold mb-1">Motif du refus</div>{proofModal.rejection_reason}
                  </div>
                )}
              </div>
            </div>
            <div className="px-6 py-4 border-t border-[#F0ECE3] bg-[#FCFBF8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {proofModal.status === 'preuve_recue' ? (
                refuseMode ? (
                  <div className="flex-1 space-y-3">
                    <textarea value={refuseReason} onChange={(e) => setRefuseReason(e.target.value)} rows={2} placeholder="Motif obligatoire du refus…" className="w-full rounded-xl border border-[#E5B8B8] bg-white px-3 py-2 text-[13px] outline-none focus:border-[#C55252]" />
                    <div className="flex items-center gap-2">
                      <button disabled={actionLoading} onClick={() => void refuseProof()} className="px-4 py-2 rounded-xl bg-[#A33A3A] text-white text-[12px] font-bold disabled:opacity-50">Confirmer le refus</button>
                      <button onClick={() => setRefuseMode(false)} className="px-4 py-2 rounded-xl border border-[#DDD6C8] text-[12px] font-semibold text-[#3A342C]">Annuler</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="text-[12px] text-[#6F6A61]">Le vendeur a envoyé cette preuve : à vous de vérifier et valider ou refuser.</div>
                    <div className="flex items-center gap-2.5">
                      <button onClick={() => setRefuseMode(true)} className="px-4 py-2.5 rounded-xl border border-[#E5B8B8] text-[#A33A3A] bg-white text-[12px] font-bold hover:bg-[#FCEEEE]">Refuser le paiement</button>
                      <button disabled={actionLoading} onClick={() => void acceptProof()} className="px-4 py-2.5 rounded-xl bg-[#1F6B43] text-white text-[12px] font-bold hover:bg-[#185436] disabled:opacity-50">Accepter le paiement</button>
                    </div>
                  </>
                )
              ) : (
                <>
                  <div className="text-[12px] text-[#6F6A61]">Décision enregistrée {proofModal.reviewed_at ? `le ${new Date(proofModal.reviewed_at).toLocaleString('fr-FR')}` : ''}.</div>
                  <button onClick={closeProof} className="px-4 py-2.5 rounded-xl bg-[#1B2B22] text-white text-[12px] font-bold">Fermer</button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8E2D6] shadow-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto">
            <div className="px-6 py-5 border-b border-[#F0ECE3] flex items-center justify-between">
              <div>
                <div className="text-[10px] uppercase tracking-[.18em] font-bold text-[#B08D57] mb-1">Enregistrement de preuve</div>
                <h3 className="text-[19px] font-semibold text-[#1B2B22]">
                  {payMode === 'single' ? 'Preuve pour un produit' : 'Preuve regroupée (plusieurs produits)'}
                </h3>
              </div>
              <button onClick={() => setCreateOpen(false)} className="w-9 h-9 rounded-xl border border-[#E8E2D6] text-lg">×</button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#F7F4EE] rounded-xl border border-[#EDE8DD]">
                <button
                  type="button"
                  onClick={() => { setPayMode('single'); if (unpaidRows[0]) handleSingleSelect(String(unpaidRows[0].order_item_id)) }}
                  className={`py-2 rounded-lg text-[12px] font-bold transition ${payMode === 'single' ? 'bg-white text-[#1B2B22] shadow-sm border border-[#E8E2D6]' : 'text-[#77716B]'}`}
                >
                  Par produit
                </button>
                <button
                  type="button"
                  onClick={() => { setPayMode('batch'); setCItems(unpaidRows.map((r) => r.order_item_id)); setCAmount(String(unpaidRows.reduce((a, r) => a + r.remaining_amount, 0))) }}
                  className={`py-2 rounded-lg text-[12px] font-bold transition ${payMode === 'batch' ? 'bg-white text-[#1B2B22] shadow-sm border border-[#E8E2D6]' : 'text-[#77716B]'}`}
                >
                  Regroupé (un seul coup)
                </button>
              </div>

              {payMode === 'batch' && (
                <div className="flex flex-wrap gap-1.5">
                  {([
                    { k: 'today', l: "Aujourd'hui" },
                    { k: 'week', l: '7 jours' },
                    { k: 'month', l: 'Ce mois' },
                    { k: 'all', l: 'Tout impayé' },
                  ] as const).map((b) => (
                    <button
                      key={b.k}
                      type="button"
                      onClick={() => selectPeriod(b.k)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] text-[11px] font-bold text-[#6E5626] hover:border-[#C9A96E]"
                    >
                      {b.l}
                    </button>
                  ))}
                </div>
              )}

              {payMode === 'single' ? (
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-[.12em] text-[#8A8175] mb-1.5">Produit à régler</label>
                  <select
                    value={singleItemId}
                    onChange={(e) => handleSingleSelect(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px] outline-none focus:border-[#C9A96E]"
                  >
                    {unpaidRows.length === 0 && <option value="">Aucune commission impayée</option>}
                    {unpaidRows.map((r) => (
                      <option key={r.order_item_id} value={String(r.order_item_id)}>
                        {r.product_name} · {r.order_number} — reste {fmtFDJ(r.remaining_amount)}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[11px] font-bold uppercase tracking-[.12em] text-[#8A8175]">
                      Produits couverts ({cItems.length})
                    </label>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => { setCItems(unpaidRows.map((r) => r.order_item_id)); setCAmount(String(unpaidRows.reduce((a, r) => a + r.remaining_amount, 0))) }} className="text-[11px] font-bold text-[#8C6A2E] hover:underline">Tout sélectionner</button>
                      <button type="button" onClick={() => { setCItems([]); setCAmount('0') }} className="text-[11px] font-bold text-[#8A8175] hover:underline">Vider</button>
                    </div>
                  </div>
                  <div className="max-h-[150px] overflow-y-auto border border-[#EDE8DD] rounded-xl divide-y divide-[#F2EEE6]">
                    {unpaidRows.length === 0 ? (
                      <div className="p-3 text-[12px] text-[#8A8175]">Aucune commission impayée.</div>
                    ) : (
                      unpaidRows.map((r) => (
                        <label key={r.order_item_id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-[12px] cursor-pointer hover:bg-[#FAF8F3]">
                          <span className="flex items-center gap-2 min-w-0">
                            <input type="checkbox" checked={cItems.includes(r.order_item_id)} onChange={() => toggleItem(r.order_item_id)} className="accent-[#B08D57]" />
                            <span className="truncate font-medium text-[#1B2B22]">{r.product_name}</span>
                            <span className="text-[#8A8175] font-mono text-[10px]">{r.order_number}</span>
                          </span>
                          <span className="font-bold text-[#9A752F] tabular-nums whitespace-nowrap">{fmtFDJ(r.remaining_amount)}</span>
                        </label>
                      ))
                    )}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[.12em] text-[#8A8175] mb-1.5">Montant versé (FDJ)</label>
                <input
                  type="number"
                  value={cAmount}
                  onChange={(e) => setCAmount(e.target.value)}
                  placeholder="Ex: 1500"
                  className="w-full h-10 px-3 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px] outline-none focus:border-[#C9A96E]"
                />
                <p className="text-[11px] text-[#8A8175] mt-1">
                  Le montant est réparti automatiquement sur les commissions des ventes sélectionnées, sans dépasser le reste dû.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-[.12em] text-[#8A8175] mb-1.5">Méthode</label>
                  <input value={cMethod} onChange={(e) => setCMethod(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px] outline-none focus:border-[#C9A96E]" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-[.12em] text-[#8A8175] mb-1.5">Réf. transaction</label>
                  <input value={cRef} onChange={(e) => setCRef(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px] outline-none focus:border-[#C9A96E]" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[.12em] text-[#8A8175] mb-1.5">Note</label>
                <textarea value={cNote} onChange={(e) => setCNote(e.target.value)} rows={2} className="w-full rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] px-3 py-2 text-[13px] outline-none focus:border-[#C9A96E]" />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[.12em] text-[#8A8175] mb-1.5">Justificatif (image ou PDF)</label>
                <input type="file" onChange={handleFileChange} className="block w-full text-[12px] text-[#5F5A52]" />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-[#F0ECE3] bg-[#FCFBF8] flex items-center justify-end gap-2.5">
              <button onClick={() => setCreateOpen(false)} className="px-4 py-2.5 rounded-xl border border-[#DDD6C8] text-[12px] font-semibold text-[#3A342C]">Annuler</button>
              <button disabled={actionLoading} onClick={() => void submitCreateProof()} className="px-4 py-2.5 rounded-xl bg-[#1B2B22] text-white text-[12px] font-bold disabled:opacity-50">
                Enregistrer la preuve reçue
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`fixed bottom-5 right-5 z-[60] px-4 py-3 rounded-xl shadow-lg text-[13px] font-semibold ${toast.type === 'ok' ? 'bg-[#1F6B43] text-white' : 'bg-[#A33A3A] text-white'}`}>
          {toast.msg}
        </div>
      )}
    </div>
  )
}

export const Commissions = AdminCommissionsLedger
export default AdminCommissionsLedger
