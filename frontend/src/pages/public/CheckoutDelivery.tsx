import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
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

export function CheckoutDeliveryPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const { data: cart, isLoading } = useCart()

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
  const [error, setError] = useState('')

  const { data: addressesData, isLoading: addressesLoading } = useQuery<Address[] | { results: Address[] }>({
    queryKey: ['account-addresses'],
    queryFn: async () => (await api.get('/account/addresses/')).data,
    enabled: !!user,
  })
  const addresses: Address[] = Array.isArray(addressesData) ? addressesData : (addressesData?.results || [])

  useEffect(() => {
    if (addresses.length > 0) {
      const def = addresses.find((a) => a.is_default) || addresses[0]
      setSelectedAddressId(def.id)
    } else {
      setSelectedAddressId('new')
    }
  }, [addresses.length])

  if (!user) {
    return (
      <div className="shell py-16 md:py-20 px-4 text-center">
        <h1 className="font-display text-2xl md:text-3xl mb-3">Commande</h1>
        <p className="text-muted mb-6 text-sm">Connectez-vous pour finaliser votre commande.</p>
        <Link to="/login" className="btn">Se connecter</Link>
      </div>
    )
  }
  if (isLoading) return <div className="shell py-16 md:py-20 text-center text-muted">Chargement...</div>

  const items = cart?.items ?? []
  if (items.length === 0) {
    return (
      <div className="shell py-16 md:py-20 px-4 text-center">
        <h1 className="font-display text-2xl md:text-3xl mb-3">Panier vide</h1>
        <Link to="/" className="text-link">Retour a la boutique</Link>
      </div>
    )
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    let addressData: any = {}

    if (selectedAddressId === 'new' || addresses.length === 0) {
      if (!fullName.trim() || !phone.trim() || !line1.trim() || !city.trim() || !country.trim()) {
        setError('Merci de remplir tous les champs obligatoires.')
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
          addressData = { address_id: created.data.id }
        } catch (err: any) {
          setError(err?.response?.data?.detail || "Impossible d'enregistrer l'adresse.")
          return
        }
      } else {
        addressData = { shipping_address: addr }
      }
    } else if (typeof selectedAddressId === 'number') {
      addressData = { address_id: selectedAddressId }
    } else {
      setError('Selectionnez une adresse.')
      return
    }

    sessionStorage.setItem('checkout_address', JSON.stringify(addressData))
    navigate('/checkout/paiement')
  }

  return (
    <div className="shell py-8 md:py-14">
      <CheckoutStepper current="livraison" />

      <div className="text-muted text-[10px] mb-3 md:mb-4">
        <Link to="/" className="border-b border-line">Accueil</Link> / Commande
      </div>

      <div className="mb-5 md:mb-7">
        <div className="text-[9px] font-bold tracking-[.2em] uppercase text-accent mb-2">Etape 2</div>
        <h1 className="font-display font-medium text-[28px] md:text-[clamp(34px,4vw,52px)] leading-[1.08]">
          Adresse de <em className="text-accent">livraison.</em>
        </h1>
        <p className="text-muted text-[12px] mt-2 md:mt-3">Ou devons-nous livrer votre commande ?</p>
      </div>

      {error && <div className="border border-red-700 bg-red-50 text-red-800 p-3 text-sm mb-5">{error}</div>}

      <form onSubmit={submit} className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(270px,.6fr)] gap-6 md:gap-10 lg:gap-12 items-start">
        <div>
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
                          <div className="font-medium">{a.full_name} {a.is_default && <span className="text-[10px] text-accent-dark">(par defaut)</span>}</div>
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
                      <Input label="Etiquette (ex. Maison, Travail)" value={newLabel} onChange={setNewLabel} />
                    </div>
                    <Input label="Nom complet *" value={fullName} onChange={setFullName} />
                    <Input label="Telephone *" value={phone} onChange={setPhone} />
                    <div className="md:col-span-2"><Input label="Adresse *" value={line1} onChange={setLine1} /></div>
                    <div className="md:col-span-2"><Input label="Complement (optionnel)" value={line2} onChange={setLine2} /></div>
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
        </div>

        <aside className="store-panel sticky top-24">
          <h2>Recapitulatif</h2>
          {items.map((it: any) => (
            <div key={it.id} className="summary-line">
              <span className="text-[11px] md:text-xs">{it.quantity} x {it.product_name}</span>
              <span className="text-[11px] md:text-xs">{it.line_total} EUR</span>
            </div>
          ))}
          <button type="submit" className="btn w-full mt-4">
            Continuer vers le paiement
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