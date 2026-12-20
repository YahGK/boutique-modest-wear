import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'

interface Balance {
  pending_amount: string
  available_amount: string
  total_earned: string
  total_paid_out: string
  updated_at: string
}

interface LedgerEntry {
  id: number
  entry_type: string
  entry_type_display: string
  amount: string
  currency: string
  order_number: string
  related_suborder: number | null
  related_payout: number | null
  note: string
  created_at: string
}

const TYPE_STYLES: Record<string, { bg: string; text: string; icon: string }> = {
  sale_pending: { bg: 'bg-[#EAF2ED]', text: 'text-[#1F4D3A]', icon: '⏳' },
  sale_available: { bg: 'bg-[#DCFCE7]', text: 'text-[#166534]', icon: '✓' },
  commission_debit: { bg: 'bg-[#FEF3C7]', text: 'text-[#854D0E]', icon: '−' },
  payout_debit: { bg: 'bg-[#E0F2FE]', text: 'text-[#075985]', icon: '↗' },
  refund_credit: { bg: 'bg-[#F3E8FF]', text: 'text-[#6B21A8]', icon: '+' },
  refund_debit: { bg: 'bg-[#FEE2E2]', text: 'text-[#991B1B]', icon: '−' },
  manual_adjustment: { bg: 'bg-[#F3F4F6]', text: 'text-[#374151]', icon: '✎' },
}

export function SellerRevenues() {
  const { data: balance, isLoading: loadBal } = useQuery<Balance>({
    queryKey: ['seller-balance'],
    queryFn: async () => (await api.get('/seller/balance/')).data,
  })

  const { data: ledger = [], isLoading: loadLedger } = useQuery<LedgerEntry[]>({
    queryKey: ['seller-ledger'],
    queryFn: async () => (await api.get('/seller/ledger/')).data,
  })

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-serif text-4xl text-[#1B2B22]">Revenus</h1>
          <p className="text-sm text-[#6B7F73] mt-1">
            Suivez vos gains, vos soldes et l’historique financier.
          </p>
        </div>
        <Link
          to="/vendeur/payouts"
          className="bg-[#1F4D3A] text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-[#163829] whitespace-nowrap"
        >
          Demander un versement →
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <BalanceCard
          label="Disponible"
          value={loadBal ? '…' : fmtEUR(balance?.available_amount ?? '0')}
          sub="Retirable maintenant"
          tone="green"
        />
        <BalanceCard
          label="En attente"
          value={loadBal ? '…' : fmtEUR(balance?.pending_amount ?? '0')}
          sub="Libéré à la livraison"
          tone="amber"
        />
        <BalanceCard
          label="Total gagné"
          value={loadBal ? '…' : fmtEUR(balance?.total_earned ?? '0')}
          sub="Depuis le début"
          tone="neutral"
        />
        <BalanceCard
          label="Total versé"
          value={loadBal ? '…' : fmtEUR(balance?.total_paid_out ?? '0')}
          sub="Payouts effectués"
          tone="blue"
        />
      </div>

      <div className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-3xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E3EFE8] flex items-center justify-between">
          <h2 className="font-serif text-xl text-[#1B2B22]">Historique financier</h2>
          <span className="text-xs text-[#6B7F73]">{ledger.length} mouvement(s)</span>
        </div>

        {loadLedger && (
          <div className="p-10 text-center text-sm text-[#6B7F73]">Chargement...</div>
        )}
        {!loadLedger && ledger.length === 0 && (
          <div className="p-12 text-center text-sm text-[#6B7F73]">
            Aucun mouvement financier pour le moment.
          </div>
        )}
        {!loadLedger && ledger.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-[#6B7F73] bg-[#F3F8F5] border-b border-[#E3EFE8]">
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-4 font-semibold">Commande</th>
                  <th className="py-3 px-4 font-semibold">Note</th>
                  <th className="py-3 px-4 font-semibold text-right">Montant</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF5F0]">
                {ledger.map((e) => {
                  const style = TYPE_STYLES[e.entry_type] ?? {
                    bg: 'bg-[#F3F4F6]',
                    text: 'text-[#374151]',
                    icon: '•',
                  }
                  const isNegative = Number(e.amount) < 0
                  return (
                    <tr key={e.id} className="hover:bg-[#F3F8F5] transition-colors">
                      <td className="py-3.5 px-4 text-xs text-[#6B7F73]">
                        {fmtDate(e.created_at)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${style.bg} ${style.text}`}
                        >
                          <span>{style.icon}</span>
                          {e.entry_type_display}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#3C5547]">
                        {e.order_number || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#6B7F73] max-w-xs truncate">
                        {e.note || '—'}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-semibold text-sm ${
                          isNegative ? 'text-red-700' : 'text-[#1F4D3A]'
                        }`}
                      >
                        {isNegative ? '' : '+'}
                        {fmtEUR(e.amount)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function BalanceCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string
  value: string
  sub: string
  tone: 'green' | 'amber' | 'neutral' | 'blue'
}) {
  const bg = {
    green: 'bg-[#EAF2ED] border-[#D0E1D7]',
    amber: 'bg-[#FEF3C7] border-[#FDE68A]',
    neutral: 'bg-[#F3F8F5] border-[#DCE8E0]',
    blue: 'bg-[#E0F2FE] border-[#BAE6FD]',
  }[tone]
  return (
    <div className={`${bg} border rounded-3xl p-5`}>
      <div className="text-xs text-[#3C5547] font-semibold">{label}</div>
      <div className="font-sans font-extrabold text-2xl text-[#1B2B22] mt-2 truncate">
        {value}
      </div>
      <div className="text-[10px] text-[#6B7F73] mt-1">{sub}</div>
    </div>
  )
}