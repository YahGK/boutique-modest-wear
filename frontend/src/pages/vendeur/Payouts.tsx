import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'

interface Balance {
  available_amount: string
}

interface Payout {
  id: number
  seller: number
  seller_name: string
  amount: string
  status: string
  status_display: string
  note: string
  rejection_reason: string
  requested_at: string
  processed_at: string | null
}

export function SellerPayouts() {
  const qc = useQueryClient()
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [formError, setFormError] = useState('')

  const { data: balance } = useQuery<Balance>({
    queryKey: ['seller-balance'],
    queryFn: async () => (await api.get('/seller/balance/')).data,
  })

  const { data: payouts = [], isLoading } = useQuery<Payout[]>({
    queryKey: ['seller-payouts'],
    queryFn: async () => (await api.get('/seller/payouts/')).data,
  })

  const createMutation = useMutation({
    mutationFn: async () =>
      (
        await api.post('/seller/payouts/', {
          amount: amount.trim(),
          note: note.trim(),
        })
      ).data,
    onSuccess: () => {
      setAmount('')
      setNote('')
      setFormError('')
      qc.invalidateQueries({ queryKey: ['seller-payouts'] })
      qc.invalidateQueries({ queryKey: ['seller-balance'] })
      qc.invalidateQueries({ queryKey: ['seller-dashboard'] })
    },
    onError: (e: any) => {
      const d = e?.response?.data
      setFormError(d?.detail || 'Erreur lors de la demande.')
    },
  })

  const available = Number(balance?.available_amount ?? 0)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    const amt = Number(amount)
    if (!amt || amt <= 0) {
      setFormError('Montant invalide.')
      return
    }
    if (amt > available) {
      setFormError(`Solde insuffisant (${fmtEUR(available)} disponibles).`)
      return
    }
    createMutation.mutate()
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-serif text-4xl text-[#1B2B22]">Versements</h1>
        <p className="text-sm text-[#6B7F73] mt-1">
          Demandez le retrait de votre solde disponible.
        </p>
      </div>

      <div className="bg-gradient-to-br from-[#1F4D3A] to-[#2E6B4F] text-white rounded-3xl p-6">
        <div className="text-xs uppercase tracking-widest opacity-80">Solde disponible</div>
        <div className="font-sans font-extrabold text-4xl mt-1 text-white">
          {fmtEUR(available)}
        </div>
        <div className="text-xs opacity-90 mt-2">
          Montant retirable maintenant
        </div>
      </div>

      <form
        onSubmit={submit}
        className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-3xl p-6 space-y-4"
      >
        <h2 className="font-serif text-xl text-[#1B2B22]">Nouvelle demande</h2>

        {formError && (
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-3 text-xs">
            {formError}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[#3C5547] mb-1.5">
            Montant (FDJ)
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={`Max ${available.toFixed(2)}`}
            className="w-full bg-white border border-[#DCE8E0] rounded-xl px-3 py-2.5 text-sm focus:border-[#3B8263] outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#3C5547] mb-1.5">
            Note (optionnel)
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ex : virement IBAN FR76..."
            className="w-full bg-white border border-[#DCE8E0] rounded-xl px-3 py-2.5 text-sm focus:border-[#3B8263] outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={createMutation.isPending || available <= 0}
          className="bg-[#1F4D3A] text-white px-6 py-2.5 rounded-xl text-sm font-semibold hover:bg-[#163829] disabled:opacity-50"
        >
          {createMutation.isPending ? 'Envoi...' : 'Demander le versement'}
        </button>
      </form>

      <div className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-3xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E3EFE8]">
          <h2 className="font-serif text-xl text-[#1B2B22]">Mes demandes</h2>
        </div>

        {isLoading && (
          <div className="p-10 text-center text-sm text-[#6B7F73]">Chargement...</div>
        )}
        {!isLoading && payouts.length === 0 && (
          <div className="p-12 text-center text-sm text-[#6B7F73]">
            Aucune demande de versement pour le moment.
          </div>
        )}
        {!isLoading && payouts.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-[#6B7F73] bg-[#F3F8F5] border-b border-[#E3EFE8]">
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Montant</th>
                  <th className="py-3 px-4 font-semibold">Statut</th>
                  <th className="py-3 px-4 font-semibold">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF5F0]">
                {payouts.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F3F8F5]">
                    <td className="py-3.5 px-4 text-xs text-[#6B7F73]">
                      {fmtDate(p.requested_at)}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#1B2B22] text-sm">
                      {fmtEUR(p.amount)}
                    </td>
                    <td className="py-3.5 px-4">
                      <PayoutStatus status={p.status} />
                      {p.status === 'rejected' && p.rejection_reason && (
                        <div className="text-[10px] text-red-700 mt-1 max-w-[220px]">
                          {p.rejection_reason}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#6B7F73] max-w-xs truncate">
                      {p.note || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function PayoutStatus({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    requested: { label: 'Demandé', cls: 'bg-[#FEF3C7] text-[#854D0E]' },
    approved: { label: 'Approuvé', cls: 'bg-[#E0F2FE] text-[#075985]' },
    paid: { label: 'Payé', cls: 'bg-[#DCFCE7] text-[#166534]' },
    rejected: { label: 'Refusé', cls: 'bg-[#FEE2E2] text-[#991B1B]' },
  }
  const info = map[status] ?? { label: status, cls: 'bg-[#EAF2ED] text-[#1F4D3A]' }
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold ${info.cls}`}
    >
      {info.label}
    </span>
  )
}