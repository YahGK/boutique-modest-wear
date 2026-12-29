import { useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'

type Line = {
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

type Preview = {
  date: string
  is_today: boolean
  can_send: boolean
  items_count: number
  sales_total: number
  commission_total: number
  lines: Line[]
  statements_for_date: Statement[]
}

type Statement = {
  id: number
  date: string
  items_count: number
  sales_total: number
  commission_total: number
  status: string
  status_display: string
  submitted_at: string | null
  validated_at: string | null
  paid_at: string | null
  payment_reference: string
  refusal_reason: string
  has_file: boolean
  file_url: string | null
}

type OverdueDay = {
  date: string
  days_late: number
  items_count: number
  amount_due: number
}

type AdminMessage = {
  title: string
  message: string
  created_at: string | null
}

type OverdueData = {
  overdue_days: OverdueDay[]
  total_due: number
  max_days_late: number
  admin_messages: AdminMessage[]
  suspension_threshold_days: number
}
const fmtFDJ = (v: number | string | null | undefined) =>
  `${Math.round(Number(v ?? 0)).toLocaleString('fr-FR')} FDJ`

const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  envoye: { label: 'Envoyé', cls: 'bg-[#FBF4E4] text-[#8C6A2E] border-[#EAD7AE]' },
  valide: { label: 'Validé', cls: 'bg-[#EBF2FA] text-[#255587] border-[#C5D9EE]' },
  paye: { label: 'Payé', cls: 'bg-[#EAF4EE] text-[#1F6B43] border-[#C5E1D0]' },
  refuse: { label: 'Refusé', cls: 'bg-[#FCEEEE] text-[#A33A3A] border-[#EFC7C7]' },
}

function StatusPill({ status }: { status: string }) {
  const m = STATUS_LABEL[status] || STATUS_LABEL.envoye
  return <span className={`inline-flex px-2.5 py-1 rounded-full border text-[11px] font-semibold ${m.cls}`}>{m.label}</span>
}

function localTodayStr() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function OverdueBanner({ data }: { data: OverdueData | undefined }) {
  if (!data || data.overdue_days.length === 0) return null
  const isCritical = data.max_days_late >= data.suspension_threshold_days
  return (
    <div className={`rounded-2xl border p-4 mb-4 ${isCritical ? 'bg-red-50 border-red-300' : 'bg-amber-50 border-amber-300'}`}>
      <div className="flex items-start gap-3">
        <div className="text-2xl">{isCritical ? '🚨' : '⚠️'}</div>
        <div className="flex-1">
          <div className={`font-semibold text-sm ${isCritical ? 'text-red-800' : 'text-amber-800'}`}>
            {isCritical ? `Retard critique : ${data.max_days_late} jours` : `Retard : ${data.max_days_late} jour${data.max_days_late > 1 ? 's' : ''}`}
          </div>
          <div className={`text-xs mt-1 ${isCritical ? 'text-red-700' : 'text-amber-700'}`}>
            Vous avez {data.overdue_days.length} jour{data.overdue_days.length > 1 ? 's' : ''} de commissions non envoyees (total : {fmtFDJ(data.total_due)}).
            Envoyez-les au plus vite.
          </div>
          {data.admin_messages.length > 0 && (
            <div className={`mt-3 pt-3 border-t ${isCritical ? 'border-red-200' : 'border-amber-200'}`}>
              <div className="text-[10px] uppercase font-bold tracking-wider mb-1.5 opacity-70">
                Messages de l'administration
              </div>
              {data.admin_messages.map((m, i) => (
                <div key={i} className="text-xs italic mt-1">
                  "{m.message}"
                </div>
              ))}
            </div>
          )}
          {isCritical && (
            <div className="text-xs font-semibold mt-2 text-red-700">
              ⚠️ Votre boutique sera suspendue si vous ne regularisez pas sous 48h.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
export function SellerCommissions() {
  const qc = useQueryClient()
  const [selectedDate, setSelectedDate] = useState<string>(localTodayStr())
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const { data: overdueData } = useQuery<OverdueData>({
    queryKey: ['seller-commissions-overdue'],
    queryFn: async () => (await api.get('/seller/commissions/overdue/')).data,
    refetchInterval: 60_000,
  })

  const showToast = (type: 'ok' | 'err', msg: string) => {
    setToast({ type, msg })
    setTimeout(() => setToast(null), 3500)
  }

  const dailyQuery = useQuery({
    queryKey: ['seller-commission-daily', selectedDate],
    queryFn: async () => {
      const res = await api.get('/seller/commissions/daily/', { params: { date: selectedDate } })
      return res.data as Preview
    },
  })

  const historyQuery = useQuery({
    queryKey: ['seller-commission-statements'],
    queryFn: async () => {
      const res = await api.get('/seller/commissions/statements/')
      return (res.data?.results || []) as Statement[]
    },
  })

  const preview = dailyQuery.data
  const lines = preview?.lines || []
  const selectableLines = useMemo(
    () => lines.filter((l) => l.order_item_id != null),
    [lines]
  )

  const selectedLines = useMemo(
    () => selectableLines.filter((l) => selectedIds.includes(l.order_item_id as number)),
    [selectableLines, selectedIds]
  )

  const selectedSummary = useMemo(() => {
    let items = 0
    let sales = 0
    let comm = 0
    for (const l of selectedLines) {
      sales += l.line_total
      comm += l.commission_amount
      if (l.line_type === 'vente' || l.line_type === 'report') {
        items += l.quantity
      }
    }
    return { items, sales, comm }
  }, [selectedLines])

  const toggle = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const selectAll = () => {
    setSelectedIds(selectableLines.map((l) => l.order_item_id as number))
  }

  const clearSelection = () => {
    setSelectedIds([])
  }

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!proofFile) throw new Error('La preuve de paiement est obligatoire.')
      const fd = new FormData()
      fd.append('date', selectedDate)
      fd.append('order_item_ids', JSON.stringify(selectedIds))
      fd.append('proof_file', proofFile)
      await api.post('/seller/commissions/statements/', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    },
    onSuccess: async () => {
      showToast('ok', 'Récapitulatif envoyé à l’administration.')
      setConfirmOpen(false)
      setSelectedIds([])
      setProofFile(null)
      if (fileRef.current) fileRef.current.value = ''
      await qc.invalidateQueries({ queryKey: ['seller-commission-daily'] })
      await qc.invalidateQueries({ queryKey: ['seller-commission-statements'] })
    },
    onError: (e: any) => {
      const msg = e?.response?.data?.detail || e?.message || 'Erreur lors de l’envoi.'
      showToast('err', msg)
    },
  })

  const maxDate = useMemo(() => localTodayStr(), [])
  const history = historyQuery.data || []

  return (
    <div className="p-4 sm:p-6 max-w-[1250px] mx-auto">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div>
                {/* Bannière retard commissions */}
      <OverdueBanner data={overdueData} />
<div className="text-[10px] font-bold tracking-[.22em] uppercase text-[#B08D57] mb-2">Espace vendeur</div>
          <h1 className="text-[26px] sm:text-[30px] font-semibold text-[#1B2B22]">Mes commissions — Récapitulatif quotidien</h1>
          <p className="text-[13px] text-[#6F6A61] mt-1">
            Sélectionnez les produits vendus de la journée, vérifiez le total et la commission, puis envoyez à l’administration.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <label className="text-[11px] font-bold uppercase tracking-[.14em] text-[#77716B]">Date</label>
          <input
            type="date"
            value={selectedDate}
            max={maxDate}
            onChange={(e) => { setSelectedDate(e.target.value); setSelectedIds([]) }}
            className="h-11 px-3.5 rounded-xl border border-[#DDD6C8] bg-white text-[13px] font-medium text-[#1B2B22] outline-none focus:border-[#C9A96E] min-w-[180px]"
          />
        </div>
      </div>

      {dailyQuery.isLoading && (
        <div className="bg-white border border-[#E8E2D6] rounded-2xl p-10 text-center text-[13px] text-[#8A8175] mb-6">
          Chargement du récapitulatif…
        </div>
      )}

      {dailyQuery.isError && (
        <div className="mb-6 p-4 rounded-xl border border-[#EFC7C7] bg-[#FCEEEE] text-[#A33A3A] text-[13px]">
          {(dailyQuery.error as any)?.response?.data?.detail || 'Impossible de charger les ventes de cette date.'}
        </div>
      )}

      {preview && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="bg-white border border-[#E8E2D6] rounded-2xl p-5">
              <div className="text-[10px] uppercase tracking-[.14em] font-bold text-[#8A8175] mb-2">Articles disponibles</div>
              <div className="text-[30px] font-bold text-[#1B2B22] tabular-nums leading-none">{preview.items_count}</div>
              <div className="text-[11px] text-[#8A8175] mt-2">non encore envoyés</div>
            </div>
            <div className="bg-white border border-[#E8E2D6] rounded-2xl p-5">
              <div className="text-[10px] uppercase tracking-[.14em] font-bold text-[#8A8175] mb-2">Total des ventes</div>
              <div className="text-[26px] font-bold text-[#1B2B22] tabular-nums leading-none">{fmtFDJ(preview.sales_total)}</div>
              <div className="text-[11px] text-[#8A8175] mt-2">base brute disponible</div>
            </div>
            <div className="bg-[#FFFBF2] border border-[#EAD7AE] rounded-2xl p-5">
              <div className="text-[10px] uppercase tracking-[.14em] font-bold text-[#8A8175] mb-2">Commission à envoyer</div>
              <div className="text-[26px] font-bold text-[#9A752F] tabular-nums leading-none">{fmtFDJ(preview.commission_total)}</div>
              <div className="text-[11px] text-[#8A8175] mt-2">montant total potentiel</div>
            </div>
          </div>

          {selectedIds.length > 0 && (
            <div className="bg-gradient-to-r from-[#1B2B22] to-[#2A4536] text-white rounded-2xl p-5 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-[0_2px_12px_rgba(27,43,34,0.2)]">
              <div>
                <div className="text-[10px] uppercase tracking-[.18em] font-bold text-[#C9A96E] mb-1.5">Sélection à envoyer</div>
                <div className="text-[28px] font-bold tabular-nums leading-none">{fmtFDJ(selectedSummary.comm)}</div>
                <div className="text-[12px] text-[#A8BDB0] mt-2">
                  {selectedSummary.items} article{selectedSummary.items > 1 ? 's' : ''} · {fmtFDJ(selectedSummary.sales)} de ventes
                </div>
              </div>
              <button
                onClick={() => setConfirmOpen(true)}
                className="min-h-[44px] px-6 py-3.5 rounded-xl bg-[#C9A96E] text-[#1B2B22] text-[14px] font-bold hover:bg-[#D9B87A] transition whitespace-nowrap shadow-[0_2px_8px_rgba(201,169,110,0.4)]"
              >
                Envoyer la sélection
              </button>
            </div>
          )}

          <div className="bg-white border border-[#E8E2D6] rounded-2xl overflow-hidden mb-6">
            <div className="px-5 py-4 border-b border-[#F0ECE3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-[#1B2B22]">Produits de la journée</h2>
                <p className="text-[12px] text-[#8A8175]">Cochez les produits à inclure dans le récapitulatif.</p>
              </div>
              <div className="flex gap-3 text-[11px] font-bold">
                <button onClick={selectAll} disabled={selectableLines.length === 0} className="text-[#8C6A2E] hover:underline disabled:opacity-40">Tout sélectionner</button>
                <button onClick={clearSelection} disabled={selectedIds.length === 0} className="text-[#8A8175] hover:underline disabled:opacity-40">Vider</button>
              </div>
            </div>

            {lines.length === 0 ? (
              <div className="p-10 text-center">
                <div className="text-[15px] font-semibold text-[#1B2B22] mb-1">Aucune vente à envoyer pour cette date</div>
                <div className="text-[12px] text-[#8A8175]">Soit les ventes ont déjà été envoyées, soit aucune vente n’a été payée ce jour.</div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1000px] text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FAF8F3] border-b border-[#EDE8DD] text-[10px] uppercase tracking-[.12em] text-[#7C7468]">
                      <th className="py-3 px-3 w-10"></th>
                      <th className="py-3 px-4 font-bold">N° commande</th>
                      <th className="py-3 px-4 font-bold">Produit</th>
                      <th className="py-3 px-4 font-bold">Taille / Couleur</th>
                      <th className="py-3 px-3 font-bold text-right">Qté</th>
                      <th className="py-3 px-4 font-bold text-right">Prix unitaire</th>
                      <th className="py-3 px-4 font-bold text-right">Montant</th>
                      <th className="py-3 px-3 font-bold text-right">Taux</th>
                      <th className="py-3 px-4 font-bold text-right">Commission</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2EEE6]">
                    {lines.map((l, idx) => {
                      const itemId = l.order_item_id
                      const checked = itemId != null && selectedIds.includes(itemId)
                      return (
                        <tr key={`${itemId || 'adj'}-${idx}`} className={`${checked ? 'bg-[#FFFBF2]' : 'hover:bg-[#FCFBF7]'}`}>
                          <td className="py-3 px-3">
                            {itemId != null && (
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggle(itemId)}
                                className="w-4 h-4 accent-[#B08D57]"
                              />
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="inline-flex px-2 py-1 rounded-md bg-[#F6F2E8] border border-[#E8DFCC] text-[11px] font-mono font-semibold text-[#6E5626]">
                              {l.order_number}
                            </span>
                            {l.line_type !== 'vente' && (
                              <span className={`ml-2 inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                l.line_type === 'report' ? 'bg-[#EBF2FA] text-[#255587]' : 'bg-[#FCEEEE] text-[#A33A3A]'
                              }`}>
                                {l.line_type === 'report' ? `Report ${l.original_date || ''}` : 'Ajustement'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-[13px] font-semibold text-[#1B2B22]">{l.product_name}</td>
                          <td className="py-3 px-4 text-[12px] text-[#5F5A52] whitespace-nowrap">{[l.size_name, l.color_name].filter(Boolean).join(' / ') || '—'}</td>
                          <td className="py-3 px-3 text-right text-[13px] font-semibold tabular-nums">{l.quantity}</td>
                          <td className="py-3 px-4 text-right text-[12px] tabular-nums whitespace-nowrap">{fmtFDJ(l.unit_price)}</td>
                          <td className="py-3 px-4 text-right text-[13px] font-semibold tabular-nums whitespace-nowrap">{fmtFDJ(l.line_total)}</td>
                          <td className="py-3 px-3 text-right text-[12px] text-[#6F6A61] tabular-nums whitespace-nowrap">{l.commission_rate}%</td>
                          <td className={`py-3 px-4 text-right text-[13px] font-bold tabular-nums whitespace-nowrap ${
                            l.commission_amount < 0 ? 'text-[#A33A3A]' : 'text-[#9A752F]'
                          }`}>{fmtFDJ(l.commission_amount)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {preview.statements_for_date && preview.statements_for_date.length > 0 && (
            <div className="bg-white border border-[#E8E2D6] rounded-2xl p-5 mb-6">
              <h2 className="text-[14px] font-semibold text-[#1B2B22] mb-3">Récapitulatifs déjà envoyés pour cette date</h2>
              <div className="space-y-2">
                {preview.statements_for_date.map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-3 bg-[#FAF8F3] border border-[#EDE8DD] rounded-xl px-4 py-3">
                    <div>
                      <div className="text-[12px] font-semibold text-[#1B2B22]">
                        {s.items_count} article{s.items_count > 1 ? 's' : ''} · {fmtFDJ(s.commission_total)}
                      </div>
                      <div className="text-[10px] text-[#8A8175]">
                        Envoyé le {s.submitted_at ? new Date(s.submitted_at).toLocaleString('fr-FR') : '—'}
                        {s.refusal_reason ? ` · Motif : ${s.refusal_reason}` : ''}
                      </div>
                    </div>
                    <StatusPill status={s.status} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <div className="bg-white border border-[#E8E2D6] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#F0ECE3]">
          <h2 className="text-[15px] font-semibold text-[#1B2B22]">Historique complet</h2>
          <p className="text-[12px] text-[#8A8175]">Tous les récapitulatifs envoyés sont conservés.</p>
        </div>
        {historyQuery.isLoading ? (
          <div className="p-8 text-center text-[13px] text-[#8A8175]">Chargement…</div>
        ) : history.length === 0 ? (
          <div className="p-8 text-center text-[13px] text-[#8A8175]">Aucun envoi pour le moment.</div>
        ) : (
          <div className="divide-y divide-[#F2EEE6]">
            {history.map((s) => (
              <div key={s.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-[13px] font-semibold text-[#1B2B22]">
                    {new Date(s.date + 'T00:00:00').toLocaleDateString('fr-FR')} · {s.items_count} article{s.items_count > 1 ? 's' : ''} · {fmtFDJ(s.commission_total)}
                  </div>
                  <div className="text-[11px] text-[#8A8175] mt-0.5">
                    Envoyé le {s.submitted_at ? new Date(s.submitted_at).toLocaleString('fr-FR') : '—'}
                    {s.payment_reference ? ` · Réf. paiement : ${s.payment_reference}` : ''}
                  </div>
                  {s.refusal_reason && (
                    <div className="text-[11px] text-[#A33A3A] mt-1">Motif de refus : {s.refusal_reason}</div>
                  )}
                </div>
                <StatusPill status={s.status} />
              </div>
            ))}
          </div>
        )}
      </div>

      {confirmOpen && preview && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8E2D6] shadow-2xl w-full max-w-md p-6">
            <h3 className="text-[18px] font-semibold text-[#1B2B22] mb-2">Confirmer l’envoi de la sélection</h3>
            <p className="text-[12px] text-[#6F6A61] mb-4">
              Vérifiez les informations avant d’envoyer à l’administration.
            </p>
            <div className="rounded-xl bg-[#FAF8F3] border border-[#EDE8DD] p-4 space-y-2 text-[13px] mb-4">
              <div className="flex justify-between gap-3"><span className="text-[#8A8175]">Date</span><span className="font-semibold">{new Date(selectedDate + 'T00:00:00').toLocaleDateString('fr-FR')}</span></div>
              <div className="flex justify-between gap-3"><span className="text-[#8A8175]">Articles</span><span className="font-semibold">{selectedSummary.items}</span></div>
              <div className="flex justify-between gap-3"><span className="text-[#8A8175]">Total ventes</span><span className="font-semibold">{fmtFDJ(selectedSummary.sales)}</span></div>
              <div className="flex justify-between gap-3 pt-2 border-t border-[#EDE8DD]"><span className="text-[#8A8175]">Commission à payer</span><span className="font-bold text-[#9A752F]">{fmtFDJ(selectedSummary.comm)}</span></div>
            </div>
            <div className="mb-4">
              <label className="block text-[11px] font-bold uppercase tracking-[.12em] text-[#8A8175] mb-1.5">
                Preuve de paiement <span className="text-[#A33A3A]">*</span>
              </label>
              <input
                ref={fileRef}
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                className="block w-full text-[12px] text-[#5F5A52]"
              />
              <p className="text-[11px] text-[#8A8175] mt-1">
                Image (JPG/PNG) ou PDF · obligatoire pour envoyer le récapitulatif.
              </p>
            </div>
            {!proofFile && (
              <div className="mb-4 p-3 rounded-xl border border-[#EFC7C7] bg-[#FCEEEE] text-[12px] text-[#A33A3A]">
                Vous devez joindre une preuve de paiement avant d’envoyer.
              </div>
            )}
            <div className="flex items-center justify-end gap-2.5">
              <button onClick={() => { setConfirmOpen(false); setProofFile(null) }} className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DDD6C8] text-[12px] font-semibold text-[#3A342C]">
                Annuler
              </button>
              <button
                disabled={submitMutation.isPending || !proofFile}
                onClick={() => submitMutation.mutate()}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B2B22] text-white text-[12px] font-bold disabled:opacity-50"
              >
                {submitMutation.isPending ? 'Envoi…' : 'Confirmer et envoyer'}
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

export const Commissions = SellerCommissions
export default SellerCommissions
