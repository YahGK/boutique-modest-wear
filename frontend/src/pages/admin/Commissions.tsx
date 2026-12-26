import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminCommissionsLedger } from './CommissionsLedger'

type Line = {
  id: number
  order_item_id: number | null
  order_number: string
  product_name: string
  size_name: string
  color_name: string
  quantity: number
  unit_price: number
  line_total: number
  commission_rate: number
  commission_amount: number
  line_type: string
  original_date: string | null
}

type Statement = {
  id: number
  seller_id: number
  commercial_name: string
  manager_name: string
  store_name: string
  store_slug: string
  logo: string
  date: string
  items_count: number
  sales_total: number
  commission_total: number
  status: string
  status_display: string
  submitted_at: string | null
  validated_at: string | null
  validated_by: string
  paid_at: string | null
  paid_by: string
  payment_reference: string
  refused_at: string | null
  refused_by: string
  refusal_reason: string
  can_validate: boolean
  can_refuse: boolean
  can_mark_paid: boolean
  has_file?: boolean
  file_url?: string | null
  lines?: Line[]
}

const fmtFDJ = (v: number | string | null | undefined) =>
  `${Math.round(Number(v ?? 0)).toLocaleString('fr-FR')} FDJ`

const STATUS_META: Record<string, { label: string; cls: string }> = {
  envoye: { label: 'Envoyé', cls: 'bg-[#FBF4E4] text-[#8C6A2E] border-[#EAD7AE]' },
  valide: { label: 'Validé', cls: 'bg-[#EBF2FA] text-[#255587] border-[#C5D9EE]' },
  paye: { label: 'Payé', cls: 'bg-[#EAF4EE] text-[#1F6B43] border-[#C5E1D0]' },
  refuse: { label: 'Refusé', cls: 'bg-[#FCEEEE] text-[#A33A3A] border-[#EFC7C7]' },
}

function StatusPill({ status }: { status: string }) {
  const m = STATUS_META[status] || STATUS_META.envoye
  return <span className={`inline-flex px-2.5 py-1 rounded-full border text-[11px] font-semibold whitespace-nowrap ${m.cls}`}>{m.label}</span>
}

export function AdminCommissions() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<'statements' | 'ledger'>('statements')

  const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'all'>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [sellerFilter, setSellerFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)

  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [actionModal, setActionModal] = useState<{ type: 'validate' | 'refuse' | 'mark-paid' | null; stmt: Statement | null }>({ type: null, stmt: null })
  const [reason, setReason] = useState('')
  const [payRef, setPayRef] = useState('')
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null)

  const [proofViewer, setProofViewer] = useState<{
    open: boolean
    id: number
    blobUrl: string
    loading: boolean
    error: string | null
    mime: string
    label: string
  }>({ open: false, id: 0, blobUrl: '', loading: false, error: null, mime: '', label: '' })

  const openProofViewer = async (stmt: Statement) => {
    const label = `${stmt.commercial_name} · ${new Date(stmt.date + 'T00:00:00').toLocaleDateString('fr-FR')}`
    setProofViewer({ open: true, id: stmt.id, blobUrl: '', loading: true, error: null, mime: '', label })
    try {
      const res = await api.get(`/commissions/statements/${stmt.id}/file/`, { responseType: 'blob' })
      const url = URL.createObjectURL(res.data)
      const mime = res.headers?.['content-type'] || res.data?.type || 'application/octet-stream'
      setProofViewer((prev) => ({ ...prev, loading: false, blobUrl: url, mime }))
    } catch (e: any) {
      setProofViewer((prev) => ({ ...prev, loading: false, error: e?.response?.data?.detail || 'Impossible de charger la preuve.' }))
    }
  }

  const closeProofViewer = () => {
    if (proofViewer.blobUrl) URL.revokeObjectURL(proofViewer.blobUrl)
    setProofViewer({ open: false, id: 0, blobUrl: '', loading: false, error: null, mime: '', label: '' })
  }

  const showToast = (type: 'ok' | 'err', msg: string) => {
    setToast({ type, msg })
    setTimeout(() => setToast(null), 3500)
  }

  const listQuery = useQuery({
    queryKey: ['admin-commission-statements', { period, dateFrom, dateTo, sellerFilter, statusFilter, page }],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, page_size: 15, period }
      if (dateFrom) params.date_from = dateFrom
      if (dateTo) params.date_to = dateTo
      if (sellerFilter) params.seller = sellerFilter
      if (statusFilter) params.status = statusFilter
      const res = await api.get('/admin/commissions/statements/', { params })
      return res.data
    },
    enabled: tab === 'statements',
  })

  const detailQuery = useQuery({
    queryKey: ['admin-commission-statement', selectedId],
    queryFn: async () => {
      const res = await api.get(`/admin/commissions/statements/${selectedId}/`)
      return res.data as Statement
    },
    enabled: !!selectedId && tab === 'statements',
  })

  const validateMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.post(`/admin/commissions/statements/${id}/validate/`)
    },
    onSuccess: async () => {
      showToast('ok', 'Récapitulatif validé.')
      setActionModal({ type: null, stmt: null })
      await qc.invalidateQueries({ queryKey: ['admin-commission-statements'] })
      await qc.invalidateQueries({ queryKey: ['admin-commission-statement', selectedId] })
    },
    onError: (e: any) => showToast('err', e?.response?.data?.detail || 'Erreur lors de la validation.'),
  })

  const refuseMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason: string }) => {
      await api.post(`/admin/commissions/statements/${id}/refuse/`, { reason })
    },
    onSuccess: async () => {
      showToast('ok', 'Récapitulatif refusé. Le vendeur peut renvoyer.')
      setActionModal({ type: null, stmt: null })
      setReason('')
      await qc.invalidateQueries({ queryKey: ['admin-commission-statements'] })
      await qc.invalidateQueries({ queryKey: ['admin-commission-statement', selectedId] })
    },
    onError: (e: any) => showToast('err', e?.response?.data?.detail || 'Erreur lors du refus.'),
  })

  const paidMutation = useMutation({
    mutationFn: async ({ id, ref }: { id: number; ref: string }) => {
      await api.post(`/admin/commissions/statements/${id}/mark-paid/`, { payment_reference: ref })
    },
    onSuccess: async () => {
      showToast('ok', 'Récapitulatif marqué comme payé.')
      setActionModal({ type: null, stmt: null })
      setPayRef('')
      await qc.invalidateQueries({ queryKey: ['admin-commission-statements'] })
      await qc.invalidateQueries({ queryKey: ['admin-commission-statement', selectedId] })
    },
    onError: (e: any) => showToast('err', e?.response?.data?.detail || 'Erreur lors du paiement.'),
  })

  const data = listQuery.data
  const results: Statement[] = data?.results || []
  const pagination = data?.pagination || { page: 1, total_pages: 1, total_count: 0 }
  const summary = data?.summary || {
    to_validate: { count: 0, amount: 0 },
    validated_unpaid: { count: 0, amount: 0 },
    paid_period: { count: 0, amount: 0 },
  }
  const sellers: { seller_id: number; commercial_name: string; manager_name: string }[] = data?.sellers || []

  return (
    <div className="min-h-screen bg-[#FAF9F5] pb-16">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
          <div>
            <div className="text-[10px] font-bold tracking-[.24em] uppercase text-[#B08D57] mb-2">Finance · Commissions</div>
            <h1 className="text-[28px] sm:text-[34px] font-semibold text-[#1B2B22] tracking-tight">Récapitulatifs quotidiens & commissions</h1>
            <p className="text-[13px] text-[#6F6A61] mt-1 max-w-2xl">
              Contrôlez les récapitulatifs envoyés par les vendeurs, validez-les, refusez-les avec motif ou marquez-les comme payés.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 mb-6 border-b border-[#E8E2D6]">
          <button
            onClick={() => setTab('statements')}
            className={`px-4 py-3 text-[13px] font-bold border-b-2 transition -mb-px ${tab === 'statements' ? 'border-[#C9A96E] text-[#1B2B22]' : 'border-transparent text-[#8A8175] hover:text-[#1B2B22]'}`}
          >
            Récapitulatifs quotidiens
          </button>
          <button
            onClick={() => setTab('ledger')}
            className={`px-4 py-3 text-[13px] font-bold border-b-2 transition -mb-px ${tab === 'ledger' ? 'border-[#C9A96E] text-[#1B2B22]' : 'border-transparent text-[#8A8175] hover:text-[#1B2B22]'}`}
          >
            Registre par vente & Preuves
          </button>
        </div>

        {tab === 'statements' ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div className="bg-[#FFFBF2] border border-[#EAD7AE] rounded-2xl p-5">
                <div className="text-[10px] uppercase tracking-[.14em] font-bold text-[#8A8175] mb-1.5">À valider</div>
                <div className="text-[24px] font-bold text-[#9A752F] tabular-nums leading-none">{fmtFDJ(summary.to_validate.amount)}</div>
                <div className="text-[11px] text-[#8A8175] mt-2">{summary.to_validate.count} récapitulatif(s) envoyé(s)</div>
              </div>
              <div className="bg-[#F4F7FB] border border-[#C5D9EE] rounded-2xl p-5">
                <div className="text-[10px] uppercase tracking-[.14em] font-bold text-[#8A8175] mb-1.5">Validé non payé</div>
                <div className="text-[24px] font-bold text-[#255587] tabular-nums leading-none">{fmtFDJ(summary.validated_unpaid.amount)}</div>
                <div className="text-[11px] text-[#8A8175] mt-2">{summary.validated_unpaid.count} récapitulatif(s)</div>
              </div>
              <div className="bg-[#EAF4EE] border border-[#C5E1D0] rounded-2xl p-5">
                <div className="text-[10px] uppercase tracking-[.14em] font-bold text-[#8A8175] mb-1.5">Payé sur la période</div>
                <div className="text-[24px] font-bold text-[#1F6B43] tabular-nums leading-none">{fmtFDJ(summary.paid_period.amount)}</div>
                <div className="text-[11px] text-[#8A8175] mt-2">{summary.paid_period.count} récapitulatif(s)</div>
              </div>
            </div>

            <div className="bg-white border border-[#E8E2D6] rounded-2xl p-4 mb-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#8A8175] mb-1.5">Période</label>
                  <select value={period} onChange={(e) => { setPeriod(e.target.value as any); setPage(1) }} className="w-full h-10 px-3 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px]">
                    <option value="all">Tout</option>
                    <option value="today">Aujourd’hui</option>
                    <option value="week">7 derniers jours</option>
                    <option value="month">Ce mois</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#8A8175] mb-1.5">Du</label>
                  <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1) }} className="w-full h-10 px-3 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px]" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#8A8175] mb-1.5">Au</label>
                  <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1) }} className="w-full h-10 px-3 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px]" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#8A8175] mb-1.5">Vendeur</label>
                  <select value={sellerFilter} onChange={(e) => { setSellerFilter(e.target.value); setPage(1) }} className="w-full h-10 px-3 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px]">
                    <option value="">Tous les vendeurs</option>
                    {sellers.map((s) => (
                      <option key={s.seller_id} value={String(s.seller_id)}>{s.commercial_name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#8A8175] mb-1.5">Statut</label>
                  <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }} className="w-full h-10 px-3 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px]">
                    <option value="">Tous les statuts</option>
                    <option value="envoye">Envoyé</option>
                    <option value="valide">Validé</option>
                    <option value="paye">Payé</option>
                    <option value="refuse">Refusé</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E8E2D6] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(27,43,34,0.04)]">
              {listQuery.isLoading ? (
                <div className="p-12 text-center text-[13px] text-[#8A8175]">Chargement des récapitulatifs…</div>
              ) : listQuery.isError ? (
                <div className="p-6 text-[13px] text-[#A33A3A]">Erreur de chargement.</div>
              ) : results.length === 0 ? (
                <div className="p-12 text-center">
                  <div className="text-[15px] font-semibold text-[#1B2B22] mb-1">Aucun récapitulatif trouvé</div>
                  <div className="text-[12px] text-[#8A8175]">Modifiez les filtres ou attendez les envois des vendeurs.</div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1000px] text-left border-collapse">
                    <thead>
                      <tr className="bg-[#FAF8F3] border-b border-[#EDE8DD] text-[10px] uppercase tracking-[.12em] text-[#7C7468]">
                        <th className="py-3.5 px-4 font-bold">Vendeur</th>
                        <th className="py-3.5 px-4 font-bold">Boutique</th>
                        <th className="py-3.5 px-4 font-bold">Date</th>
                        <th className="py-3.5 px-3 font-bold text-right">Articles</th>
                        <th className="py-3.5 px-4 font-bold text-right">Commission</th>
                        <th className="py-3.5 px-4 font-bold">Envoyé le</th>
                        <th className="py-3.5 px-4 font-bold">Statut</th>
                        <th className="py-3.5 px-4 font-bold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2EEE6]">
                      {results.map((s) => (
                        <tr key={s.id} className="hover:bg-[#FCFBF7]">
                          <td className="py-3.5 px-4 text-[13px] font-semibold text-[#1B2B22]">{s.commercial_name}</td>
                          <td className="py-3.5 px-4 text-[12px] text-[#5F5A52]">{s.store_name}</td>
                          <td className="py-3.5 px-4 text-[12px] whitespace-nowrap">{new Date(s.date + 'T00:00:00').toLocaleDateString('fr-FR')}</td>
                          <td className="py-3.5 px-3 text-right text-[13px] tabular-nums">{s.items_count}</td>
                          <td className="py-3.5 px-4 text-right text-[13px] font-bold text-[#9A752F] tabular-nums whitespace-nowrap">{fmtFDJ(s.commission_total)}</td>
                          <td className="py-3.5 px-4 text-[12px] text-[#5F5A52] whitespace-nowrap">{s.submitted_at ? new Date(s.submitted_at).toLocaleDateString('fr-FR') : '—'}</td>
                          <td className="py-3.5 px-4"><StatusPill status={s.status} /></td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button onClick={() => setSelectedId(s.id)} className="px-3 py-1.5 rounded-lg border border-[#D9C59A] bg-[#FFFBF2] text-[11px] font-bold text-[#8C6A2E] hover:bg-[#FBF4E4]">
                              Détail
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {pagination.total_pages > 1 && (
                <div className="px-5 py-3.5 border-t border-[#F0ECE3] flex items-center justify-between gap-3">
                  <div className="text-[12px] text-[#8A8175]">Page {pagination.page} sur {pagination.total_pages}</div>
                  <div className="flex gap-2">
                    <button disabled={pagination.page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-3 py-1.5 rounded-lg border border-[#DDD6C8] text-[12px] font-semibold disabled:opacity-40">Précédent</button>
                    <button disabled={pagination.page >= pagination.total_pages} onClick={() => setPage((p) => Math.min(pagination.total_pages, p + 1))} className="px-3 py-1.5 rounded-lg border border-[#DDD6C8] text-[12px] font-semibold disabled:opacity-40">Suivant</button>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <AdminCommissionsLedger />
        )}
      </div>

      {selectedId && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8E2D6] shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto">
            <div className="px-6 py-5 border-b border-[#F0ECE3] flex items-start justify-between gap-4">
              <div>
                <div className="text-[10px] uppercase tracking-[.18em] font-bold text-[#B08D57] mb-1">Détail du récapitulatif #{selectedId}</div>
                {detailQuery.data ? (
                  <>
                    <h3 className="text-[20px] font-semibold text-[#1B2B22]">{detailQuery.data.commercial_name}</h3>
                    <div className="text-[12px] text-[#77716B]">
                      {detailQuery.data.manager_name} · {detailQuery.data.store_name} · {new Date(detailQuery.data.date + 'T00:00:00').toLocaleDateString('fr-FR')}
                    </div>
                  </>
                ) : (
                  <div className="text-[13px] text-[#8A8175]">Chargement…</div>
                )}
              </div>
              <button onClick={() => setSelectedId(null)} className="w-9 h-9 rounded-xl border border-[#E8E2D6] text-[#6F6A61] hover:bg-[#FAF8F3] text-lg leading-none">×</button>
            </div>

            {detailQuery.data && (
              <div className="p-6 space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-[#FAF8F3] border border-[#EDE8DD] p-3.5">
                    <div className="text-[10px] uppercase tracking-[.12em] font-bold text-[#8A8175] mb-1">Articles</div>
                    <div className="text-[20px] font-bold text-[#1B2B22] tabular-nums">{detailQuery.data.items_count}</div>
                  </div>
                  <div className="rounded-xl bg-[#FAF8F3] border border-[#EDE8DD] p-3.5">
                    <div className="text-[10px] uppercase tracking-[.12em] font-bold text-[#8A8175] mb-1">Total ventes</div>
                    <div className="text-[18px] font-bold text-[#1B2B22] tabular-nums">{fmtFDJ(detailQuery.data.sales_total)}</div>
                  </div>
                  <div className="rounded-xl bg-[#FFFBF2] border border-[#EAD7AE] p-3.5">
                    <div className="text-[10px] uppercase tracking-[.12em] font-bold text-[#8A8175] mb-1">Commission</div>
                    <div className="text-[18px] font-bold text-[#9A752F] tabular-nums">{fmtFDJ(detailQuery.data.commission_total)}</div>
                  </div>
                  <div className="rounded-xl bg-[#FAF8F3] border border-[#EDE8DD] p-3.5">
                    <div className="text-[10px] uppercase tracking-[.12em] font-bold text-[#8A8175] mb-1">Statut</div>
                    <StatusPill status={detailQuery.data.status} />
                  </div>
                </div>

                {detailQuery.data.has_file && (
                  <div className="rounded-xl border border-[#EDE8DD] bg-[#FAF8F3] p-4">
                    <div className="text-[11px] font-bold uppercase tracking-[.14em] text-[#8A8175] mb-2">Preuve de paiement envoyée</div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void openProofViewer(detailQuery.data as Statement)}
                        className="px-3 py-2 rounded-lg bg-[#1B2B22] text-white text-[12px] font-bold hover:bg-[#243B2F]"
                      >
                        Voir la preuve
                      </button>
                      <span className="text-[11px] text-[#8A8175]">Aperçu sécurisé dans la plateforme.</span>
                    </div>
                  </div>
                )}

                {detailQuery.data.refusal_reason && (
                  <div className="rounded-xl border border-[#EFC7C7] bg-[#FCEEEE] p-3.5 text-[12px] text-[#A33A3A]">
                    <div className="font-bold mb-1">Motif du refus</div>
                    {detailQuery.data.refusal_reason}
                  </div>
                )}

                <div className="overflow-x-auto border border-[#EDE8DD] rounded-xl">
                  <table className="w-full min-w-[760px] text-left border-collapse">
                    <thead>
                      <tr className="bg-[#FAF8F3] border-b border-[#EDE8DD] text-[10px] uppercase tracking-[.12em] text-[#7C7468]">
                        <th className="py-2.5 px-3 font-bold">N° commande</th>
                        <th className="py-2.5 px-3 font-bold">Produit</th>
                        <th className="py-2.5 px-3 font-bold">Taille / Couleur</th>
                        <th className="py-2.5 px-3 font-bold text-right">Qté</th>
                        <th className="py-2.5 px-3 font-bold text-right">Montant</th>
                        <th className="py-2.5 px-3 font-bold text-right">Taux</th>
                        <th className="py-2.5 px-3 font-bold text-right">Commission</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2EEE6]">
                      {(detailQuery.data.lines || []).map((l) => (
                        <tr key={l.id}>
                          <td className="py-2.5 px-3 text-[11px] font-mono text-[#6E5626]">
                            {l.order_number}
                            {l.line_type !== 'vente' && (
                              <span className="ml-1 text-[10px] font-bold text-[#8A8175]">
                                ({l.line_type === 'report' ? 'Report' : 'Ajust.'})
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-[12px] font-semibold text-[#1B2B22]">{l.product_name}</td>
                          <td className="py-2.5 px-3 text-[11px] text-[#5F5A52]">{[l.size_name, l.color_name].filter(Boolean).join(' / ') || '—'}</td>
                          <td className="py-2.5 px-3 text-right text-[12px] tabular-nums">{l.quantity}</td>
                          <td className="py-2.5 px-3 text-right text-[12px] tabular-nums whitespace-nowrap">{fmtFDJ(l.line_total)}</td>
                          <td className="py-2.5 px-3 text-right text-[11px] text-[#6F6A61] whitespace-nowrap">{l.commission_rate}%</td>
                          <td className={`py-2.5 px-3 text-right text-[12px] font-bold tabular-nums whitespace-nowrap ${l.commission_amount < 0 ? 'text-[#A33A3A]' : 'text-[#9A752F]'}`}>
                            {fmtFDJ(l.commission_amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="text-[12px] text-[#77716B] space-y-1">
                  <div>Envoyé le : {detailQuery.data.submitted_at ? new Date(detailQuery.data.submitted_at).toLocaleString('fr-FR') : '—'}</div>
                  {detailQuery.data.validated_at && (
                    <div>Validé le : {new Date(detailQuery.data.validated_at).toLocaleString('fr-FR')} {detailQuery.data.validated_by ? `par ${detailQuery.data.validated_by}` : ''}</div>
                  )}
                  {detailQuery.data.paid_at && (
                    <div>Payé le : {new Date(detailQuery.data.paid_at).toLocaleString('fr-FR')} {detailQuery.data.paid_by ? `par ${detailQuery.data.paid_by}` : ''} {detailQuery.data.payment_reference ? `· Réf. ${detailQuery.data.payment_reference}` : ''}</div>
                  )}
                </div>
              </div>
            )}

            {detailQuery.data && (
              <div className="px-6 py-4 border-t border-[#F0ECE3] bg-[#FCFBF8] flex flex-wrap items-center justify-end gap-2.5">
                {detailQuery.data.can_refuse && (
                  <button
                    onClick={() => setActionModal({ type: 'refuse', stmt: detailQuery.data as Statement })}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E5B8B8] text-[#A33A3A] bg-white text-[12px] font-bold hover:bg-[#FCEEEE]"
                  >
                    Refuser
                  </button>
                )}
                {detailQuery.data.can_validate && (
                  <button
                    onClick={() => setActionModal({ type: 'validate', stmt: detailQuery.data as Statement })}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1F6B43] text-white text-[12px] font-bold hover:bg-[#185436]"
                  >
                    Valider
                  </button>
                )}
                {detailQuery.data.can_mark_paid && (
                  <button
                    onClick={() => setActionModal({ type: 'mark-paid', stmt: detailQuery.data as Statement })}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1B2B22] text-white text-[12px] font-bold hover:bg-[#243B2F]"
                  >
                    Marquer comme payé
                  </button>
                )}
                <button onClick={() => setSelectedId(null)} className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DDD6C8] text-[12px] font-semibold text-[#3A342C]">
                  Fermer
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {actionModal.type && actionModal.stmt && (
        <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8E2D6] shadow-2xl w-full max-w-md p-6">
            {actionModal.type === 'validate' && (
              <>
                <h3 className="text-[18px] font-semibold text-[#1B2B22] mb-2">Valider ce récapitulatif ?</h3>
                <p className="text-[12px] text-[#6F6A61] mb-5">
                  Vendeur : <strong>{actionModal.stmt.commercial_name}</strong> · Date : {new Date(actionModal.stmt.date + 'T00:00:00').toLocaleDateString('fr-FR')} · Commission : {fmtFDJ(actionModal.stmt.commission_total)}.
                </p>
                <div className="flex justify-end gap-2">
                  <button onClick={() => setActionModal({ type: null, stmt: null })} className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DDD6C8] text-[12px] font-semibold">Annuler</button>
                  <button disabled={validateMutation.isPending} onClick={() => validateMutation.mutate(actionModal.stmt!.id)} className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1F6B43] text-white text-[12px] font-bold">Confirmer la validation</button>
                </div>
              </>
            )}
            {actionModal.type === 'refuse' && (
              <>
                <h3 className="text-[18px] font-semibold text-[#1B2B22] mb-2">Refuser le récapitulatif</h3>
                <p className="text-[12px] text-[#6F6A61] mb-3">Le motif est obligatoire. Le vendeur pourra renvoyer sa journée.</p>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  placeholder="Motif du refus…"
                  className="w-full rounded-xl border border-[#E5B8B8] bg-white px-3 py-2 text-[13px] outline-none focus:border-[#C55252] mb-4"
                />
                <div className="flex justify-end gap-2">
                  <button onClick={() => { setActionModal({ type: null, stmt: null }); setReason('') }} className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DDD6C8] text-[12px] font-semibold">Annuler</button>
                  <button
                    disabled={refuseMutation.isPending || !reason.trim()}
                    onClick={() => refuseMutation.mutate({ id: actionModal.stmt!.id, reason: reason.trim() })}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#A33A3A] text-white text-[12px] font-bold disabled:opacity-50"
                  >
                    Confirmer le refus
                  </button>
                </div>
              </>
            )}
            {actionModal.type === 'mark-paid' && (
              <>
                <h3 className="text-[18px] font-semibold text-[#1B2B22] mb-2">Marquer comme payé</h3>
                <p className="text-[12px] text-[#6F6A61] mb-3">Référence de paiement facultative (virement, reçu, etc.).</p>
                <input
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Référence de paiement (optionnel)"
                  className="w-full h-11 px-3 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px] mb-4"
                />
                <div className="flex justify-end gap-2">
                  <button onClick={() => { setActionModal({ type: null, stmt: null }); setPayRef('') }} className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DDD6C8] text-[12px] font-semibold">Annuler</button>
                  <button
                    disabled={paidMutation.isPending}
                    onClick={() => paidMutation.mutate({ id: actionModal.stmt!.id, ref: payRef.trim() })}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1B2B22] text-white text-[12px] font-bold disabled:opacity-50"
                  >
                    Confirmer le paiement
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}


      {proofViewer.open && (
        <div
          className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={closeProofViewer}
        >
          <div
            className="bg-white rounded-2xl border border-[#E8E2D6] shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#F0ECE3] flex items-start justify-between gap-4">
              <div>
                <div className="text-[10px] uppercase tracking-[.18em] font-bold text-[#B08D57] mb-1">Preuve de paiement</div>
                <div className="text-[14px] font-semibold text-[#1B2B22]">{proofViewer.label}</div>
              </div>
              <button
                onClick={closeProofViewer}
                className="w-9 h-9 rounded-xl border border-[#E8E2D6] text-[#6F6A61] hover:bg-[#FAF8F3] text-lg leading-none"
              >
                ×
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-[#FAF8F3] flex items-center justify-center p-6 min-h-[320px]">
              {proofViewer.loading && (
                <div className="text-[13px] text-[#8A8175]">Chargement de la preuve…</div>
              )}
              {proofViewer.error && (
                <div className="text-[13px] text-[#A33A3A] text-center max-w-md">{proofViewer.error}</div>
              )}
              {!proofViewer.loading && !proofViewer.error && proofViewer.blobUrl && (
                proofViewer.mime.startsWith('image/') ? (
                  <img
                    src={proofViewer.blobUrl}
                    alt="Preuve de paiement"
                    className="max-h-[70vh] max-w-full object-contain rounded-lg shadow"
                  />
                ) : (
                  <div className="text-center">
                    <div className="text-[14px] font-semibold text-[#1B2B22] mb-3">Document (PDF ou autre)</div>
                    <a
                      href={proofViewer.blobUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2 rounded-lg bg-[#1B2B22] text-white text-[12px] font-bold inline-block"
                    >
                      Ouvrir dans un nouvel onglet
                    </a>
                  </div>
                )
              )}
            </div>
            <div className="px-6 py-4 border-t border-[#F0ECE3] bg-white flex items-center justify-end gap-2">
              {proofViewer.blobUrl && (
                <a
                  href={proofViewer.blobUrl}
                  download={`preuve-${proofViewer.id}`}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DDD6C8] text-[12px] font-semibold text-[#3A342C] inline-flex items-center"
                >
                  Télécharger
                </a>
              )}
              <button
                onClick={closeProofViewer}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1B2B22] text-white text-[12px] font-bold"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`fixed bottom-5 right-5 z-[70] px-4 py-3 rounded-xl shadow-lg text-[13px] font-semibold ${toast.type === 'ok' ? 'bg-[#1F6B43] text-white' : 'bg-[#A33A3A] text-white'}`}>
          {toast.msg}
        </div>
      )}
    </div>
  )
}

export const Commissions = AdminCommissions
export default AdminCommissions
