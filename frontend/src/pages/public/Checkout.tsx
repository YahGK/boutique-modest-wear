import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import api from '../../lib/api'
import { useCart } from '../../hooks/useCart'
import { useAuthStore } from '../../stores/authStore'

export function CheckoutPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const user = useAuthStore((s) => s.user)
  const { data: cart, isLoading } = useCart()

  const prefillCoupon = (location.state as any)?.coupon_code ?? ''

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [line1, setLine1] = useState('')
  const [line2, setLine2] = useState('')
  const [city, setCity] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [country, setCountry] = useState('France')
  const [couponCode, setCouponCode] = useState(prefillCoupon)
  const [paymentMethod, setPaymentMethod] = useState('virement')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  const checkoutMutation = useMutation({
    mutationFn: async () => {
      const payload: any = {
        shipping_address: {
          full_name: fullName.trim(),
          phone: phone.trim(),
          line1: line1.trim(),
          line2: line2.trim(),
          city: city.trim(),
          postal_code: postalCode.trim(),
          country: country.trim(),
        },
        payment_method: paymentMethod,
        note: note.trim(),
      }
      if (couponCode.trim()) payload.coupon_code = couponCode.trim().toUpperCase()
      return (await api.post('/orders/', payload)).data
    },
    onSuccess: (order) => {
      navigate(`/commande/${order.number}/paiement`, { replace: true })
    },
    onError: (e: any) => {
      const d = e?.response?.data
      setError(d?.detail || 'Erreur lors de la commande.')
    },
  })

  if (!user) {
    return (
      <div className="shell py-16 md:py-20 px-4 text-center">
        <h1 className="font-display text-2xl md:text-3xl mb-3">Commande</h1>
        <p className="text-muted mb-6 text-sm">Connectez-vous pour finaliser votre commande.</p>
        <Link to="/login" className="btn">Se connecter →</Link>
      </div>
    )
  }

  if (isLoading) return <div className="shell py-16 md:py-20 text-center text-muted">Chargement...</div>

  const items = cart?.items ?? []
  const subtotal = Number(cart?.subtotal ?? 0)

  if (items.length === 0) {
    return (
      <div className="shell py-16 md:py-20 px-4 text-center">
        <h1 className="font-display text-2xl md:text-3xl mb-3">Panier vide</h1>
        <Link to="/" className="text-link">Retour à la boutique</Link>
      </div>
    )
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!fullName.trim() || !phone.trim() || !line1.trim() || !city.trim() || !country.trim()) {
      setError('Merci de remplir tous les champs obligatoires de livraison.')
      return
    }
    checkoutMutation.mutate()
  }

  return (
    <div className="shell py-8 md:py-14">
      <div className="text-muted text-[10px] mb-3 md:mb-4">
        <Link to="/" className="border-b border-line">Accueil</Link> / Commande
      </div>
      <div className="mb-5 md:mb-7">
        <div className="text-[9px] font-bold tracking-[.2em] uppercase text-accent mb-2">
          Dernière étape
        </div>
        <h1 className="font-display font-medium text-[28px] md:text-[clamp(34px,4vw,52px)] leading-[1.08]">
          Finaliser votre <em className="text-accent">commande.</em>
        </h1>
        <p className="text-muted text-[12px] mt-2 md:mt-3">
          Renseignez vos coordonnées pour créer votre commande.
        </p>
      </div>

      <form onSubmit={submit} className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(270px,.6fr)] gap-6 md:gap-10 lg:gap-12 items-start">
        <div className="space-y-6">
          {error && (
            <div className="border border-red-700 bg-red-50 text-red-800 p-3 text-sm">
              {error}
            </div>
          )}

          <section className="store-panel">
            <h2>Adresse de livraison</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
              <Input label="Nom complet *" value={fullName} onChange={setFullName} />
              <Input label="Téléphone *" value={phone} onChange={setPhone} />
              <div className="md:col-span-2">
                <Input label="Adresse *" value={line1} onChange={setLine1} />
              </div>
              <div className="md:col-span-2">
                <Input label="Complément (optionnel)" value={line2} onChange={setLine2} />
              </div>
              <Input label="Ville *" value={city} onChange={setCity} />
              <Input label="Code postal" value={postalCode} onChange={setPostalCode} />
              <div className="md:col-span-2">
                <Input label="Pays *" value={country} onChange={setCountry} />
              </div>
            </div>
          </section>

          <section className="store-panel">
            <h2>Paiement</h2>
            <div className="flex flex-col gap-2 mb-4">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="radio"
                  name="pm"
                  value="virement"
                  checked={paymentMethod === 'virement'}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                />
                Virement bancaire
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="radio"
                  name="pm"
                  value="mobile_money"
                  checked={paymentMethod === 'mobile_money'}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                />
                Mobile Money (Waafi / D-Money)
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="radio"
                  name="pm"
                  value="autre"
                  checked={paymentMethod === 'autre'}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                />
                Autre
              </label>
            </div>
            <p className="text-xs text-muted mb-4">
              Après validation, vous téléverserez une capture de votre paiement.
            </p>
            <div>
              <label className="label-small">Note (optionnel)</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                className="input-clean w-full"
              />
            </div>
          </section>

          <section className="store-panel">
            <label className="label-small">Code promo (optionnel)</label>
            <input
              type="text"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              placeholder="SOL5"
              className="input-clean w-full uppercase"
            />
          </section>
        </div>

        <aside className="store-panel lg:sticky lg:top-6">
          <h2>Récapitulatif</h2>
          {items.map((it) => (
            <div key={it.id} className="summary-line">
              <span className="text-muted text-[11px]">
                {it.quantity} × {it.product_name}
              </span>
              <span>{it.line_total} €</span>
            </div>
          ))}
          <div className="summary-line total">
            <span>Sous-total</span>
            <strong>{subtotal.toFixed(2)} €</strong>
          </div>
          <p className="summary-note">
            Remise et frais de port calculés à la validation (livraison offerte dès 100 €).
          </p>
          <button
            type="submit"
            disabled={checkoutMutation.isPending}
            className="btn w-full"
          >
            {checkoutMutation.isPending ? 'Validation...' : 'Valider ma commande'} <span>→</span>
          </button>
          <Link to="/panier" className="block text-center text-xs text-muted underline mt-3">
            ← Retour au panier
          </Link>
        </aside>
      </form>
    </div>
  )
}

function Input({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="label-small">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="input-clean w-full"
      />
    </div>
  )
}