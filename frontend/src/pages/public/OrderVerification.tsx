import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'
import { CheckoutStepper } from '../../components/checkout/CheckoutStepper'

interface OrderItem {
  id: number
  product_name: string
  product_image?: string | null
  variant_label: string
  quantity: number
  unit_price: string
  line_total: string
}

interface PaymentInfo {
  id: number
  method: string
  method_display: string
  amount: string
  payment_method_name?: string | null
  payment_method_account_number?: string | null
  payment_method_account_name?: string | null
}

interface Order {
  id: number
  number: string
  status: string
  status_display: string
  subtotal: string
  discount_total: string
  shipping_cost: string
  total: string
  created_at: string
  items: OrderItem[]
  payment_info?: PaymentInfo | null
}

export function OrderVerificationPage() {
  const { number } = useParams<{ number: string }>()

  const { data: order, isLoading } = useQuery<Order>({
    queryKey: ['order', number],
    queryFn: async () => (await api.get(`/orders/${number}/`)).data,
    enabled: !!number,
    refetchInterval: 30_000,
  })

  if (isLoading) return <div className="shell py-16 md:py-20 text-center text-muted">Chargement...</div>
  if (!order) return <div className="shell py-16 md:py-20 text-center text-muted">Commande introuvable.</div>

  const isPending = order.status === 'en_attente_paiement' || order.status === 'preuve_envoyee'
  const isAccepted = order.status === 'paiement_verifie' || ['en_preparation', 'expediee', 'livree'].includes(order.status)
  const isRefused = order.status === 'annulee' || order.status === 'remboursee'

  const itemCount = order.items.reduce((s, it) => s + it.quantity, 0)

  return (
    <div className="shell py-8 md:py-12">
      <CheckoutStepper current="verification" />

      <div className="text-muted text-[11px] mb-4">
        <Link to="/" className="border-b border-line">Accueil</Link>{' / '}
        <Link to="/panier" className="border-b border-line">Panier</Link>{' / '}
        <span className="text-ink font-medium">Verification</span>
      </div>

      <div className="mb-6">
        <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-2">
          Etape 4 - Verification
        </div>
        <h1 className="font-display font-medium text-[32px] md:text-[clamp(38px,4vw,52px)] leading-[1.05] tracking-[-.02em]">
          Verification de votre <em className="italic text-accent">paiement.</em>
        </h1>
        <div className="text-[11px] text-muted mt-3">
          Commande <strong className="text-ink">{order.number}</strong>{' - '}{fmtDate(order.created_at)}{' - '}
          <span className="uppercase tracking-wider">{order.status_display}</span>
        </div>
      </div>

      {isPending && (
        <div className="border border-[#C9A96E] bg-[#FEFCF7] p-5 mb-5">
          <div className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-full bg-[#C9A96E] text-[#1A3D2E] grid place-items-center text-[14px] font-bold shrink-0">...</span>
            <div className="flex-1">
              <div className="font-semibold text-[14px] text-[#1A3D2E] mb-1">Verification en cours</div>
              <div className="text-[12px] text-[#3C5547] leading-relaxed">
                Nous avons bien recu votre preuve de paiement. Notre equipe la verifie manuellement et vous notifiera des que possible.
              </div>
            </div>
          </div>
        </div>
      )}

      {isAccepted && (
        <div className="border border-[#286849] bg-[#eef5ee] text-[#3d5c3d] p-5 mb-5">
          <div className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-full bg-[#286849] text-white grid place-items-center text-[14px] font-bold shrink-0">OK</span>
            <div className="flex-1">
              <div className="font-semibold text-[14px] text-[#3d5c3d] mb-1">Paiement accepte</div>
              <div className="text-[12px] leading-relaxed">
                Votre paiement a ete verifie. Votre commande passe en preparation.
              </div>
            </div>
          </div>
        </div>
      )}

      {isRefused && (
        <div className="border border-red-300 bg-red-50 text-red-700 p-5 mb-5">
          <div className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-full bg-red-600 text-white grid place-items-center text-[14px] font-bold shrink-0">X</span>
            <div className="flex-1">
              <div className="font-semibold text-[14px] text-red-800 mb-1">Paiement refuse</div>
              <div className="text-[12px] leading-relaxed">
                Votre commande a ete annulee. Vous pouvez repasser commande ou contacter notre equipe.
              </div>
              <div className="mt-3 flex gap-3 flex-wrap">
                <Link to="/panier" className="btn btn-sm">Voir mon panier</Link>
                <Link to="/contact" className="btn-outline btn btn-sm">Contacter le support</Link>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.5fr)_minmax(310px,.85fr)] gap-6 md:gap-8 items-start">
        <div className="space-y-5">
          <section className="store-panel">
            <h2>Detail de la commande</h2>
            <div className="text-[12px] text-muted mb-4">
              {itemCount} article{itemCount > 1 ? 's' : ''}
            </div>
            {order.items.map(it => (
              <div key={it.id} className="flex gap-3 items-center py-3 border-b border-line last:border-b-0">
                {it.product_image ? (
                  <img src={it.product_image} alt="" className="w-[60px] h-[72px] object-cover bg-accent-soft flex-shrink-0" />
                ) : (
                  <div className="w-[60px] h-[72px] bg-accent-soft grid place-items-center text-[10px] text-muted flex-shrink-0">-</div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-[12px] font-bold text-ink leading-tight">{it.product_name}</div>
                  <div className="text-[10px] text-muted mt-1">{it.variant_label || '-'} - Qte {it.quantity}</div>
                </div>
                <div className="text-[11px] font-bold text-ink whitespace-nowrap">{fmtEUR(it.line_total)}</div>
              </div>
            ))}
          </section>

          {order.payment_info && (
            <section className="store-panel relative border-l-4 border-l-[#C9A96E] bg-[#FEFCF7]">
              <h2>Methode de paiement</h2>
              <div className="text-[13px] text-ink mb-2">
                <strong>{order.payment_info.payment_method_name || order.payment_info.method_display}</strong>
              </div>
              {order.payment_info.payment_method_account_number && (
                <div className="text-[12px] text-muted">
                  Numero : <span className="font-mono text-ink">{order.payment_info.payment_method_account_number}</span>
                </div>
              )}
              {order.payment_info.payment_method_account_name && (
                <div className="text-[12px] text-muted">
                  Beneficiaire : <strong className="text-ink">{order.payment_info.payment_method_account_name}</strong>
                </div>
              )}
            </section>
          )}
        </div>

        <aside className="lg:sticky lg:top-6">
          <div className="store-panel">
            <h2>Total</h2>
            <div className="summary-line">
              <span>Sous-total</span><span>{fmtEUR(order.subtotal)}</span>
            </div>
            <div className="summary-line">
              <span>Livraison</span><span>{fmtEUR(order.shipping_cost)}</span>
            </div>
            {Number(order.discount_total) > 0 && (
              <div className="summary-line text-[#64745c]">
                <span>Reduction</span><span>- {fmtEUR(order.discount_total)}</span>
              </div>
            )}
            <div className="summary-line total">
              <span>Total paye</span><strong>{fmtEUR(order.total)}</strong>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            {isPending && (
              <Link to={`/commande/${order.number}/paiement`} className="btn btn-sm w-full">
                Renvoyer une preuve
              </Link>
            )}
            <Link to="/compte/commandes" className="btn-outline btn btn-sm w-full text-center">
              Voir mes commandes
            </Link>
            <Link to="/" className="text-center text-[11px] text-muted hover:text-accent-dark mt-2">
              Retour a la boutique
            </Link>
          </div>
        </aside>
      </div>
    </div>
  )
}