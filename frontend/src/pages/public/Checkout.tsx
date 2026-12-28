import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { useCart } from '../../hooks/useCart'
import { useAuthStore } from '../../stores/authStore'
import { CheckoutStepper } from '../../components/checkout/CheckoutStepper'

interface Address {
  id: number
  label?: string
  full_name: string
  phone: string
  line1: string
  line2?: string
  city: string
  postal_code?: string
  country: string
  is_default?: boolean
}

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

export function CheckoutPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const user = useAuthStore((s) => s.user)
  const { data: cart, isLoading } = useCart()

  const prefillCoupon = (location.state as any)?.coupon_code ?? ''

  const [selectedAddressId, setSelectedAddressId] = useState<number | 'new' | null>(null)
  const [saveAddress, setSaveAddress] = useState(true)

  const [newLabel, setNewLabel] = useState('')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [line1, setLine1] = useState('')
  const [line2, setLine2] = useState('')
  const [city, setCity] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [country, setCountry] = useState('Djibouti')

  const [couponCode, setCouponCode] = useState(prefillCoupon)
  const [selectedPaymentCode, setSelectedPaymentCode] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  const { data: addressesData, isLoading: addressesLoading } = useQuery<Address[] | { results: Address[] }>({
    queryKey: ['account-addresses'],
    queryFn: async () => (await api.get('/account/addresses/')).data,
    enabled: !!user,
  })
  const addresses: Address[] = Array.isArray(addressesData) ? addressesData : (addressesData?.results || [])

  const { data: methodsData, isLoading: methodsLoading } = useQuery<PaymentMethod[]>({
    queryKey: ['public-payment-methods', cart?.items?.length ?? 0],
    queryFn: async () => (await api.get('/payments/payment-methods/for-cart/')).data,
    enabled: !!user && !!cart,
  })
  const methods: PaymentMethod[] = Array.isArray(methodsData) ? methodsData : []

  useEffect(() => {
    if (addresses.length > 0) {
      const def = addresses.find((a) => a.is_default) || addresses[0]
      setSelectedAddressId(def.id)
    } else {
      setSelectedAddressId('new')
    }
  }, [addresses.length])

  useEffect(() => {
    if (methods.length > 0 && !selectedPaymentCode) {
      setSelectedPaymentCode(methods[0].code)
    }
  }, [methods.length, selectedPaymentCode])

  const selectedMethod = methods.find((m) => m.code === selectedPaymentCode) || null

  const checkoutMutation = useMutation({
    mutationFn: async (payload: any) => (await api.post('/orders/', payload)).data,
    onSuccess: (order) => {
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

  if (!user) {
    return (
      <div className="shell py-16 md:py-20 px-4 text-center">
        <h1 className="font-display text-2xl md:text-3xl mb-3">Commande</h1>
        <p className="text-muted mb-6 text-sm">Connectez-vous pour finaliser votre commande.</p>
        <Link to="/login" className="btn">Se connecter ?</Link>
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
        <Link to="/" className="text-link">Retour ? la boutique</Link>
      </div>
    )
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!selectedMethod) {
      setError('Sélectionnez une méthode de paiement.')
      return
    }

    let payload: any = {
      payment_method: selectedMethod.legacy_method || 'virement',
      payment_method_code: selectedMethod.code,
      note: note.trim(),
    }

    if (selectedAddressId === 'new' || addresses.length === 0) {
      if (!fullName.trim() || !phone.trim() || !line1.trim() || !city.trim() || !country.trim()) {
        setError('Merci de remplir tous les champs obligatoires de livraison.')
        return
      }
      const addr = {
        label: newLabel.trim(),
        full_name: fullName.trim(),
        phone: phone.trim(),
        line1: line1.trim(),
        line2: line2.trim(),
        city: city.trim(),
        postal_code: postalCode.trim(),
        country: country.trim(),
      }
      if (saveAddress) {
        try {
          const created = await api.post('/account/addresses/', addr)
          payload.address_id = created.data.id
        } catch (err: any) {
          setError(err?.response?.data?.detail || 'Impossible d?enregistrer l?adresse.')
          return
        }
      } else {
        payload.shipping_address = addr
      }
    } else if (typeof selectedAddressId === 'number') {
      payload.address_id = selectedAddressId
    } else {
      setError('Sélectionnez une adresse.')
      return
    }

    if (couponCode.trim()) payload.coupon_code = couponCode.trim().toUpperCase()
    checkoutMutation.mutate(payload)
  }

  return (
    <div className="shell py-8 md:py-14">
      <div className="text-muted text-[10px] mb-3 md:mb-4">
        <Link to="/" className="border-b border-line">Accueil</Link> / Commande
      </div>
      <CheckoutStepper current="livraison" />
      <div className="mb-5 md:mb-7">
        <div className="text-[9px] font-bold tracking-[.2em] uppercase text-accent mb-2">Dernière étape</div>
        <h1 className="font-display font-medium text-[28px] md:text-[clamp(34px,4vw,52px)] leading-[1.08]">
          Finaliser votre <em className="text-accent">commande.</em>
        </h1>
        <p className="text-muted text-[12px] mt-2 md:mt-3">Choisissez votre adresse et votre méthode de paiement.</p>
      </div>

      <form onSubmit={submit} className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(270px,.6fr)] gap-6 md:gap-10 lg:gap-12 items-start">
        <div className="space-y-6">
          {error && <div className="border border-red-700 bg-red-50 text-red-800 p-3 text-sm">{error}</div>}

          <section className="store-panel">
            <h2>Adresse de livraison</h2>
            {addressesLoading ? (
              <div className="text-muted text-sm">Chargement des adresses...</div>
            ) : (
              <>
                {addresses.length > 0 && (
                  <div className="space-y-2 mb-4">
                    {addresses.map((a) => (
                      <label key={a.id} className={`flex items-start gap-3 border p-3 cursor-pointer ${selectedAddressId === a.id ? 'border-accent bg-accent-soft' : 'border-line bg-surface'}`}>
                        <input type="radio" name="addr" checked={selectedAddressId === a.id} onChange={() => setSelectedAddressId(a.id)} className="mt-1 accent-accent" />
                        <div className="text-[12px] leading-relaxed">
                          {a.label && (
                            <span className="inline-block mb-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[.12em] bg-ink text-paper">{a.label}</span>
                          )}
                          <div className="font-medium">{a.full_name} {a.is_default && <span className="text-[10px] text-accent-dark">(par défaut)</span>}</div>
                          <div className="text-muted">{a.phone}</div>
                          <div className="text-muted">{a.line1}{a.line2 ? `, ${a.line2}` : ''}</div>
                          <div className="text-muted">{a.postal_code} {a.city}, {a.country}</div>
                        </div>
                      </label>
                    ))}
                    <label className={`flex items-center gap-3 border p-3 cursor-pointer ${selectedAddressId === 'new' ? 'border-accent bg-accent-soft' : 'border-line bg-surface'}`}>
                      <input type="radio" name="addr" checked={selectedAddressId === 'new'} onChange={() => setSelectedAddressId('new')} className="accent-accent" />
                      <span className="text-[12px] font-medium">+ Ajouter une nouvelle adresse</span>
                    </label>
                  </div>
                )}

                {(selectedAddressId === 'new' || addresses.length === 0) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
                    <div className="md:col-span-2">
                      <Input label="Étiquette (ex. Maison, Travail)" value={newLabel} onChange={setNewLabel} />
                    </div>
                    <Input label="Nom complet *" value={fullName} onChange={setFullName} />
                    <Input label="Téléphone *" value={phone} onChange={setPhone} />
                    <div className="md:col-span-2"><Input label="Adresse *" value={line1} onChange={setLine1} /></div>
                    <div className="md:col-span-2"><Input label="Complément (optionnel)" value={line2} onChange={setLine2} /></div>
                    <Input label="Ville *" value={city} onChange={setCity} />
                    <Input label="Code postal" value={postalCode} onChange={setPostalCode} />
                    <div className="md:col-span-2"><Input label="Pays *" value={country} onChange={setCountry} /></div>
                    <label className="md:col-span-2 flex items-center gap-2 text-[12px] cursor-pointer">
                      <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} className="accent-accent" />
                      Enregistrer cette adresse dans mon compte
                    </label>
                  </div>
                )}
              </>
            )}
          </section>

          <section className="store-panel relative border-l-4 border-l-[#C9A96E] bg-[#FEFCF7]">
            <h2>Méthode de paiement</h2>
            {methodsLoading ? (
              <div className="text-muted text-sm">Chargement des méthodes...</div>
            ) : methods.length === 0 ? (
              <div className="border border-red-300 bg-red-50 text-red-700 p-3 text-[12px]">
                Aucune méthode de paiement active. Contactez l?administration.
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
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-accent-dark mb-2">Coordonnées de paiement</div>
                <div className="font-display text-[20px] text-ink mb-1">{selectedMethod.name}</div>
                {selectedMethod.account_number && (
                  <div className="font-mono text-[18px] font-bold text-ink break-all">{selectedMethod.account_number}</div>
                )}
                {selectedMethod.account_name && (
                  <div className="text-[13px] text-ink mt-1">Bénéficiaire : <strong>{selectedMethod.account_name}</strong></div>
                )}
                {!selectedMethod.account_number && selectedMethod.payment_details && (
                  <pre className="whitespace-pre-wrap text-[12px] font-mono bg-surface border border-line p-2 mt-2">{selectedMethod.payment_details}</pre>
                )}
                {selectedMethod.instructions && (
                  <div className="text-[11px] text-muted mt-2 whitespace-pre-wrap">{selectedMethod.instructions}</div>
                )}
                <div className="text-[11px] text-muted mt-2">
                  Vous devrez envoyer le montant exact après validation. La page paiement affichera à nouveau ces informations.
                </div>
              </div>
            )}

            <div className="mt-4">
              <Input label="Note (optionnel)" value={note} onChange={setNote} />
            </div>
          </section>
        </div>

        <aside className="store-panel sticky top-24">
          <h2>Récapitulatif</h2>
          {items.map((it: any) => (
            <div key={it.id} className="summary-line">
              <span className="text-[11px] md:text-xs">{it.quantity} ? {it.product_name}</span>
              <span className="text-[11px] md:text-xs">{it.line_total} ?</span>
            </div>
          ))}
          <div className="summary-line">
            <span>Sous-total</span>
            <span>{subtotal.toFixed(2)} ?</span>
          </div>
          <div className="mt-3">
            <Input label="Code promo" value={couponCode} onChange={setCouponCode} />
          </div>
          <button
            type="submit"
            disabled={checkoutMutation.isPending || methods.length === 0}
            className="btn w-full mt-4 disabled:opacity-40"
          >
            {checkoutMutation.isPending ? 'Cr?ation de la commande...' : 'Confirmer ma commande'}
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
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="input-clean w-full"
      />
    </div>
  )
}
