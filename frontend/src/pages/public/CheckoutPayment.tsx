import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { useCart } from '../../hooks/useCart'
import { useAuthStore } from '../../stores/authStore'
import { CheckoutStepper } from '../../components/checkout/CheckoutStepper'

interface PaymentMethod {
  id: number
  name: string
  code: string
  logo_url?: string | null
  description?: string
  instructions?: string
  payment_details?: string
  account_number?: string
  account_name?: string
  legacy_method?: string
}

export function CheckoutPaymentPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const { data: cart } = useCart()

  const [selectedPaymentCode, setSelectedPaymentCode] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!sessionStorage.getItem('checkout_address')) {
      navigate('/checkout', { replace: true })
    }
  }, [navigate])

  const { data: methodsData, isLoading: methodsLoading } = useQuery<PaymentMethod[]>({
    queryKey: ['public-payment-methods', cart?.items?.length ?? 0],
    queryFn: async () => (await api.get('/payments/payment-methods/for-cart/')).data,
    enabled: !!user && !!cart,
  })
  const methods: PaymentMethod[] = Array.isArray(methodsData) ? methodsData : []

  useEffect(() => {
    if (methods.length > 0 && !selectedPaymentCode) {
      setSelectedPaymentCode(methods[0].code)
    }
  }, [methods.length, selectedPaymentCode])

  const selectedMethod = methods.find((m) => m.code === selectedPaymentCode) || null

  const checkoutMutation = useMutation({
    mutationFn: async (payload: any) => (await api.post('/orders/', payload)).data,
    onSuccess: (order) => {
      sessionStorage.removeItem('checkout_address')
      navigate(`/commande/${order.number}/paiement`, { replace: true })
    },
    onError: (e: any) => {
      const d = e?.response?.data
      let msg = 'Erreur lors de la commande.'
      if (typeof d === 'string') msg = d
      else if (d?.detail) msg = d.detail
      else if (d && typeof d === 'object') {
        const first = Object.values(d)[0]
        if (Array.isArray(first)) msg = String(first[0])
        else if (typeof first === 'string') msg = first
      }
      setError(msg)
    },
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!selectedMethod) {
      setError('Selectionnez une methode de paiement.')
      return
    }

    const addressDataRaw = sessionStorage.getItem('checkout_address')
    if (!addressDataRaw) {
      setError("Adresse manquante. Retournez a l'etape precedente.")
      return
    }

    const addressData = JSON.parse(addressDataRaw)
    const payload = {
      ...addressData,
      payment_method: selectedMethod.legacy_method || 'virement',
      payment_method_code: selectedMethod.code,
      note: note.trim(),
    }
    checkoutMutation.mutate(payload)
  }

  if (!user) {
    return (
      <div className="shell py-16 md:py-20 px-4 text-center">
        <h1 className="font-display text-2xl md:text-3xl mb-3">Paiement</h1>
        <p className="text-muted mb-6 text-sm">Connectez-vous pour continuer.</p>
        <Link to="/login" className="btn">Se connecter</Link>
      </div>
    )
  }

  const items = cart?.items ?? []
  const subtotal = Number(cart?.subtotal ?? 0)
  if (items.length === 0) {
    return (
      <div className="shell py-16 md:py-20 px-4 text-center">
        <h1 className="font-display text-2xl md:text-3xl mb-3">Panier vide</h1>
        <Link to="/" className="text-link">Retour a la boutique</Link>
      </div>
    )
  }

  return (
    <div className="shell py-8 md:py-14">
      <CheckoutStepper current="paiement" />

      <div className="text-muted text-[10px] mb-3 md:mb-4">
        <Link to="/" className="border-b border-line">Accueil</Link> / Commande
      </div>

      <div className="mb-5 md:mb-7">
        <div className="text-[9px] font-bold tracking-[.2em] uppercase text-accent mb-2">Etape 3</div>
        <h1 className="font-display font-medium text-[28px] md:text-[clamp(34px,4vw,52px)] leading-[1.08]">
          Methode de <em className="text-accent">paiement.</em>
        </h1>
        <p className="text-muted text-[12px] mt-2 md:mt-3">Choisissez comment vous souhaitez regler votre commande.</p>
      </div>

      {error && <div className="border border-red-700 bg-red-50 text-red-800 p-3 text-sm mb-5">{error}</div>}

      <form onSubmit={submit} className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(270px,.6fr)] gap-6 md:gap-10 lg:gap-12 items-start">
        <div>
          <section className="store-panel relative border-l-4 border-l-[#C9A96E] bg-[#FEFCF7]">
            <h2>Methode de paiement</h2>
            {methodsLoading ? (
              <div className="text-muted text-sm">Chargement des methodes...</div>
            ) : methods.length === 0 ? (
              <div className="border border-red-300 bg-red-50 text-red-700 p-3 text-[12px]">
                Aucune methode de paiement active. Contactez l'administration.
              </div>
            ) : (
              <div className="space-y-2">
                {methods.map((m) => (
                  <label key={m.id} className={`flex items-start gap-3 border p-3 cursor-pointer ${selectedPaymentCode === m.code ? 'border-accent bg-accent-soft' : 'border-line bg-surface'}`}>
                    <input type="radio" name="pm" value={m.code} checked={selectedPaymentCode === m.code} onChange={() => setSelectedPaymentCode(m.code)} className="mt-1 accent-accent" />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        {m.logo_url && <img src={m.logo_url} alt="" className="w-6 h-6 object-contain" />}
                        <span className="text-[13px] font-medium">{m.name}</span>
                      </div>
                      {m.description && <div className="text-[11px] text-muted">{m.description}</div>}
                    </div>
                  </label>
                ))}
              </div>
            )}

            {selectedMethod && (
              <div className="mt-4 border border-accent bg-accent-soft p-4">
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-accent-dark mb-2">Coordonnees de paiement</div>
                <div className="font-display text-[20px] text-ink mb-1">{selectedMethod.name}</div>
                {selectedMethod.account_number && (
                  <div className="font-mono text-[18px] font-bold text-ink break-all">{selectedMethod.account_number}</div>
                )}
                {selectedMethod.account_name && (
                  <div className="text-[13px] text-ink mt-1">Beneficiaire : <strong>{selectedMethod.account_name}</strong></div>
                )}
                {!selectedMethod.account_number && selectedMethod.payment_details && (
                  <pre className="whitespace-pre-wrap text-[12px] font-mono bg-surface border border-line p-2 mt-2">{selectedMethod.payment_details}</pre>
                )}
                {selectedMethod.instructions && (
                  <div className="text-[11px] text-muted mt-2 whitespace-pre-wrap">{selectedMethod.instructions}</div>
                )}
              </div>
            )}

            <div className="mt-4">
              <Input label="Note (optionnel)" value={note} onChange={setNote} />
            </div>
          </section>
        </div>

        <aside className="store-panel sticky top-24">
          <h2>Recapitulatif</h2>
          {items.map((it: any) => (
            <div key={it.id} className="summary-line">
              <span className="text-[11px] md:text-xs">{it.quantity} x {it.product_name}</span>
              <span className="text-[11px] md:text-xs">{it.line_total} EUR</span>
            </div>
          ))}
          <div className="summary-line">
            <span>Sous-total</span>
            <span>{subtotal.toFixed(2)} EUR</span>
          </div>
          <button
            type="submit"
            disabled={checkoutMutation.isPending || methods.length === 0}
            className="btn w-full mt-4 disabled:opacity-40"
          >
            {checkoutMutation.isPending ? 'Creation de la commande...' : 'Confirmer ma commande'}
          </button>
        </aside>
      </form>
    </div>
  )
}

function Input({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="block text-[10px] font-bold tracking-[.16em] uppercase text-muted mb-1">{label}</label>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="input-clean w-full" />
    </div>
  )
}