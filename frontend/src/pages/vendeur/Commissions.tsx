import { useEffect, useMemo, useRef, useState } from 'react'
import api from '../../lib/api'

type Row = {
  order_item_id: number
  date_sale: string
  date_sale_display: string
  product_name: string
  product_image: string
  order_number: string
  line_total: number
  commission_amount: number
  paid_amount: number
  remaining_amount: number
  status: string
}

type Proof = {
  id: number
  amount_declared: number
  status: string
  rejection_reason: string
  created_at: string | null
  payment_method: string
  transaction_reference: string
}

type DailyRow = {
  date: string
  date_display: string
  commission_total: number
  paid_total: number
  remaining_total: number
  sales_count: number
}

type Summary = {
  sales_count: number
  commission_total: number
  paid_total: number
  remaining_total: number
}

const fmtFDJ = (v: number | string | null | undefined) =>
  `${Number(v ?? 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} FDJ`

const STATUS_META: Record<string, { label: string; badge: string }> = {
  non_envoyee: { label: 'Non envoyée', badge: 'bg-[#F3F1EC] text-[#6E675F] border-[#E2DDD3]' },
  preuve_recue: { label: 'Preuve reçue', badge: 'bg-[#FBF4E4] text-[#8C6A2E] border-[#EAD7AE]' },
  payee: { label: 'Payée', badge: 'bg-[#EAF4EE] text-[#1F6B43] border-[#C5E1D0]' },
  partiellement_payee: { label: 'Partiellement payée', badge: 'bg-[#EBF2FA] text-[#255587] border-[#C5D9EE]' },
  refusee: { label: 'Refusée', badge: 'bg-[#FCEEEE] text-[#A33A3A] border-[#EFC7C7]' },
}

function Badge({ status }: { status: string }) {
  const m = STATUS_META[status] || STATUS_META.non_envoyee
  return <span className={`inline-flex px-2.5 py-1 rounded-full border text-[11px] font-semibold ${m.badge}`}>{m.label}</span>
}

export function SellerCommissions() {
  const [summary, setSummary] = useState<Summary | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [daily, setDaily] = useState<DailyRow[]>([])
  const [history, setHistory] = useState<Proof[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selected, setSelected] = useState<number[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('Mobile Money / Virement')
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')
  const [actionLoading, setActionLoading] = useState(false)
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null)
  const fileRef = useRef<File | null>(null)

  const showToast = (type: 'ok' | 'err', msg: string) => {
    setToast({ type, msg })
    setTimeout(() => setToast(null), 3500)
  }

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.get('/seller/commissions/ledger/')
      setSummary(res.data?.seller_summary || null)
      setRows(res.data?.rows || [])
      setDaily(res.data?.daily || [])
      setHistory(res.data?.history || [])
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Impossible de charger vos commissions.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const unpaid = useMemo(() => rows.filter((r) => r.remaining_amount > 0.01), [rows])

  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      const total = unpaid.filter((r) => next.includes(r.order_item_id)).reduce((a, r) => a + r.remaining_amount, 0)
      setAmount(String(total))
      return next
    })
  }

  const selectAll = () => {
    setSelected(unpaid.map((r) => r.order_item_id))
    setAmount(String(unpaid.reduce((a, r) => a + r.remaining_amount, 0)))
  }

  const selectPeriod = (period: 'today' | 'week' | 'month') => {
    const now = new Date()
    const today = now.toISOString().slice(0, 10)
    const weekAgo = new Date(now.getTime() - 6 * 86400000).toISOString().slice(0, 10)
    const monthPrefix = today.slice(0, 7)
    const filtered = unpaid.filter((r) => {
      const d = (r.date_sale || '').slice(0, 10)
      if (period === 'today') return d === today
      if (period === 'week') return d >= weekAgo
      if (period === 'month') return d.slice(0, 7) === monthPrefix
      return false
    })
    setSelected(filtered.map((r) => r.order_item_id))
    setAmount(String(filtered.reduce((a, r) => a + r.remaining_amount, 0)))
  }

  const submit = async () => {
    if (selected.length === 0) {
      showToast('err', 'Sélectionnez au moins une vente à régler.')
      return
    }
    setActionLoading(true)
    try {
      const fd = new FormData()
      fd.append('amount_declared', amount || '0')
      fd.append('payment_method', method)
      fd.append('transaction_reference', reference)
      fd.append('note', note)
      fd.append('order_item_ids', JSON.stringify(selected))
      if (fileRef.current) fd.append('proof_file', fileRef.current)
      await api.post('/seller/commissions/proofs/', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      showToast('ok', 'Preuve envoyée. L’admin va vérifier et valider.')
      setModalOpen(false)
      setSelected([])
      setAmount('')
      setReference('')
      setNote('')
      fileRef.current = null
      await load()
    } catch (e: any) {
      showToast('err', e?.response?.data?.detail || 'Erreur lors de l’envoi.')
    } finally {
      setActionLoading(false)
    }
  }

  return (
    <div className="p-6 max-w-[1200px] mx-auto">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <div className="text-[10px] font-bold tracking-[.22em] uppercase text-[#B08D57] mb-2">Espace vendeur</div>
          <h1 className="text-[26px] font-semibold text-[#1B2B22]">Mes commissions à payer</h1>
          <p className="text-[13px] text-[#6F6A61] mt-1">
            Réglez une ou plusieurs ventes en une seule preuve (jour, semaine, mois ou tout le solde).
          </p>
        </div>
        <button
          onClick={() => { if (selected.length === 0) selectAll(); setModalOpen(true) }}
          disabled={unpaid.length === 0}
          className="px-4 py-2.5 rounded-xl bg-[#1B2B22] text-white text-[13px] font-semibold disabled:opacity-40"
        >
          Envoyer une preuve de paiement
        </button>
      </div>

      {error && <div className="mb-5 p-4 rounded-xl border border-[#EFC7C7] bg-[#FCEEEE] text-[#A33A3A] text-[13px]">{error}</div>}

      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 mb-6">
          <div className="bg-white border border-[#E8E2D6] rounded-2xl p-4">
            <div className="text-[10px] uppercase tracking-[.12em] font-bold text-[#8A8175] mb-1">Commission totale</div>
            <div className="text-[20px] font-bold text-[#9A752F] tabular-nums">{fmtFDJ(summary.commission_total)}</div>
          </div>
          <div className="bg-white border border-[#E8E2D6] rounded-2xl p-4">
            <div className="text-[10px] uppercase tracking-[.12em] font-bold text-[#8A8175] mb-1">Déjà payée</div>
            <div className="text-[20px] font-bold text-[#1F6B43] tabular-nums">{fmtFDJ(summary.paid_total)}</div>
          </div>
          <div className="bg-[#FFFBF2] border border-[#EAD7AE] rounded-2xl p-4">
            <div className="text-[10px] uppercase tracking-[.12em] font-bold text-[#8A8175] mb-1">Reste à payer</div>
            <div className="text-[20px] font-bold text-[#9A5B13] tabular-nums">{fmtFDJ(summary.remaining_total)}</div>
          </div>
          <div className="bg-white border border-[#E8E2D6] rounded-2xl p-4">
            <div className="text-[10px] uppercase tracking-[.12em] font-bold text-[#8A8175] mb-1">Ventes</div>
            <div className="text-[20px] font-bold text-[#1B2B22] tabular-nums">{summary.sales_count}</div>
          </div>
        </div>
      )}

      {daily.length > 0 && (
        <div className="bg-white border border-[#E8E2D6] rounded-2xl p-4 mb-6 overflow-x-auto">
          <h2 className="text-[15px] font-semibold text-[#1B2B22] mb-3">Résumé par jour</h2>
          <table className="w-full min-w-[560px] text-left border-collapse">
            <thead>
              <tr className="bg-[#FAF8F3] border-b border-[#EDE8DD] text-[10px] uppercase tracking-[.12em] text-[#7C7468]">
                <th className="py-2.5 px-3 font-bold">Date</th>
                <th className="py-2.5 px-3 font-bold text-right">Ventes</th>
                <th className="py-2.5 px-3 font-bold text-right">Commission due</th>
                <th className="py-2.5 px-3 font-bold text-right">Payée</th>
                <th className="py-2.5 px-3 font-bold text-right">Reste dû</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EEE6]">
              {daily.map((d) => (
                <tr key={d.date}>
                  <td className="py-2.5 px-3 text-[12px] font-semibold text-[#1B2B22]">{d.date_display}</td>
                  <td className="py-2.5 px-3 text-right text-[12px]">{d.sales_count}</td>
                  <td className="py-2.5 px-3 text-right text-[13px] font-bold text-[#9A752F]">{fmtFDJ(d.commission_total)}</td>
                  <td className="py-2.5 px-3 text-right text-[12px] text-[#1F6B43]">{fmtFDJ(d.paid_total)}</td>
                  <td className="py-2.5 px-3 text-right text-[13px] font-bold">
                    <span className={d.remaining_total > 0.01 ? 'text-[#A33A3A]' : 'text-[#1F6B43]'}>{fmtFDJ(d.remaining_total)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="bg-white border border-[#E8E2D6] rounded-2xl overflow-hidden mb-8">
        <div className="px-5 py-4 border-b border-[#F0ECE3] flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-[#1B2B22]">Ventes à régler</h2>
          <div className="flex gap-3">
            <button onClick={selectAll} className="text-[11px] font-bold text-[#8C6A2E] hover:underline">Tout sélectionner</button>
            <button onClick={() => { setSelected([]); setAmount('0') }} className="text-[11px] font-bold text-[#8A8175] hover:underline">Vider</button>
          </div>
        </div>
        {loading ? (
          <div className="p-10 text-center text-[13px] text-[#8A8175]">Chargement…</div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-[13px] text-[#8A8175]">Aucune vente éligible.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left border-collapse">
              <thead>
                <tr className="bg-[#FAF8F3] border-b border-[#EDE8DD] text-[10px] uppercase tracking-[.12em] text-[#7C7468]">
                  <th className="py-3 px-4 w-10"></th>
                  <th className="py-3 px-4 font-bold">Date</th>
                  <th className="py-3 px-4 font-bold">Produit</th>
                  <th className="py-3 px-4 font-bold">Commande</th>
                  <th className="py-3 px-4 font-bold text-right">Vente</th>
                  <th className="py-3 px-4 font-bold text-right">Commission</th>
                  <th className="py-3 px-4 font-bold text-right">Reste</th>
                  <th className="py-3 px-4 font-bold">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EEE6]">
                {rows.map((r) => (
                  <tr key={r.order_item_id} className="hover:bg-[#FCFBF7]">
                    <td className="py-3 px-4">
                      {r.remaining_amount > 0.01 && (
                        <input type="checkbox" checked={selected.includes(r.order_item_id)} onChange={() => toggle(r.order_item_id)} className="w-4 h-4 accent-[#B08D57]" />
                      )}
                    </td>
                    <td className="py-3 px-4 text-[12px] whitespace-nowrap">{r.date_sale_display}</td>
                    <td className="py-3 px-4 text-[12px] font-semibold text-[#1B2B22]">{r.product_name}</td>
                    <td className="py-3 px-4 text-[11px] font-mono text-[#6E5626]">{r.order_number}</td>
                    <td className="py-3 px-4 text-right text-[12px] tabular-nums">{fmtFDJ(r.line_total)}</td>
                    <td className="py-3 px-4 text-right text-[12px] font-bold text-[#9A752F] tabular-nums">{fmtFDJ(r.commission_amount)}</td>
                    <td className="py-3 px-4 text-right text-[12px] font-bold tabular-nums">
                      <span className={r.remaining_amount > 0.01 ? 'text-[#A33A3A]' : 'text-[#1F6B43]'}>{fmtFDJ(r.remaining_amount)}</span>
                    </td>
                    <td className="py-3 px-4"><Badge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bg-white border border-[#E8E2D6] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#F0ECE3]">
          <h2 className="text-[15px] font-semibold text-[#1B2B22]">Mes preuves envoyées</h2>
        </div>
        {history.length === 0 ? (
          <div className="p-8 text-center text-[13px] text-[#8A8175]">Aucune preuve envoyée.</div>
        ) : (
          <div className="divide-y divide-[#F2EEE6]">
            {history.map((p) => (
              <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[13px] font-semibold">{fmtFDJ(p.amount_declared)} · {p.created_at ? new Date(p.created_at).toLocaleDateString('fr-FR') : '—'}</div>
                  <div className="text-[11px] text-[#8A8175]">{p.payment_method} {p.transaction_reference ? `· ${p.transaction_reference}` : ''}</div>
                  {p.rejection_reason && <div className="text-[11px] text-[#A33A3A] mt-1">Refus : {p.rejection_reason}</div>}
                </div>
                <Badge status={p.status} />
              </div>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8E2D6] shadow-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto">
            <div className="px-6 py-5 border-b border-[#F0ECE3] flex items-center justify-between">
              <h3 className="text-[18px] font-semibold text-[#1B2B22]">Envoyer une preuve de paiement</h3>
              <button onClick={() => setModalOpen(false)} className="w-9 h-9 rounded-xl border border-[#E8E2D6] text-lg">×</button>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => selectPeriod('today')} className="px-2.5 py-1.5 rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] text-[11px] font-bold text-[#6E5626]">Aujourd'hui</button>
                <button type="button" onClick={() => selectPeriod('week')} className="px-2.5 py-1.5 rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] text-[11px] font-bold text-[#6E5626]">7 jours</button>
                <button type="button" onClick={() => selectPeriod('month')} className="px-2.5 py-1.5 rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] text-[11px] font-bold text-[#6E5626]">Ce mois</button>
                <button type="button" onClick={selectAll} className="px-2.5 py-1.5 rounded-lg border border-[#DDD6C8] bg-[#FCFBF8] text-[11px] font-bold text-[#6E5626]">Tout impayé</button>
              </div>

              <div className="max-h-[140px] overflow-y-auto border border-[#EDE8DD] rounded-xl divide-y divide-[#F2EEE6]">
                {unpaid.map((r) => (
                  <label key={r.order_item_id} className="flex items-center justify-between gap-2 px-3 py-2 text-[12px] cursor-pointer hover:bg-[#FAF8F3]">
                    <span className="flex items-center gap-2 min-w-0">
                      <input type="checkbox" checked={selected.includes(r.order_item_id)} onChange={() => toggle(r.order_item_id)} className="accent-[#B08D57]" />
                      <span className="truncate font-medium">{r.product_name}</span>
                      <span className="text-[#8A8175] font-mono text-[10px]">{r.order_number}</span>
                    </span>
                    <span className="font-bold text-[#9A752F] tabular-nums">{fmtFDJ(r.remaining_amount)}</span>
                  </label>
                ))}
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[.12em] text-[#8A8175] mb-1">Montant payé (FDJ)</label>
                <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px]" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-[.12em] text-[#8A8175] mb-1">Méthode</label>
                  <input value={method} onChange={(e) => setMethod(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px]" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-[.12em] text-[#8A8175] mb-1">Réf. transaction</label>
                  <input value={reference} onChange={(e) => setReference(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[#DDD6C8] bg-[#FCFBF8] text-[13px]" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[.12em] text-[#8A8175] mb-1">Justificatif</label>
                <input type="file" onChange={(e) => { fileRef.current = e.target.files?.[0] || null }} className="block w-full text-[12px]" />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-[#F0ECE3] bg-[#FCFBF8] flex justify-end gap-2">
              <button onClick={() => setModalOpen(false)} className="px-4 py-2.5 rounded-xl border border-[#DDD6C8] text-[12px] font-semibold">Annuler</button>
              <button disabled={actionLoading} onClick={() => void submit()} className="px-4 py-2.5 rounded-xl bg-[#1B2B22] text-white text-[12px] font-bold disabled:opacity-50">Envoyer la preuve</button>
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
